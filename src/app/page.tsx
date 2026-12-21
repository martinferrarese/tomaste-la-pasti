'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import type { Estado } from '@/lib/casos/tomas';
import { formatearFechaLarga, formatearHora } from '@/lib/dominio/fechas';
import type { Dia } from '@/lib/dominio/tipos';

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
    () => fetch('/api/estado').then(aplicarRespuesta),
    [aplicarRespuesta],
  );

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function cambiar(dia: Dia, metodo: 'POST' | 'DELETE') {
    if (metodo === 'DELETE' && !confirm(`¿Seguro que querés desmarcar el día de ${dia}?`)) return;
    setOcupado(true);
    setError(null);
    try {
      const respuesta = await fetch('/api/tomas', {
        method: metodo,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dia }),
      });
      if (!respuesta.ok) throw new Error();
      setEstado(await respuesta.json());
    } catch {
      setError('No se pudo guardar, probá de nuevo.');
      await cargar();
    } finally {
      setOcupado(false);
    }
  }

  return (
    <main className="contenedor">
      <header className="encabezado">
        <h1>¿Tomaste la pasti?</h1>
        <Link href="/configuracion" aria-label="Configuración">
          ⚙️
        </Link>
      </header>

      {error && <p className="error">{error}</p>}
      {!estado && !error && <p className="fecha">Cargando…</p>}

      {estado && (
        <>
          <p className="fecha">{formatearFechaLarga(estado.hoy.fecha)}</p>

          <section className="tarjeta">
            {estado.hoy.toma ? (
              <>
                <p className="tomada">✅ Tomada</p>
                <p className="detalle">Anotada a las {formatearHora(estado.hoy.toma.marcadaAt)}</p>
                <button className="boton-texto" disabled={ocupado} onClick={() => cambiar('hoy', 'DELETE')}>
                  Deshacer
                </button>
              </>
            ) : (
              <button className="boton-principal" disabled={ocupado} onClick={() => cambiar('hoy', 'POST')}>
                Marcar como tomada
              </button>
            )}
          </section>

          {estado.ayer.visible &&
            (estado.ayer.toma ? (
              <section className="tarjeta">
                <p className="detalle">Ayer: ✅ Tomada</p>
                <button className="boton-texto" disabled={ocupado} onClick={() => cambiar('ayer', 'DELETE')}>
                  Deshacer
                </button>
              </section>
            ) : (
              <section className="tarjeta aviso">
                <p>⚠️ Ayer no se anotó</p>
                <button className="boton-secundario" disabled={ocupado} onClick={() => cambiar('ayer', 'POST')}>
                  La tomó ayer, me olvidé de anotar
                </button>
              </section>
            ))}
        </>
      )}
    </main>
  );
}
