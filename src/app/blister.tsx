import { Fragment } from 'react';
import type { Blister, Pastilla } from '@/lib/dominio/blister';
import { formatearFechaLarga } from '@/lib/dominio/fechas';

const TEXTO_ESTADO = {
  tomada: 'tomada',
  'sin-anotar': 'sin anotar',
  pendiente: 'pendiente',
} as const;

const SIMBOLO = { tomada: '✓', 'sin-anotar': '!', pendiente: '' } as const;

interface Props {
  blister: Blister;
  ocupado: boolean;
  alTocar: (pastilla: Pastilla) => void;
}

export function VistaBlister({ blister, ocupado, alTocar }: Props) {
  return (
    <section className="blister" aria-label="Blister">
      {blister.dias.map((dia) => (
        <span key={dia} className="blister-dia">
          {dia}
        </span>
      ))}
      {blister.pastillas.map((p) => (
        <Fragment key={p.numero}>
          {p.numero === 25 && (
            <>
              <span className="blister-bajada" aria-hidden="true">
                ↴
              </span>
              <span className="blister-marca" aria-hidden="true">
                fucsia
              </span>
            </>
          )}
          <Celda pastilla={p} ocupado={ocupado} alTocar={alTocar} />
          {p.numero % 7 === 0 && p.numero < 28 && (
            <span className="blister-retorno" aria-hidden="true" />
          )}
        </Fragment>
      ))}
    </section>
  );
}

function Celda({ pastilla: p, ocupado, alTocar }: Omit<Props, 'blister'> & { pastilla: Pastilla }) {
  const clases = ['pastilla', p.activa ? 'activa' : 'placebo', p.estado, p.esHoy && 'hoy']
    .filter(Boolean)
    .join(' ');
  const etiqueta = `Pastilla ${p.numero}, ${formatearFechaLarga(p.fecha)}, ${TEXTO_ESTADO[p.estado]}`;
  return (
    <span className="blister-celda" style={{ gridColumn: ((p.numero - 1) % 7) + 1 }}>
      <span className="blister-numero" aria-hidden="true">
        {p.numero}
      </span>
      {p.tocable ? (
        <button
          className={clases}
          disabled={ocupado}
          aria-label={etiqueta}
          aria-pressed={p.estado === 'tomada'}
          onClick={() => alTocar(p)}
        >
          {SIMBOLO[p.estado]}
        </button>
      ) : (
        <span className={clases} role="img" aria-label={etiqueta}>
          {SIMBOLO[p.estado]}
        </span>
      )}
    </span>
  );
}
