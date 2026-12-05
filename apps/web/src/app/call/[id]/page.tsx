'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Room, RoomEvent, Track, type RemoteTrack } from 'livekit-client';
import { api } from '@/lib/api';
import { detectFromWindow } from '@/lib/recording/capability';
import { EncryptedRecorder, IndexedDbStore } from '@/lib/recording/recorder';
import { selectForDeletion } from '@/lib/recording/archive';
import { useI18n } from '../../providers';
import { RequireAuth } from '@/components/RequireAuth';

const ARCHIVE_LIMIT = 10;

function Call() {
  const { t } = useI18n();
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const localRef = useRef<HTMLVideoElement>(null);
  const remoteRef = useRef<HTMLVideoElement>(null);
  const roomRef = useRef<Room | null>(null);
  const recorderRef = useRef<EncryptedRecorder | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [recordingNote, setRecordingNote] = useState<'on' | 'unsupported'>('unsupported');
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
        const grant = await api.grant(id);
        await room.connect(grant.url, grant.token);
        await room.localParticipant.enableCameraAndMicrophone();
        const camera = room.localParticipant.getTrackPublication(Track.Source.Camera)?.track;
        if (camera && localRef.current) camera.attach(localRef.current);
        await startRecording(room);
      } catch {
        if (!cancelled) setError('INTERNAL');
      }
    }

    async function startRecording(connected: Room) {
      const capability = detectFromWindow();
      if (!capability.supported) return;
      const tracks: MediaStreamTrack[] = [];
      connected.localParticipant.trackPublications.forEach((p) => { if (p.track?.mediaStreamTrack) tracks.push(p.track.mediaStreamTrack); });
      connected.remoteParticipants.forEach((participant) => participant.trackPublications.forEach((p) => { if (p.track?.mediaStreamTrack) tracks.push(p.track.mediaStreamTrack); }));
      if (tracks.length === 0) return;
      // The passphrase is requested once per page load from the user and held in memory only.
      const passphrase = sessionPassphrase();
      if (!passphrase) return;
      const recorder = new EncryptedRecorder(new IndexedDbStore(), id);
      await recorder.start(new MediaStream(tracks), passphrase);
      recorderRef.current = recorder;
      setRecordingNote('on');
    }

    async function finish() {
      if (cancelled) return;
      cancelled = true;
      const recorder = recorderRef.current;
      if (recorder) {
        await recorder.stop().catch(() => undefined);
        const store = new IndexedDbStore();
        const all = await store.listMetadata().catch(() => []);
        for (const old of selectForDeletion(all, ARCHIVE_LIMIT)) await store.deleteRecording(old).catch(() => undefined);
      }
      await api.endCall(id).catch(() => undefined);
      room.disconnect();
      router.replace('/lobby');
    }

    (roomRef as unknown as { current: Room & { finish?: () => Promise<void> } }).current.finish = finish;
    void begin();
    return () => { cancelled = true; room.disconnect(); };
  }, [id, router]);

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

  return (
    <main>
      {error && <p className="error" role="alert">{t(`error.${error}`)}</p>}
      {reconnecting && <p role="status">{t('call.reconnecting')}</p>}
      <div className="videos">
        <video ref={remoteRef} autoPlay playsInline />
        <video ref={localRef} autoPlay playsInline muted />
      </div>
      <p className="muted">{recordingNote === 'on' ? t('call.recording') : t('call.recordingUnsupported')}</p>
      <div className="controls">
        <button className="secondary" onClick={() => void toggleMute()}>{muted ? t('call.unmute') : t('call.mute')}</button>
        <button className="secondary" onClick={() => void toggleCamera()}>{cameraOff ? t('call.cameraOn') : t('call.cameraOff')}</button>
        <button className="secondary" onClick={() => void switchCamera()}>{t('call.switchCamera')}</button>
        <button className="danger" onClick={() => void end()}>{t('call.end')}</button>
      </div>
    </main>
  );
}

/**
 * The recovery passphrase is held in memory for the life of the page only and
 * is never written to any browser storage (audit finding SEC-WEB-001: it was
 * previously kept in sessionStorage, readable by any script on the origin).
 */
let heldPassphrase: string | null = null;

function sessionPassphrase(): string | null {
  if (!heldPassphrase) {
    const value = window.prompt('Recovery passphrase for your encrypted recordings') ?? '';
    heldPassphrase = value || null;
  }
  return heldPassphrase;
}

export default function Page() { return <RequireAuth><Call /></RequireAuth>; }
