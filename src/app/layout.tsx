import type { Metadata } from 'next';
import { IBM_Plex_Sans, Source_Serif_4 } from 'next/font/google';
import './globals.css';
import { AppShell } from '@/components/layout/AppShell';
import { ContextualAssistant } from '@/components/layout/ContextualAssistant';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { ToastProvider } from '@/components/ui/ToastProvider';

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

const sourceSerif = Source_Serif_4({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-serif-doc',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Universidad Aztlán Playa del Carmen — Control Escolar',
  description: 'Sistema administrativo y de planeación académica de Universidad Aztlán',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={sourceSerif.variable}>
      <body className={`${ibmPlexSans.className} bg-[#f6f5f2] text-[#1a1d24]`}>
        <ToastProvider>
          <TooltipProvider>
            <AppShell>{children}</AppShell>
          </TooltipProvider>
          <ContextualAssistant />
        </ToastProvider>
      </body>
    </html>
  );
}
