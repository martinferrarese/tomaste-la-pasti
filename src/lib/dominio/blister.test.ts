import { describe, expect, it } from 'vitest';
import {
  armarBlister,
  elegirBlisters,
  finDeBlister,
  numeroDePastilla,
  sugerirInicio,
  validarInicio,
} from './blister';
import { sumarDias } from './fechas';

// Domingo. La 28 cae el sábado 2027-04-03.
const INICIO = '2027-03-07';
const pastilla = (hoy: string, numero: number, tomadas: string[] = []) =>
  armarBlister(INICIO, tomadas, hoy).pastillas[numero - 1];

describe('armarBlister', () => {
  it('tiene 28 pastillas con fechas consecutivas, incluso al cruzar el año', () => {
    const b = armarBlister('2027-12-19', [], '2027-12-19');
    expect(b.pastillas).toHaveLength(28);
    expect(b.pastillas[0]).toMatchObject({ numero: 1, fecha: '2027-12-19' });
    expect(b.pastillas[13]).toMatchObject({ numero: 14, fecha: '2028-01-01' });
    expect(b.fin).toBe('2028-01-15');
  });

  it('las primeras 24 son activas y las últimas 4 no', () => {
    const { pastillas } = armarBlister(INICIO, [], INICIO);
    expect(pastillas.filter((p) => p.activa).map((p) => p.numero)).toEqual(
      Array.from({ length: 24 }, (_, i) => i + 1),
    );
  });

  it('la tira de días arranca en el día de inicio', () => {
    expect(armarBlister(INICIO, [], INICIO).dias).toEqual([
      'Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb',
    ]);
    expect(armarBlister('2027-03-10', [], '2027-03-10').dias).toEqual([
      'Mié', 'Jue', 'Vie', 'Sáb', 'Dom', 'Lun', 'Mar',
    ]);
  });

  it('distingue tomada, sin anotar y pendiente', () => {
    const hoy = '2027-03-10'; // pastilla 4
    expect(pastilla(hoy, 1, ['2027-03-07']).estado).toBe('tomada');
    expect(pastilla(hoy, 2).estado).toBe('sin-anotar');
    expect(pastilla(hoy, 4).estado).toBe('pendiente');
    expect(pastilla(hoy, 4, [hoy]).estado).toBe('tomada');
    expect(pastilla(hoy, 5).estado).toBe('pendiente');
  });

  it('solo se pueden tocar la de hoy y la de ayer, estén tomadas o no', () => {
    const hoy = '2027-03-10';
    for (const tomadas of [[], ['2027-03-08', '2027-03-09', hoy]]) {
      const { pastillas } = armarBlister(INICIO, tomadas, hoy);
      expect(pastillas.filter((p) => p.tocable).map((p) => p.numero)).toEqual([3, 4]);
      expect(pastillas.filter((p) => p.esHoy).map((p) => p.numero)).toEqual([4]);
    }
  });
});

describe('numeroDePastilla', () => {
  it('devuelve el número dentro del blister y null afuera', () => {
    expect(numeroDePastilla(INICIO, INICIO)).toBe(1);
    expect(numeroDePastilla(INICIO, finDeBlister(INICIO))).toBe(28);
    expect(numeroDePastilla(INICIO, '2027-03-06')).toBeNull();
    expect(numeroDePastilla(INICIO, '2027-04-04')).toBeNull();
  });
});

describe('elegirBlisters', () => {
  const inicios = ['2027-04-04', INICIO];

  it('el último día muestra el actual y anuncia el próximo', () => {
    expect(elegirBlisters(inicios, '2027-04-03')).toEqual({
      visible: INICIO, anterior: null, proximo: '2027-04-04',
    });
  });

  it('el primer día muestra el nuevo y recuerda el anterior', () => {
    expect(elegirBlisters(inicios, '2027-04-04')).toEqual({
      visible: '2027-04-04', anterior: INICIO, proximo: null,
    });
  });

  it('sin blisters no hay nada para mostrar', () => {
    expect(elegirBlisters([], INICIO)).toEqual({ visible: null, anterior: null, proximo: null });
  });
});

describe('sugerirInicio', () => {
  const fin = finDeBlister(INICIO);
  const siguiente = sumarDias(fin, 1);

  it('no ofrece uno nuevo mientras falte la 28', () => {
    expect(sugerirInicio([INICIO], [], '2027-03-20')).toBeNull();
    expect(sugerirInicio([INICIO], [], fin)).toBeNull();
  });

  it('lo ofrece al anotar la 28 o cuando pasó su fecha', () => {
    expect(sugerirInicio([INICIO], [fin], fin)).toBe(siguiente);
    expect(sugerirInicio([INICIO], [], '2027-04-06')).toBe(siguiente);
  });

  it('no lo ofrece si ya hay uno a futuro', () => {
    expect(sugerirInicio([INICIO, siguiente], [fin], fin)).toBeNull();
  });

  it('sin blisters propone hoy', () => {
    expect(sugerirInicio([], [], '2027-03-20')).toBe('2027-03-20');
  });
});

describe('validarInicio', () => {
  const hoy = '2027-04-03';

  it('acepta desde el día siguiente a la 28 hasta hoy + 7', () => {
    expect(validarInicio('2027-04-04', [INICIO], hoy)).toBeNull();
    expect(validarInicio('2027-04-10', [INICIO], hoy)).toBeNull();
  });

  it('rechaza una fecha que pisa el blister anterior', () => {
    expect(validarInicio('2027-04-03', [INICIO], hoy)).toMatch(/anterior/);
  });

  it('rechaza más de 7 días a futuro', () => {
    expect(validarInicio('2027-04-11', [INICIO], hoy)).toMatch(/7 días/);
  });

  it('rechaza fechas mal formadas', () => {
    expect(validarInicio('mañana', [], hoy)).toMatch(/válida/);
    expect(validarInicio(null, [], hoy)).toMatch(/válida/);
  });

  it('acepta repetir un inicio existente', () => {
    expect(validarInicio(INICIO, [INICIO], hoy)).toBeNull();
  });
});
