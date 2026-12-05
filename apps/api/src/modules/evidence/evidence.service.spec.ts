import { EvidenceService } from './evidence.service';
import type { AppConfig } from '../../config/env.validation';

const s3Config = {
  evidenceDriver: 's3',
  s3: {
    endpoint: 'https://storage.example.test',
    region: 'auto',
    bucket: 'evidence-bucket',
    accessKeyId: 'AKIDEXAMPLE',
    secretAccessKey: 'very-secret-key-value',
  },
} as unknown as AppConfig;

describe('EvidenceService', () => {
  it('issues an AWS SigV4 presigned PUT URL for the s3 driver', () => {
    const ticket = new EvidenceService(s3Config).createUploadTicket('report-1');
    const url = new URL(ticket.uploadUrl);
    expect(url.origin).toBe('https://storage.example.test');
    expect(url.pathname).toBe(`/evidence-bucket/${ticket.objectKey}`);
    expect(url.searchParams.get('X-Amz-Algorithm')).toBe('AWS4-HMAC-SHA256');
    expect(url.searchParams.get('X-Amz-Credential')).toMatch(/^AKIDEXAMPLE\/\d{8}\/auto\/s3\/aws4_request$/);
    expect(url.searchParams.get('X-Amz-Expires')).toBe('900');
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toBe('host');
    expect(url.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/);
    expect(ticket.uploadUrl).not.toContain('very-secret-key-value');
  });

  it('puts the object under the report id', () => {
    const ticket = new EvidenceService(s3Config).createUploadTicket('report-1');
    expect(ticket.objectKey).toMatch(/^evidence\/report-1\/[0-9a-f-]{36}\.bin$/);
  });

  it('returns a non-durable local URL for the memory driver', () => {
    const ticket = new EvidenceService({ evidenceDriver: 'memory' } as unknown as AppConfig).createUploadTicket('r');
    expect(ticket.uploadUrl.startsWith('local://')).toBe(true);
  });

  it('refuses to issue a ticket when the s3 driver has no s3 settings', () => {
    const service = new EvidenceService({ evidenceDriver: 's3', s3: null } as unknown as AppConfig);
    expect(() => service.createUploadTicket('r')).toThrow(/not configured/);
  });
});
