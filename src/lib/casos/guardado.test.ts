import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { Toques } from './estado-optimista';
import { crearGuardado } from './guardado';
import type { Estado } from './tomas';

const HOY = '2027-03-10';
const AYER = '2027-03-09';
const respuesta = (hoy: string) => ({ hoy }) as Estado;
const vaciar = () => new Promise((listo) => setTimeout(listo, 0));

describe('crearGuardado', () => {
  let pedidos: {
    fecha: string;
    tomada: boolean;
    responder: (e: Estado) => void;
    fallar: (e: Error) => void;
  }[];
  let alCambiar: Mock<(toques: Toques) => void>;
  let alConfirmar: Mock<(estado: Estado) => void>;
  let alFallar: Mock<(error: unknown) => void>;
  let guardado: ReturnType<typeof crearGuardado>;

  beforeEach(() => {
    pedidos = [];
    alCambiar = vi.fn();
    alConfirmar = vi.fn();
    alFallar = vi.fn();
    guardado = crearGuardado({
      enviar: (fecha, tomada) =>
        new Promise((responder, fallar) => pedidos.push({ fecha, tomada, responder, fallar })),
      alCambiar,
      alConfirmar,
      alFallar,
    });
  });

  it('muestra el toque en el momento y lo saca al confirmarse', async () => {
    guardado.tocar(HOY, true);
    expect(alCambiar).toHaveBeenLastCalledWith({ [HOY]: true });
    pedidos[0].responder(respuesta('a'));
    await vaciar();
    expect(alConfirmar).toHaveBeenCalledWith(respuesta('a'));
    expect(alCambiar).toHaveBeenLastCalledWith({});
  });

  it('con toques seguidos envía de a uno y termina en el último', async () => {
    guardado.tocar(HOY, true);
    guardado.tocar(HOY, false);
    expect(pedidos).toHaveLength(1);
    pedidos[0].responder(respuesta('a'));
    await vaciar();
    expect(alCambiar).toHaveBeenLastCalledWith({ [HOY]: false });
    expect(pedidos.map((p) => p.tomada)).toEqual([true, false]);
    pedidos[1].responder(respuesta('b'));
    await vaciar();
    expect(alCambiar).toHaveBeenLastCalledWith({});
  });

  it('no reenvía si el último toque coincide con lo guardado', async () => {
    guardado.tocar(HOY, true);
    guardado.tocar(HOY, false);
    guardado.tocar(HOY, true);
    pedidos[0].responder(respuesta('a'));
    await vaciar();
    expect(pedidos).toHaveLength(1);
    expect(alCambiar).toHaveBeenLastCalledWith({});
  });

  it('si falla descarta ese toque, avisa y sigue con el otro', async () => {
    guardado.tocar(HOY, true);
    guardado.tocar(AYER, true);
    const error = new Error('red');
    pedidos[0].fallar(error);
    await vaciar();
    expect(alFallar).toHaveBeenCalledWith(error);
    expect(alCambiar).toHaveBeenLastCalledWith({ [AYER]: true });
    expect(pedidos[1]).toMatchObject({ fecha: AYER, tomada: true });
    pedidos[1].responder(respuesta('b'));
    await vaciar();
    expect(alCambiar).toHaveBeenLastCalledWith({});
  });

  it('cambia de versión al enviar y al terminar', async () => {
    const inicial = guardado.version();
    guardado.tocar(HOY, true);
    const enCurso = guardado.version();
    expect(enCurso).not.toBe(inicial);
    pedidos[0].responder(respuesta('a'));
    await vaciar();
    expect(guardado.version()).not.toBe(enCurso);
  });
});
