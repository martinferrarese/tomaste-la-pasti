'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import type { Estado } from '@/lib/casos/tomas';
import { formatearFechaLarga } from '@/lib/dominio/fechas';
import { VistaBlister } from './blister';
import { NuevoBlister } from './nuevo-blister';

const enFrase = (fecha: string) => formatearFechaLarga(fecha).toLowerCase();

export default function Hoy() {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const router = useRouter();

  const aplicarRespuesta = useCallback(
    async (respuesta: Response) => {
      if (respuesta.status === 401) {
        router.replace('/login');
        return;
      }
      if (!respuesta.ok) {
        setError('No se pudo cargar el estado.');
        return;
      }
      setEstado(await respuesta.json());
    },
    [router],
  );

  const cargar = useCallback(
    () =>
      fetch('/api/estado')
        .then(aplicarRespuesta)
        .catch(() => setError('No se pudo cargar el estado.')),
    [aplicarRespuesta],
  );

  useEffect(() => {
    void cargar();
    const alVolver = () => {
      if (document.visibilityState === 'visible') void cargar();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, [cargar]);

  async function guardar(url: string, metodo: 'POST' | 'DELETE', datos: object) {
    setOcupado(true);
    setError(null);
    try {
      const respuesta = await fetch(url, {
        method: metodo,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });
      if (respuesta.status === 400) {
        setError((await respuesta.json()).error);
        await cargar();
        return;
      }
      if (!respuesta.ok) throw new Error();
      setEstado(await respuesta.json());
    } catch {
      setError('No se pudo guardar, probá de nuevo.');
      await cargar();
    } finally {
      setOcupado(false);
    }
  }

  const ayer = estado?.ayerSinAnotar;

  return (
    <main className="contenedor">
      <header className="encabezado">
        <h1>¿Tomaste la pasti?</h1>
        <Link href="/configuracion" aria-label="Configuración">
          ⚙️
        </Link>
      </header>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!estado && !error && <p className="fecha">Cargando…</p>}

      {estado && (
        <>
          <p className="fecha">{formatearFechaLarga(estado.hoy)}</p>

          {ayer && !ayer.enBlisterAnterior && (
            <p className="tarjeta aviso">
              Ayer no se anotó la {ayer.numero}. Tocala para anotarla.
            </p>
          )}
          {ayer?.enBlisterAnterior && (
            <section className="tarjeta aviso">
              <p>Ayer no se anotó la {ayer.numero}.</p>
              <button
                className="boton-secundario"
                disabled={ocupado}
                onClick={() => guardar('/api/tomas', 'POST', { fecha: ayer.fecha })}
              >
                Anotar la {ayer.numero} de ayer
              </button>
            </section>
          )}

          {estado.blister && (
            <>
              <VistaBlister
                blister={estado.blister}
                ocupado={ocupado}
                alTocar={(p) =>
                  guardar('/api/tomas', p.estado === 'tomada' ? 'DELETE' : 'POST', {
                    fecha: p.fecha,
                  })
                }
              />
              <p className="blister-fin">Termina el {enFrase(estado.blister.fin)}</p>
            </>
          )}

          {estado.proximo && (
            <p className="blister-fin">El próximo empieza el {enFrase(estado.proximo)}</p>
          )}
          {estado.inicioSugerido && (
            <NuevoBlister
              key={estado.inicioSugerido}
              sugerido={estado.inicioSugerido}
              ocupado={ocupado}
              alEmpezar={(inicio) => guardar('/api/blisters', 'POST', { inicio })}
            />
          )}
        </>
      )}
    </main>
  );
}
