'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { aplicarToques, type Toques } from '@/lib/casos/estado-optimista';
import { crearGuardado } from '@/lib/casos/guardado';
import type { Estado } from '@/lib/casos/tomas';

const ESPERA_MAXIMA_MS = 15_000;
const AVISO_GUARDANDO_MS = 1_000;
const NO_SE_GUARDO = 'No se pudo guardar, probá de nuevo.';

class SesionVencida extends Error {}
/** Error del servidor con un mensaje para mostrar. */
class Rechazado extends Error {}

async function pedir(url: string, metodo = 'GET', datos?: object): Promise<Estado> {
  const respuesta = await fetch(url, {
    method: metodo,
    ...(datos && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos),
      keepalive: true, // que termine aunque se cierre la app
    }),
    signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
  });
  if (respuesta.status === 401) throw new SesionVencida();
  if (respuesta.status === 400) throw new Rechazado((await respuesta.json()).error);
  if (!respuesta.ok) throw new Error(`Respuesta ${respuesta.status}`);
  return respuesta.json();
}

interface Acciones {
  tocar: (fecha: string, tomada: boolean) => void;
  empezarBlister: (inicio: string) => Promise<void>;
}

export function useEstado() {
  const router = useRouter();
  const [confirmado, setConfirmado] = useState<Estado | null>(null);
  const [toques, setToques] = useState<Toques>({});
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [demorado, setDemorado] = useState(false);
  const acciones = useRef<Acciones | null>(null);

  useEffect(() => {
    function alFallar(e: unknown) {
      if (e instanceof SesionVencida) {
        router.replace('/login');
        return;
      }
      setError(e instanceof Rechazado ? e.message : NO_SE_GUARDO);
      // Si la recarga también falla, queda el mensaje de arriba.
      cargar().catch(() => {});
    }

    const guardado = crearGuardado({
      enviar: (fecha, tomada) => pedir('/api/tomas', tomada ? 'POST' : 'DELETE', { fecha }),
      alCambiar: setToques,
      alConfirmar: setConfirmado,
      alFallar,
    });

    async function cargar() {
      const version = guardado.version();
      const estado = await pedir('/api/estado');
      if (version === guardado.version()) setConfirmado(estado);
    }

    function refrescar() {
      cargar().catch((e) => {
        if (e instanceof SesionVencida) router.replace('/login');
        else setError('No se pudo cargar el estado.');
      });
    }

    acciones.current = {
      tocar(fecha, tomada) {
        setError(null);
        guardado.tocar(fecha, tomada);
      },
      async empezarBlister(inicio) {
        setCreando(true);
        setError(null);
        const version = guardado.version();
        try {
          const estado = await pedir('/api/blisters', 'POST', { inicio });
          if (version === guardado.version()) setConfirmado(estado);
          else refrescar();
        } catch (e) {
          alFallar(e);
        } finally {
          setCreando(false);
        }
      },
    };

    refrescar();
    const alVolver = () => {
      if (document.visibilityState === 'visible') refrescar();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, [router]);

  const pendiente = Object.keys(toques).length > 0;
  useEffect(() => {
    if (!pendiente) return;
    const reloj = setTimeout(() => setDemorado(true), AVISO_GUARDANDO_MS);
    return () => {
      clearTimeout(reloj);
      setDemorado(false);
    };
  }, [pendiente]);

  const estado = useMemo(
    () => confirmado && aplicarToques(confirmado, toques),
    [confirmado, toques],
  );

  return {
    estado,
    error,
    guardando: demorado,
    ocupado: creando || pendiente,
    tocar: (fecha: string, tomada: boolean) => acciones.current?.tocar(fecha, tomada),
    empezarBlister: (inicio: string) => void acciones.current?.empezarBlister(inicio),
  };
}
