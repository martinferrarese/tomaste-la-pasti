import type {
  Configuracion,
  Notificacion,
  SuscripcionPush,
  Toma,
} from '@/lib/dominio/tipos';
import type { Repositorio } from '@/lib/repositorio';

export class RepoEnMemoria implements Repositorio {
  tomas = new Map<string, Toma>();
  config: Configuracion = {
    horaRecordatorio: '23:00',
    horaAtrasado: '09:00',
    inicioUso: '2026-12-01',
  };
  subs: { userId: string; suscripcion: SuscripcionPush }[] = [];
  enviadas: Notificacion[] = [];
  inicios: string[] = [];

  async tomasDe(fechas: string[]) {
    return fechas.flatMap((f) => {
      const t = this.tomas.get(f);
      return t ? [t] : [];
    });
  }

  async tomasEntre(desde: string, hasta: string) {
    return [...this.tomas.values()].filter((t) => t.fecha >= desde && t.fecha <= hasta);
  }

  async iniciosDeBlisters() {
    return [...this.inicios];
  }

  async crearBlister(inicio: string) {
    if (!this.inicios.includes(inicio)) this.inicios.push(inicio);
  }

  async insertarToma(fecha: string, ahora: Date) {
    if (!this.tomas.has(fecha)) this.tomas.set(fecha, { fecha, marcadaAt: ahora.toISOString() });
  }

  async borrarToma(fecha: string) {
    this.tomas.delete(fecha);
  }

  async obtenerConfiguracion() {
    return { ...this.config };
  }

  async actualizarHoras(horas: Pick<Configuracion, 'horaRecordatorio' | 'horaAtrasado'>) {
    this.config = { ...this.config, ...horas };
  }

  async guardarSuscripcion(userId: string, suscripcion: SuscripcionPush) {
    this.subs = this.subs.filter((s) => s.suscripcion.endpoint !== suscripcion.endpoint);
    this.subs.push({ userId, suscripcion });
  }

  async suscripciones(userId?: string) {
    return this.subs.filter((s) => !userId || s.userId === userId).map((s) => s.suscripcion);
  }

  async borrarSuscripcion(endpoint: string) {
    this.subs = this.subs.filter((s) => s.suscripcion.endpoint !== endpoint);
  }

  async notificacionesEnviadas(fechas: string[]) {
    return this.enviadas.filter((n) => fechas.includes(n.fechaObjetivo));
  }

  async registrarEnviada(n: Notificacion) {
    const existe = this.enviadas.some(
      (e) => e.tipo === n.tipo && e.fechaObjetivo === n.fechaObjetivo,
    );
    if (!existe) this.enviadas.push(n);
  }
}
