import type { TipoNotificacion } from '@/lib/dominio/tipos';

export interface MensajePush {
  titulo: string;
  cuerpo: string;
  insistente: boolean;
}

export const MENSAJES: Record<
  TipoNotificacion | 'blister-nuevo-sin-crear' | 'prueba',
  MensajePush
> = {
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
  caja: {
    titulo: '📦 En una semana empieza el blister nuevo',
    cuerpo: '¿Ya tienen la caja?',
    insistente: false,
  },
  'blister-nuevo': {
    titulo: '🌸 Hoy empieza el blister nuevo',
    cuerpo: 'Ya está listo para anotar.',
    insistente: false,
  },
  'blister-nuevo-sin-crear': {
    titulo: '🌸 Hoy toca blister nuevo',
    cuerpo: 'Crealo en la app para poder anotar.',
    insistente: false,
  },
  prueba: {
    titulo: '🔔 Prueba',
    cuerpo: 'Las notificaciones funcionan.',
    insistente: false,
  },
};
