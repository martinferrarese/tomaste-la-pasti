import { ayerEnZona, hoyEnZona } from '@/lib/dominio/fechas';
import type { Dia, Toma } from '@/lib/dominio/tipos';
import type { Repositorio } from '@/lib/repositorio';

export interface Estado {
  hoy: { fecha: string; toma: Toma | null };
  ayer: { fecha: string; toma: Toma | null; visible: boolean };
}

export function parsearDia(valor: unknown): Dia | null {
  return valor === 'hoy' || valor === 'ayer' ? valor : null;
}

function fechaDeDia(dia: Dia, ahora: Date): string {
  return dia === 'hoy' ? hoyEnZona(ahora) : ayerEnZona(ahora);
}

export async function obtenerEstado(repo: Repositorio, ahora: Date): Promise<Estado> {
  const hoy = hoyEnZona(ahora);
  const ayer = ayerEnZona(ahora);
  const [tomas, config] = await Promise.all([
    repo.tomasDe([hoy, ayer]),
    repo.obtenerConfiguracion(),
  ]);
  const buscar = (fecha: string) => tomas.find((t) => t.fecha === fecha) ?? null;
  return {
    hoy: { fecha: hoy, toma: buscar(hoy) },
    ayer: { fecha: ayer, toma: buscar(ayer), visible: ayer >= config.inicioUso },
  };
}

export async function marcarToma(repo: Repositorio, dia: Dia, ahora: Date): Promise<void> {
  await repo.insertarToma(fechaDeDia(dia, ahora), ahora);
}

export async function desmarcarToma(repo: Repositorio, dia: Dia, ahora: Date): Promise<void> {
  await repo.borrarToma(fechaDeDia(dia, ahora));
}
