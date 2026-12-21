import { esHoraValida } from '@/lib/dominio/fechas';
import type { Configuracion } from '@/lib/dominio/tipos';

type Horas = Pick<Configuracion, 'horaRecordatorio' | 'horaAtrasado'>;

export type ResultadoHoras = { ok: true; horas: Horas } | { ok: false; error: string };

export function validarHoras(body: unknown): ResultadoHoras {
  const datos = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  const { horaRecordatorio, horaAtrasado } = datos;
  if (
    typeof horaRecordatorio !== 'string' ||
    typeof horaAtrasado !== 'string' ||
    !esHoraValida(horaRecordatorio) ||
    !esHoraValida(horaAtrasado)
  ) {
    return { ok: false, error: 'Las horas deben tener formato HH:MM' };
  }
  return { ok: true, horas: { horaRecordatorio, horaAtrasado } };
}
