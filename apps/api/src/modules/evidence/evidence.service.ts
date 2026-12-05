import { Inject, Injectable, Logger } from '@nestjs/common';
import { createHmac, randomUUID } from 'node:crypto';
import { APP_CONFIG, AppConfig } from '../../config/env.validation';

export const MAX_EVIDENCE_BYTES = 256 * 1024 * 1024;
const UPLOAD_TTL_SECONDS = 900;

export interface UploadTicket { uploadUrl: string; objectKey: string; expiresAt: Date; maxBytes: number }

/**
 * Evidence storage port. The memory driver is for development only; production
 * requires S3-compatible storage and issues a presigned PUT URL.
 */
@Injectable()
export class EvidenceService {
  private readonly logger = new Logger(EvidenceService.name);

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  createUploadTicket(reportId: string): UploadTicket {
    const objectKey = `evidence/${reportId}/${randomUUID()}.bin`;
    const expiresAt = new Date(Date.now() + UPLOAD_TTL_SECONDS * 1000);
    if (this.config.evidenceDriver === 'memory') {
      this.logger.warn('Evidence driver is memory; no durable upload target exists.');
      return { uploadUrl: `local://${objectKey}`, objectKey, expiresAt, maxBytes: MAX_EVIDENCE_BYTES };
    }
    const endpoint = process.env.S3_ENDPOINT ?? '';
    const bucket = process.env.S3_BUCKET ?? '';
    const secret = process.env.S3_SECRET_ACCESS_KEY ?? '';
    const expires = Math.floor(expiresAt.getTime() / 1000);
    const signature = createHmac('sha256', secret).update(`PUT\n${bucket}/${objectKey}\n${expires}`).digest('hex');
    return {
      uploadUrl: `${endpoint}/${bucket}/${objectKey}?X-Expires=${expires}&X-Signature=${signature}`,
      objectKey,
      expiresAt,
      maxBytes: MAX_EVIDENCE_BYTES,
    };
  }
}
