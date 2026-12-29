import { diaAnterior, esFechaValida, sumarDias } from './fechas';

const PASTILLAS = 28;
const ACTIVAS = 24;
const MAXIMO_DIAS_A_FUTURO = 7;
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export interface Pastilla {
  numero: number;
  fecha: string; // YYYY-MM-DD
  activa: boolean;
  estado: 'tomada' | 'sin-anotar' | 'pendiente';
  esHoy: boolean;
  tocable: boolean;
}

export interface Blister {
  inicio: string;
  fin: string;
  dias: string[];
  pastillas: Pastilla[];
}

export function finDeBlister(inicio: string): string {
  return sumarDias(inicio, PASTILLAS - 1);
}

export function numeroDePastilla(inicio: string, fecha: string): number | null {
  const dias = (Date.parse(fecha) - Date.parse(inicio)) / 86_400_000;
  return dias >= 0 && dias < PASTILLAS ? dias + 1 : null;
}

export function armarBlister(inicio: string, fechasTomadas: string[], hoy: string): Blister {
  const ayer = diaAnterior(hoy);
  const primerDia = new Date(`${inicio}T00:00:00Z`).getUTCDay();
  return {
    inicio,
    fin: finDeBlister(inicio),
    dias: DIAS.map((_, i) => DIAS[(primerDia + i) % 7]),
    pastillas: Array.from({ length: PASTILLAS }, (_, i) => {
      const fecha = sumarDias(inicio, i);
      const tomada = fechasTomadas.includes(fecha);
      return {
        numero: i + 1,
        fecha,
        activa: i < ACTIVAS,
        estado: tomada ? 'tomada' : fecha < hoy ? 'sin-anotar' : 'pendiente',
        esHoy: fecha === hoy,
        tocable: fecha === hoy || fecha === ayer,
      };
    }),
  };
}

export function elegirBlisters(inicios: string[], hoy: string) {
  const orden = [...inicios].sort();
  const empezados = orden.filter((i) => i <= hoy);
  return {
    visible: empezados.at(-1) ?? null,
    anterior: empezados.at(-2) ?? null,
    proximo: orden.find((i) => i > hoy) ?? null,
  };
}

/** Fecha propuesta para empezar un blister, o null si todavía no corresponde. */
export function sugerirInicio(
  inicios: string[],
  fechasTomadas: string[],
  hoy: string,
): string | null {
  const { visible, proximo } = elegirBlisters(inicios, hoy);
  if (proximo) return null;
  if (!visible) return hoy;
  const fin = finDeBlister(visible);
  return hoy > fin || fechasTomadas.includes(fin) ? sumarDias(fin, 1) : null;
}

/** Devuelve el mensaje de error, o null si el inicio es válido. */
export function validarInicio(inicio: unknown, inicios: string[], hoy: string): string | null {
  if (!esFechaValida(inicio)) return 'La fecha no es válida.';
  if (inicios.includes(inicio)) return null;
  const ultimo = [...inicios].sort().at(-1);
  if (ultimo && inicio <= finDeBlister(ultimo)) {
    return 'La fecha se superpone con el blister anterior.';
  }
  if (inicio > sumarDias(hoy, MAXIMO_DIAS_A_FUTURO)) {
    return 'La fecha no puede ser más de 7 días después de hoy.';
  }
  return null;
}
