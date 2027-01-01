import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'FaceCode',
    short_name: 'FaceCode',
    description: 'Names for the faces in your circles.',
    id: '/circles',
    start_url: '/circles',
    display: 'standalone',
    background_color: '#ffd21f',
    theme_color: '#ffd21f',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [{ name: 'Scan', url: '/scan' }, { name: 'My code', url: '/me' }],
  };
}
