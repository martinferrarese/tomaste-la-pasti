'use client';

import Link from 'next/link';
import { formatearFechaLarga } from '@/lib/dominio/fechas';
import { VistaBlister } from './blister';
import { NuevoBlister } from './nuevo-blister';
import { useEstado } from './use-estado';

const enFrase = (fecha: string) => formatearFechaLarga(fecha).toLowerCase();

export default function Hoy() {
  const { estado, error, guardando, ocupado, tocar, empezarBlister } = useEstado();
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
                onClick={() => tocar(ayer.fecha, true)}
              >
                Anotar la {ayer.numero} de ayer
              </button>
            </section>
          )}

          {estado.blister && (
            <>
              <VistaBlister
                blister={estado.blister}
                alTocar={(p) => tocar(p.fecha, p.estado !== 'tomada')}
              />
              <p className="guardando" role="status">
                {guardando && 'Guardando…'}
              </p>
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
              alEmpezar={empezarBlister}
            />
          )}
        </>
      )}
    </main>
  );
}
