import {
  armarBlister,
  elegirBlisters,
  finDeBlister,
  numeroDePastilla,
  sugerirInicio,
  type Blister,
} from '@/lib/dominio/blister';
import { ayerEnZona, hoyEnZona } from '@/lib/dominio/fechas';
import type { Repositorio } from '@/lib/repositorio';

export interface Estado {
  hoy: string;
  blister: Blister | null;
  proximo: string | null;
  inicioSugerido: string | null;
  ayerSinAnotar: { fecha: string; numero: number; enBlisterAnterior: boolean } | null;
}

/** `escritura`: guardado en curso; las tomas se leen recién cuando termina. */
export async function obtenerEstado(
  repo: Repositorio,
  ahora: Date,
  escritura?: Promise<void>,
): Promise<Estado> {
  const hoy = hoyEnZona(ahora);
  const ayer = ayerEnZona(ahora);
  const [inicios] = await Promise.all([repo.iniciosDeBlisters(), escritura]);
  const { visible, anterior, proximo } = elegirBlisters(inicios, hoy);

  const tomas = visible
    ? await repo.tomasEntre(ayer < visible ? ayer : visible, finDeBlister(visible))
    : [];
  const fechas = tomas.map((t) => t.fecha);

  const enVisible = visible && numeroDePastilla(visible, ayer);
  const enAnterior = anterior && numeroDePastilla(anterior, ayer);
  const numero = enVisible || enAnterior;

  return {
    hoy,
    blister: visible ? armarBlister(visible, fechas, hoy) : null,
    proximo,
    inicioSugerido: sugerirInicio(inicios, fechas, hoy),
    ayerSinAnotar:
      numero && !fechas.includes(ayer)
        ? { fecha: ayer, numero, enBlisterAnterior: !enVisible }
        : null,
  };
}

/** Solo se puede anotar o desmarcar hoy y ayer. */
export function fechaEditable(valor: unknown, ahora: Date): string | null {
  return valor === hoyEnZona(ahora) || valor === ayerEnZona(ahora) ? (valor as string) : null;
}

export async function marcarToma(repo: Repositorio, fecha: string, ahora: Date): Promise<void> {
  await repo.insertarToma(fecha, ahora);
}

export async function desmarcarToma(repo: Repositorio, fecha: string): Promise<void> {
  await repo.borrarToma(fecha);
}
