import { Inject, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { APP_CONFIG, AppConfig } from '../../config/env.validation';
import { presignS3Url } from './s3-presign';

export const MAX_EVIDENCE_BYTES = 256 * 1024 * 1024;
const UPLOAD_TTL_SECONDS = 900;

export interface UploadTicket { uploadUrl: string; objectKey: string; expiresAt: Date; maxBytes: number }

/**
 * Evidence storage port. The memory driver is for development only; production
 * requires S3-compatible storage and issues an AWS SigV4 presigned PUT URL
 * (path-style, so it works with S3, Cloudflare R2 and MinIO).
 *
 * Known limit: a presigned PUT cannot enforce maxBytes. Enforce size with a
 * bucket policy or a presigned POST policy before accepting untrusted uploads
 * at scale (tracked as EVD-003).
 */
@Injectable()
export class EvidenceService {
  private readonly logger = new Logger(EvidenceService.name);

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  createUploadTicket(reportId: string): UploadTicket {
    const objectKey = `evidence/${reportId}/${randomUUID()}.bin`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + UPLOAD_TTL_SECONDS * 1000);
    if (this.config.evidenceDriver === 'memory') {
      this.logger.warn('Evidence driver is memory; no durable upload target exists.');
      return { uploadUrl: `local://${objectKey}`, objectKey, expiresAt, maxBytes: MAX_EVIDENCE_BYTES };
    }
    const s3 = this.config.s3;
    if (!s3) throw new Error('S3 evidence storage is not configured');
    const endpoint = new URL(s3.endpoint);
    const uploadUrl = presignS3Url({
      method: 'PUT',
      host: endpoint.host,
      protocol: endpoint.protocol === 'http:' ? 'http:' : 'https:',
      path: `/${s3.bucket}/${objectKey}`,
      region: s3.region,
      accessKeyId: s3.accessKeyId,
      secretAccessKey: s3.secretAccessKey,
      expiresSeconds: UPLOAD_TTL_SECONDS,
      now,
    });
    return { uploadUrl, objectKey, expiresAt, maxBytes: MAX_EVIDENCE_BYTES };
  }
}
