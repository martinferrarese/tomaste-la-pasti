import { diaAnterior } from '@/lib/dominio/fechas';
import type { Estado } from './tomas';

/** Toques todavía sin confirmar: fecha → si quedó tomada. */
export type Toques = Record<string, boolean>;

/** El estado como va a quedar cuando se guarden los toques. */
export function aplicarToques(estado: Estado, toques: Toques): Estado {
  if (Object.keys(toques).length === 0) return estado;
  const { hoy, blister } = estado;
  const ayer = diaAnterior(hoy);

  let ayerSinAnotar = estado.ayerSinAnotar;
  if (toques[ayer] === true) ayerSinAnotar = null;
  if (toques[ayer] === false) {
    const pastilla = blister?.pastillas.find((p) => p.fecha === ayer);
    if (pastilla) {
      ayerSinAnotar = { fecha: ayer, numero: pastilla.numero, enBlisterAnterior: false };
    }
  }

  return {
    ...estado,
    ayerSinAnotar,
    blister: blister && {
      ...blister,
      pastillas: blister.pastillas.map((p) => {
        const tomada = toques[p.fecha];
        if (tomada === undefined) return p;
        return { ...p, estado: tomada ? 'tomada' : p.fecha < hoy ? 'sin-anotar' : 'pendiente' };
      }),
    },
  };
}
