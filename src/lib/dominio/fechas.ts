export const ZONA = 'America/Argentina/Buenos_Aires';

const formatoPartes = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function partesEnZona(ahora: Date) {
  const p = Object.fromEntries(
    formatoPartes.formatToParts(ahora).map((x) => [x.type, x.value]),
  );
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}

export function hoyEnZona(ahora: Date): string {
  return partesEnZona(ahora).fecha;
}

export function horaEnZona(ahora: Date): string {
  return partesEnZona(ahora).hora;
}

export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function diaAnterior(fecha: string): string {
  return sumarDias(fecha, -1);
}

export function esFechaValida(valor: unknown): valor is string {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const d = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === valor;
}

export function ayerEnZona(ahora: Date): string {
  return diaAnterior(hoyEnZona(ahora));
}

export function esHoraValida(hora: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(hora);
}

export function normalizarHora(hora: string): string {
  return hora.slice(0, 5);
}

const formatoFechaLarga = new Intl.DateTimeFormat('es-AR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

export function formatearFechaLarga(fecha: string): string {
  const p = Object.fromEntries(
    formatoFechaLarga
      .formatToParts(new Date(`${fecha}T12:00:00Z`))
      .map((x) => [x.type, x.value]),
  );
  const dia = p.weekday.charAt(0).toUpperCase() + p.weekday.slice(1);
  return `${dia} ${p.day} de ${p.month}`;
}

export function formatearHora(instanteIso: string): string {
  return horaEnZona(new Date(instanteIso));
}
