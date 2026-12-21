import type { TipoNotificacion } from '@/lib/dominio/tipos';

export interface MensajePush {
  titulo: string;
  cuerpo: string;
  insistente: boolean;
}

export const MENSAJES: Record<TipoNotificacion | 'prueba', MensajePush> = {
  recordatorio: {
    titulo: '💊 ¿Tomaste la pasti?',
    cuerpo: 'Todavía no está anotada la de hoy.',
    insistente: false,
  },
  atrasado: {
    titulo: '🚨 ¡Ayer no se anotó la pastilla!',
    cuerpo: 'Fijate si se tomó y anotala.',
    insistente: true,
  },
  prueba: {
    titulo: '🔔 Prueba',
    cuerpo: 'Las notificaciones funcionan.',
    insistente: false,
  },
};
