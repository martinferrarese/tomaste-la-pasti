import { describe, expect, it } from 'vitest';
import {
  ayerEnZona,
  diaAnterior,
  esFechaValida,
  esHoraValida,
  formatearFechaLarga,
  formatearHora,
  horaEnZona,
  hoyEnZona,
  normalizarHora,
  sumarDias,
} from './fechas';

describe('fechas en zona Argentina', () => {
  it('a las 22:30 en Argentina ya es el día siguiente en UTC, pero hoy sigue siendo el día argentino', () => {
    const ahora = new Date('2026-12-21T01:30:00Z');
    expect(hoyEnZona(ahora)).toBe('2026-12-20');
    expect(horaEnZona(ahora)).toBe('22:30');
  });

  it('pasada la medianoche argentina cambia el día', () => {
    const ahora = new Date('2026-12-21T03:05:00Z');
    expect(hoyEnZona(ahora)).toBe('2026-12-21');
    expect(horaEnZona(ahora)).toBe('00:05');
  });

  it('ayer es el día anterior al día argentino', () => {
    expect(ayerEnZona(new Date('2026-12-21T01:30:00Z'))).toBe('2026-12-19');
  });

  it('diaAnterior cruza meses y años', () => {
    expect(diaAnterior('2027-01-01')).toBe('2026-12-31');
    expect(diaAnterior('2027-03-01')).toBe('2027-02-28');
  });
});

describe('horas', () => {
  it('valida HH:MM de 24 horas', () => {
    expect(esHoraValida('23:00')).toBe(true);
    expect(esHoraValida('09:05')).toBe(true);
    expect(esHoraValida('00:00')).toBe(true);
    expect(esHoraValida('24:00')).toBe(false);
    expect(esHoraValida('9:00')).toBe(false);
    expect(esHoraValida('12:60')).toBe(false);
    expect(esHoraValida('')).toBe(false);
  });

  it('normaliza el formato time de Postgres', () => {
    expect(normalizarHora('23:00:00')).toBe('23:00');
    expect(normalizarHora('09:30')).toBe('09:30');
  });
});

describe('formatos para pantalla', () => {
  it('formatea la fecha larga en español con mayúscula inicial', () => {
    expect(formatearFechaLarga('2026-12-20')).toBe('Domingo 20 de diciembre');
  });

  it('formatea la hora de un instante en zona Argentina', () => {
    expect(formatearHora('2026-12-21T02:12:00Z')).toBe('23:12');
  });
});

describe('operaciones con fechas', () => {
  it('suma y resta días cruzando meses y años', () => {
    expect(sumarDias('2027-12-31', 1)).toBe('2028-01-01');
    expect(sumarDias('2027-03-01', -1)).toBe('2027-02-28');
    expect(sumarDias('2027-03-07', 0)).toBe('2027-03-07');
  });

  it('valida fechas reales con formato YYYY-MM-DD', () => {
    expect(esFechaValida('2028-02-29')).toBe(true);
    expect(esFechaValida('2027-02-29')).toBe(false);
    expect(esFechaValida('2027-13-01')).toBe(false);
    expect(esFechaValida('7/3/2027')).toBe(false);
    expect(esFechaValida(undefined)).toBe(false);
  });
});
