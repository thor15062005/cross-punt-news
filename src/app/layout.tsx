import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-700-italic.css';
import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Cross Punt',
  description: 'Veldritnieuws, wedstrijdverslagen en verhalen over de renners bij Cross Punt.',
  icons: {
    icon: '/brand/cross-punt-icon.png'
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl">
      <body>{children}</body>
    </html>
  );
}
