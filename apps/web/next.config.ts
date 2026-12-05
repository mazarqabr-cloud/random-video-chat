import type { NextConfig } from 'next';

/**
 * Geolocation is allowed for this origin only: the product requires one-time
 * country/region/city resolution (legacy audit FEAT-01 disabled it entirely).
 * Camera and microphone are required for calls.
 */
const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@rvc/contracts'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=(self), interest-cohort=()' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ];
  },
};

export default config;
