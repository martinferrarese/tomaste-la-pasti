'use client';

import { useState } from 'react';
import { esFechaValida, formatearFechaLarga } from '@/lib/dominio/fechas';

interface Props {
  sugerido: string;
  ocupado: boolean;
  alEmpezar: (inicio: string) => void;
}

export function NuevoBlister({ sugerido, ocupado, alEmpezar }: Props) {
  const [inicio, setInicio] = useState(sugerido);
  const valida = esFechaValida(inicio);
  return (
    <form
      className="tarjeta"
      onSubmit={(e) => {
        e.preventDefault();
        alEmpezar(inicio);
      }}
    >
      <label className="campo">
        Primera pastilla
        <input type="date" required value={inicio} onChange={(e) => setInicio(e.target.value)} />
      </label>
      {valida && <p className="detalle">{formatearFechaLarga(inicio)}</p>}
      <button className="boton-principal" disabled={ocupado || !valida}>
        Empezar blister nuevo
      </button>
    </form>
  );
}
