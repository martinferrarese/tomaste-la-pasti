import { NextResponse, type NextRequest } from 'next/server';
import { noAutorizado, usuarioPermitido } from '@/lib/auth';
import { desmarcarToma, marcarToma, obtenerEstado, parsearDia } from '@/lib/casos/tomas';
import { crearRepositorioSupabase } from '@/lib/repositorio-supabase';

async function manejar(request: NextRequest, accion: typeof marcarToma) {
  if (!(await usuarioPermitido())) return noAutorizado();
  const body = await request.json().catch(() => null);
  const dia = parsearDia(body?.dia);
  if (!dia) return NextResponse.json({ error: 'dia debe ser "hoy" o "ayer"' }, { status: 400 });

  const repo = crearRepositorioSupabase();
  const ahora = new Date();
  await accion(repo, dia, ahora);
  return NextResponse.json(await obtenerEstado(repo, ahora));
}

export function POST(request: NextRequest) {
  return manejar(request, marcarToma);
}

export function DELETE(request: NextRequest) {
  return manejar(request, desmarcarToma);
}
