import { validarInicio } from '@/lib/dominio/blister';
import { hoyEnZona } from '@/lib/dominio/fechas';
import type { Repositorio } from '@/lib/repositorio';

/** Devuelve el mensaje de error, o null si quedó creado. */
export async function empezarBlister(
  repo: Repositorio,
  inicio: unknown,
  ahora: Date,
): Promise<string | null> {
  const error = validarInicio(inicio, await repo.iniciosDeBlisters(), hoyEnZona(ahora));
  if (error) return error;
  await repo.crearBlister(inicio as string);
  return null;
}
