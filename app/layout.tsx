import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/cormorant-garamond/latin-600-italic.css';
import '@fontsource-variable/geist';
import type { Metadata } from 'next';
import { GoldParticles } from '@/components/gold-particles';
import { SiteMotion } from '@/components/site-motion';
import './globals.css';

export const metadata: Metadata = {
  title: 'Little House Awards 2026',
  description: 'A premiação entre amigos do Little House.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <GoldParticles />
        <SiteMotion>{children}</SiteMotion>
      </body>
    </html>
  );
}
