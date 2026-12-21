import { describe, expect, it } from 'vitest';
import { validarHoras } from './configuracion';

describe('validarHoras', () => {
  it('acepta dos horas válidas', () => {
    expect(validarHoras({ horaRecordatorio: '22:30', horaAtrasado: '08:00' })).toEqual({
      ok: true,
      horas: { horaRecordatorio: '22:30', horaAtrasado: '08:00' },
    });
  });

  it('rechaza horas inválidas, faltantes o un body que no es objeto', () => {
    const error = { ok: false, error: 'Las horas deben tener formato HH:MM' };
    expect(validarHoras({ horaRecordatorio: '25:00', horaAtrasado: '08:00' })).toEqual(error);
    expect(validarHoras({ horaRecordatorio: '22:00' })).toEqual(error);
    expect(validarHoras(null)).toEqual(error);
    expect(validarHoras('22:00')).toEqual(error);
  });
});
