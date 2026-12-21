import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '¿Tomaste la pasti?',
    short_name: 'Pasti',
    start_url: '/',
    display: 'standalone',
    background_color: '#fff5f8',
    theme_color: '#e0447c',
    icons: [
      { src: '/icono/192', sizes: '192x192', type: 'image/png' },
      { src: '/icono/512', sizes: '512x512', type: 'image/png' },
      { src: '/icono/512', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
