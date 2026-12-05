import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Random Video Chat',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Random Video Chat', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = { themeColor: '#0f1115', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" dir="ltr">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
