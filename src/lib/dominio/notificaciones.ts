import { elegirBlisters, finDeBlister } from './blister';
import { ayerEnZona, horaEnZona, hoyEnZona, sumarDias } from './fechas';
import type { Configuracion, Notificacion } from './tipos';

export interface EntradaEvaluacion {
  ahora: Date;
  config: Configuracion;
  hayTomaHoy: boolean;
  hayTomaAyer: boolean;
  enviadas: Notificacion[];
  inicios: string[]; // de todos los blisters
}

export function evaluarNotificaciones(entrada: EntradaEvaluacion): Notificacion[] {
  const { ahora, config, hayTomaHoy, hayTomaAyer, enviadas, inicios } = entrada;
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

  const { visible, proximo } = elegirBlisters(inicios, hoy);
  if (visible && hora >= config.horaAtrasado) {
    const siguiente = sumarDias(finDeBlister(visible), 1);

    const caja: Notificacion = { tipo: 'caja', fechaObjetivo: hoy };
    if (hoy === sumarDias(siguiente, -7) && !yaEnviada(caja)) resultado.push(caja);

    const nuevo: Notificacion = { tipo: 'blister-nuevo', fechaObjetivo: hoy };
    const empiezaHoy = hoy === visible || (hoy === siguiente && !proximo);
    if (empiezaHoy && !yaEnviada(nuevo)) resultado.push(nuevo);
  }

  return resultado;
}
