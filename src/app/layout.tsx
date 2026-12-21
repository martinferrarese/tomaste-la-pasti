import type { Metadata, Viewport } from 'next';
import { RegistrarServiceWorker } from './registrar-sw';
import './globals.css';

export const metadata: Metadata = {
  title: '¿Tomaste la pasti?',
  description: 'Recordatorio diario de la pastilla',
  appleWebApp: { capable: true, title: 'Pasti', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  themeColor: '#e0447c',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <RegistrarServiceWorker />
        {children}
      </body>
    </html>
  );
}
