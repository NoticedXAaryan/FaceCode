import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/gabarito';
import '@fontsource-variable/instrument-sans';
import './globals.css';
import { ServiceWorker } from '@/components/service-worker';
import { ToastProvider } from '@/components/toast';
import { appUrl } from '@/lib/env';

export const metadata: Metadata = {
  metadataBase: new URL(appUrl() ?? 'http://localhost:3000'),
  title: { default: 'FaceCode: photos that find you', template: '%s · FaceCode' },
  description: 'Everyone drops in the photos they took, and each person gets the ones they’re in, straight away. For trips, parties and weddings.',
  applicationName: 'FaceCode',
  appleWebApp: { capable: true, title: 'FaceCode', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f1f2f4' },
    { media: '(prefers-color-scheme: dark)', color: '#101216' },
  ],
};

// Before first paint, so the page never flashes the wrong theme.
const theme = `(function(){var m=matchMedia('(prefers-color-scheme: dark)');function a(){var t;try{t=localStorage.getItem('theme')}catch(e){}document.documentElement.dataset.theme=t==='dark'||t==='light'?t:m.matches?'dark':'light'}a();m.addEventListener('change',a);addEventListener('themechange',a)})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: theme }} /></head>
      <body>
        <ToastProvider>{children}</ToastProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
