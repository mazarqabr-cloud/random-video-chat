import { presignS3Url } from './s3-presign';

describe('presignS3Url', () => {
  it('reproduces the signature published in the AWS SigV4 query-string example', () => {
    const url = presignS3Url({
      method: 'GET',
      host: 'examplebucket.s3.amazonaws.com',
      path: '/test.txt',
      region: 'us-east-1',
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      expiresSeconds: 86400,
      now: new Date('2013-05-24T00:00:00Z'),
    });
    expect(url).toContain('X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404');
    expect(url.startsWith('https://examplebucket.s3.amazonaws.com/test.txt?')).toBe(true);
  });

  it('produces a different signature for PUT than for GET', () => {
    const base = {
      host: 'h.example',
      path: '/b/k',
      region: 'auto',
      accessKeyId: 'AKID',
      secretAccessKey: 'secret',
      expiresSeconds: 900,
      now: new Date('2026-12-06T00:00:00Z'),
    };
    expect(presignS3Url({ ...base, method: 'PUT' })).not.toEqual(presignS3Url({ ...base, method: 'GET' }));
  });

  it('never includes the secret access key in the URL', () => {
    const url = presignS3Url({
      method: 'PUT',
      host: 'h.example',
      path: '/b/k',
      region: 'auto',
      accessKeyId: 'AKID',
      secretAccessKey: 'super-secret-value',
      expiresSeconds: 900,
      now: new Date(),
    });
    expect(url).not.toContain('super-secret-value');
  });
});
