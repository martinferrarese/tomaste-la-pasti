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
