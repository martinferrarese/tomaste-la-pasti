export type TipoNotificacion = 'recordatorio' | 'atrasado' | 'caja' | 'blister-nuevo';

export interface Notificacion {
  tipo: TipoNotificacion;
  fechaObjetivo: string; // YYYY-MM-DD
}

export interface Configuracion {
  horaRecordatorio: string; // HH:MM
  horaAtrasado: string; // HH:MM
  inicioUso: string; // YYYY-MM-DD
}

export interface Toma {
  fecha: string; // YYYY-MM-DD
  marcadaAt: string; // ISO
}

export interface SuscripcionPush {
  endpoint: string;
  p256dh: string;
  auth: string;
}
