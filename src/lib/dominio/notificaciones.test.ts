import { describe, expect, it } from 'vitest';
import { evaluarNotificaciones, type EntradaEvaluacion } from './notificaciones';

// 2026-12-20 en Argentina (UTC-3). Helper: hora local AR → Date.
const enAR = (fecha: string, hora: string) => new Date(`${fecha}T${hora}:00-03:00`);

const base = (cambios: Partial<EntradaEvaluacion> = {}): EntradaEvaluacion => ({
  ahora: enAR('2026-12-20', '12:00'),
  config: { horaRecordatorio: '23:00', horaAtrasado: '09:00', inicioUso: '2026-12-01' },
  hayTomaHoy: false,
  hayTomaAyer: true,
  enviadas: [],
  inicios: [],
  ...cambios,
});

describe('recordatorio', () => {
  it('no se manda antes de la hora', () => {
    expect(evaluarNotificaciones(base({ ahora: enAR('2026-12-20', '22:59') }))).toEqual([]);
  });

  it('se manda a partir de la hora si hoy no hay toma', () => {
    expect(evaluarNotificaciones(base({ ahora: enAR('2026-12-20', '23:00') }))).toEqual([
      { tipo: 'recordatorio', fechaObjetivo: '2026-12-20' },
    ]);
  });

  it('se recupera si el cron se demoró', () => {
    expect(evaluarNotificaciones(base({ ahora: enAR('2026-12-20', '23:47') }))).toEqual([
      { tipo: 'recordatorio', fechaObjetivo: '2026-12-20' },
    ]);
  });

  it('no se manda si hoy ya hay toma', () => {
    expect(
      evaluarNotificaciones(base({ ahora: enAR('2026-12-20', '23:10'), hayTomaHoy: true })),
    ).toEqual([]);
  });

  it('no se manda dos veces el mismo día', () => {
    expect(
      evaluarNotificaciones(
        base({
          ahora: enAR('2026-12-20', '23:10'),
          enviadas: [{ tipo: 'recordatorio', fechaObjetivo: '2026-12-20' }],
        }),
      ),
    ).toEqual([]);
  });
});

describe('atrasado', () => {
  it('no se manda antes de la hora', () => {
    expect(
      evaluarNotificaciones(base({ ahora: enAR('2026-12-20', '08:59'), hayTomaAyer: false })),
    ).toEqual([]);
  });

  it('se manda a partir de la hora si ayer no hay toma', () => {
    expect(
      evaluarNotificaciones(base({ ahora: enAR('2026-12-20', '09:00'), hayTomaAyer: false })),
    ).toEqual([{ tipo: 'atrasado', fechaObjetivo: '2026-12-19' }]);
  });

  it('no se manda si ayer hay toma', () => {
    expect(evaluarNotificaciones(base({ ahora: enAR('2026-12-20', '09:30') }))).toEqual([]);
  });

  it('no se manda dos veces por el mismo día', () => {
    expect(
      evaluarNotificaciones(
        base({
          ahora: enAR('2026-12-20', '10:00'),
          hayTomaAyer: false,
          enviadas: [{ tipo: 'atrasado', fechaObjetivo: '2026-12-19' }],
        }),
      ),
    ).toEqual([]);
  });

  it('no se manda si ayer es anterior al inicio de uso', () => {
    expect(
      evaluarNotificaciones(
        base({
          ahora: enAR('2026-12-20', '09:30'),
          hayTomaAyer: false,
          config: { horaRecordatorio: '23:00', horaAtrasado: '09:00', inicioUso: '2026-12-20' },
        }),
      ),
    ).toEqual([]);
  });

  it('se manda si ayer es justo el día de inicio de uso', () => {
    expect(
      evaluarNotificaciones(
        base({
          ahora: enAR('2026-12-20', '09:30'),
          hayTomaAyer: false,
          config: { horaRecordatorio: '23:00', horaAtrasado: '09:00', inicioUso: '2026-12-19' },
        }),
      ),
    ).toEqual([{ tipo: 'atrasado', fechaObjetivo: '2026-12-19' }]);
  });
});

describe('combinado', () => {
  it('puede devolver ambos avisos a la vez', () => {
    expect(
      evaluarNotificaciones(base({ ahora: enAR('2026-12-20', '23:30'), hayTomaAyer: false })),
    ).toEqual([
      { tipo: 'recordatorio', fechaObjetivo: '2026-12-20' },
      { tipo: 'atrasado', fechaObjetivo: '2026-12-19' },
    ]);
  });

  it('usa el día argentino aunque en UTC ya sea mañana', () => {
    // 23:30 AR del 20 = 02:30 UTC del 21
    expect(
      evaluarNotificaciones(base({ ahora: new Date('2026-12-21T02:30:00Z') })),
    ).toEqual([{ tipo: 'recordatorio', fechaObjetivo: '2026-12-20' }]);
  });
});

describe('avisos de blister', () => {
  // Fechas inventadas. Del 7/3 al 3/4: la 22 cae el 28/3 y el próximo empieza el 4/4.
  const inicio = '2027-03-07';
  const evaluar = (fecha: string, hora: string, cambios: Partial<EntradaEvaluacion> = {}) =>
    evaluarNotificaciones(base({ ahora: enAR(fecha, hora), inicios: [inicio], ...cambios }));

  it('avisa por la caja una semana antes del próximo, desde la hora', () => {
    expect(evaluar('2027-03-28', '08:59')).toEqual([]);
    expect(evaluar('2027-03-28', '09:00')).toEqual([
      { tipo: 'caja', fechaObjetivo: '2027-03-28' },
    ]);
  });

  it('no avisa por la caja el día anterior ni el siguiente', () => {
    expect(evaluar('2027-03-27', '12:00')).toEqual([]);
    expect(evaluar('2027-03-29', '12:00')).toEqual([]);
  });

  it('avisa el día propuesto si el blister nuevo no está creado', () => {
    expect(evaluar('2027-04-04', '08:59')).toEqual([]);
    expect(evaluar('2027-04-04', '09:00')).toEqual([
      { tipo: 'blister-nuevo', fechaObjetivo: '2027-04-04' },
    ]);
    expect(evaluar('2027-04-03', '12:00')).toEqual([]);
    expect(evaluar('2027-04-05', '12:00')).toEqual([]);
  });

  it('avisa el día que empieza si ya está creado', () => {
    expect(evaluar('2027-04-04', '09:00', { inicios: [inicio, '2027-04-04'] })).toEqual([
      { tipo: 'blister-nuevo', fechaObjetivo: '2027-04-04' },
    ]);
  });

  it('si se creó con fecha posterior, avisa el día real y no el propuesto', () => {
    const inicios = [inicio, '2027-04-06'];
    expect(evaluar('2027-04-04', '12:00', { inicios })).toEqual([]);
    expect(evaluar('2027-04-06', '09:00', { inicios })).toEqual([
      { tipo: 'blister-nuevo', fechaObjetivo: '2027-04-06' },
    ]);
  });

  it('no repite los avisos ya enviados', () => {
    expect(
      evaluar('2027-03-28', '12:00', {
        enviadas: [{ tipo: 'caja', fechaObjetivo: '2027-03-28' }],
      }),
    ).toEqual([]);
    expect(
      evaluar('2027-04-04', '12:00', {
        inicios: [inicio, '2027-04-04'],
        enviadas: [{ tipo: 'blister-nuevo', fechaObjetivo: '2027-04-04' }],
      }),
    ).toEqual([]);
  });

  it('usa la hora configurada para el atrasado', () => {
    const config = { horaRecordatorio: '23:00', horaAtrasado: '10:30', inicioUso: '2026-12-01' };
    expect(evaluar('2027-03-28', '10:00', { config })).toEqual([]);
    expect(evaluar('2027-03-28', '10:30', { config })).toHaveLength(1);
  });

  it('cruza el año', () => {
    const inicios = ['2027-12-15'];
    expect(evaluar('2028-01-05', '09:00', { inicios })).toEqual([
      { tipo: 'caja', fechaObjetivo: '2028-01-05' },
    ]);
    expect(evaluar('2028-01-12', '09:00', { inicios })).toEqual([
      { tipo: 'blister-nuevo', fechaObjetivo: '2028-01-12' },
    ]);
  });

  it('convive con el atrasado', () => {
    expect(evaluar('2027-04-04', '09:00', { hayTomaAyer: false })).toEqual([
      { tipo: 'atrasado', fechaObjetivo: '2027-04-03' },
      { tipo: 'blister-nuevo', fechaObjetivo: '2027-04-04' },
    ]);
  });

  it('sin blisters no avisa nada', () => {
    expect(evaluar('2027-04-04', '12:00', { inicios: [] })).toEqual([]);
  });
});
