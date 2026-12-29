import type {
  Configuracion,
  Notificacion,
  SuscripcionPush,
  Toma,
} from './dominio/tipos';

export interface Repositorio {
  tomasDe(fechas: string[]): Promise<Toma[]>;
  /** Ambos extremos incluidos. */
  tomasEntre(desde: string, hasta: string): Promise<Toma[]>;
  iniciosDeBlisters(): Promise<string[]>;
  /** Idempotente por fecha de inicio. */
  crearBlister(inicio: string): Promise<void>;
  /** Idempotente: si ya existe la toma de esa fecha, no hace nada. */
  insertarToma(fecha: string, ahora: Date): Promise<void>;
  /** Idempotente: si no existe, no hace nada. */
  borrarToma(fecha: string): Promise<void>;
  obtenerConfiguracion(): Promise<Configuracion>;
  actualizarHoras(horas: Pick<Configuracion, 'horaRecordatorio' | 'horaAtrasado'>): Promise<void>;
  /** Upsert por endpoint. */
  guardarSuscripcion(userId: string, suscripcion: SuscripcionPush): Promise<void>;
  /** Sin userId devuelve todas. */
  suscripciones(userId?: string): Promise<SuscripcionPush[]>;
  borrarSuscripcion(endpoint: string): Promise<void>;
  notificacionesEnviadas(fechas: string[]): Promise<Notificacion[]>;
  /** Idempotente por (tipo, fechaObjetivo). */
  registrarEnviada(notificacion: Notificacion, ahora: Date): Promise<void>;
}
