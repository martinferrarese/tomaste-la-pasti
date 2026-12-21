import { ayerEnZona, horaEnZona, hoyEnZona } from './fechas';
import type { Configuracion, Notificacion } from './tipos';

export interface EntradaEvaluacion {
  ahora: Date;
  config: Configuracion;
  hayTomaHoy: boolean;
  hayTomaAyer: boolean;
  enviadas: Notificacion[];
}

export function evaluarNotificaciones(entrada: EntradaEvaluacion): Notificacion[] {
  const { ahora, config, hayTomaHoy, hayTomaAyer, enviadas } = entrada;
  const hoy = hoyEnZona(ahora);
  const ayer = ayerEnZona(ahora);
  const hora = horaEnZona(ahora);

  const yaEnviada = (n: Notificacion) =>
    enviadas.some((e) => e.tipo === n.tipo && e.fechaObjetivo === n.fechaObjetivo);

  const resultado: Notificacion[] = [];

  const recordatorio: Notificacion = { tipo: 'recordatorio', fechaObjetivo: hoy };
  if (hora >= config.horaRecordatorio && !hayTomaHoy && !yaEnviada(recordatorio)) {
    resultado.push(recordatorio);
  }

  const atrasado: Notificacion = { tipo: 'atrasado', fechaObjetivo: ayer };
  if (
    hora >= config.horaAtrasado &&
    !hayTomaAyer &&
    ayer >= config.inicioUso &&
    !yaEnviada(atrasado)
  ) {
    resultado.push(atrasado);
  }

  return resultado;
}
