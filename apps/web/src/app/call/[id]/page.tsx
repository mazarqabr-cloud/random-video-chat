'use client';

import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Room, RoomEvent, Track, type RemoteTrack } from 'livekit-client';
import { api } from '@/lib/api';
import { detectFromWindow } from '@/lib/recording/capability';
import { EncryptedRecorder, IndexedDbStore } from '@/lib/recording/recorder';
import { selectForServerLimit } from '@/lib/recording/archive';
import { useI18n } from '../../providers';
import { RequireAuth } from '@/components/RequireAuth';
import { PassphraseForm } from '@/components/PassphraseForm';

/** asking: waiting for the passphrase; on: recording; declined: user said no. */
type RecordingState = 'pending' | 'asking' | 'on' | 'declined' | 'failed' | 'unsupported';

function Call() {
  const { t } = useI18n();
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const localRef = useRef<HTMLVideoElement>(null);
  const remoteRef = useRef<HTMLVideoElement>(null);
  const roomRef = useRef<Room | null>(null);
  const recorderRef = useRef<EncryptedRecorder | null>(null);
  /**
   * Server-configured rolling-archive limit (REC-002). null means the value
   * could not be fetched; the client then prunes nothing rather than guessing.
   */
  const archiveLimitRef = useRef<number | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [recordingState, setRecordingState] = useState<RecordingState>('pending');
  const [error, setError] = useState<string | null>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');

  useEffect(() => {
    let cancelled = false;
    const room = new Room({ adaptiveStream: true, dynacast: true });
    roomRef.current = room;

    room.on(RoomEvent.Reconnecting, () => setReconnecting(true));
    room.on(RoomEvent.Reconnected, () => setReconnecting(false));
    room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Video && remoteRef.current) track.attach(remoteRef.current);
      if (track.kind === Track.Kind.Audio) track.attach();
    });
    room.on(RoomEvent.ParticipantDisconnected, () => void finish());
    room.on(RoomEvent.Disconnected, () => { if (!cancelled) void finish(); });

    async function begin() {
      try {
        // Archive housekeeping must follow the server's limit, not a constant.
        // A failure here never blocks the call; it only disables pruning.
        const config = await api.clientConfig().catch(() => null);
        archiveLimitRef.current = config?.recordingArchiveLimit ?? null;
        const grant = await api.grant(id);
        await room.connect(grant.url, grant.token);
        await room.localParticipant.enableCameraAndMicrophone();
        const camera = room.localParticipant.getTrackPublication(Track.Source.Camera)?.track;
        if (camera && localRef.current) camera.attach(localRef.current);
        if (cancelled) return;
        // The passphrase is asked for in the page, in the user's language.
        setRecordingState(detectFromWindow().supported ? 'asking' : 'unsupported');
      } catch {
        if (!cancelled) setError('INTERNAL');
      }
    }

    async function finish() {
      if (cancelled) return;
      cancelled = true;
      const recorder = recorderRef.current;
      if (recorder) {
        await recorder.stop().catch(() => undefined);
        const store = new IndexedDbStore();
        const all = await store.listMetadata().catch(() => []);
        for (const old of selectForServerLimit(all, archiveLimitRef.current)) await store.deleteRecording(old).catch(() => undefined);
      }
      await api.endCall(id).catch(() => undefined);
      room.disconnect();
      router.replace('/lobby');
    }

    (roomRef as unknown as { current: Room & { finish?: () => Promise<void> } }).current.finish = finish;
    void begin();
    return () => { cancelled = true; room.disconnect(); };
  }, [id, router]);

  /**
   * Receives the passphrase straight from the form and passes it to the
   * recorder. It is never stored in any browser storage and no reference to it
   * is kept after this call returns (audit finding SEC-WEB-001: it was once
   * kept in sessionStorage, readable by any script on the origin).
   */
  const startRecording = useCallback(async (passphrase: string) => {
    const connected = roomRef.current;
    if (!connected) return;
    const tracks: MediaStreamTrack[] = [];
    connected.localParticipant.trackPublications.forEach((p) => { if (p.track?.mediaStreamTrack) tracks.push(p.track.mediaStreamTrack); });
    connected.remoteParticipants.forEach((participant) => participant.trackPublications.forEach((p) => { if (p.track?.mediaStreamTrack) tracks.push(p.track.mediaStreamTrack); }));
    if (tracks.length === 0) { setRecordingState('failed'); return; }
    try {
      const recorder = new EncryptedRecorder(new IndexedDbStore(), id);
      await recorder.start(new MediaStream(tracks), passphrase);
      recorderRef.current = recorder;
      setRecordingState('on');
    } catch {
      setRecordingState('failed');
    }
  }, [id]);

  async function toggleMute() {
    const next = !muted;
    await roomRef.current?.localParticipant.setMicrophoneEnabled(!next);
    setMuted(next);
  }
  async function toggleCamera() {
    const next = !cameraOff;
    await roomRef.current?.localParticipant.setCameraEnabled(!next);
    setCameraOff(next);
  }
  async function switchCamera() {
    const next = facing === 'user' ? 'environment' : 'user';
    const pub = roomRef.current?.localParticipant.getTrackPublication(Track.Source.Camera);
    const track = pub?.track as unknown as { restartTrack?: (c: MediaTrackConstraints) => Promise<void> } | undefined;
    await track?.restartTrack?.({ facingMode: next }).catch(() => undefined);
    setFacing(next);
  }
  async function end() {
    await (roomRef.current as unknown as { finish?: () => Promise<void> } | null)?.finish?.();
  }

  const recordingNoteKey: Record<RecordingState, string> = {
    pending: 'common.loading',
    asking: 'call.passphrase.hint',
    on: 'call.recording',
    declined: 'call.passphrase.declined',
    failed: 'call.passphrase.failed',
    unsupported: 'call.recordingUnsupported',
  };

  return (
    <main>
      {error && <p className="error" role="alert">{t(`error.${error}`)}</p>}
      {reconnecting && <p role="status">{t('call.reconnecting')}</p>}
      <div className="videos">
        <video ref={remoteRef} autoPlay playsInline />
        <video ref={localRef} autoPlay playsInline muted />
      </div>
      {recordingState === 'asking' && (
        <PassphraseForm
          onSubmit={(passphrase) => void startRecording(passphrase)}
          onSkip={() => setRecordingState('declined')}
        />
      )}
      <p className="muted" role={recordingState === 'failed' ? 'alert' : undefined}>{t(recordingNoteKey[recordingState])}</p>
      <div className="controls">
        <button className="secondary" onClick={() => void toggleMute()}>{muted ? t('call.unmute') : t('call.mute')}</button>
        <button className="secondary" onClick={() => void toggleCamera()}>{cameraOff ? t('call.cameraOn') : t('call.cameraOff')}</button>
        <button className="secondary" onClick={() => void switchCamera()}>{t('call.switchCamera')}</button>
        <button className="danger" onClick={() => void end()}>{t('call.end')}</button>
      </div>
    </main>
  );
}

export default function Page() { return <RequireAuth><Call /></RequireAuth>; }
