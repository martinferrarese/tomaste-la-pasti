import { NextResponse, type NextRequest } from 'next/server';
import { noAutorizado, usuarioPermitido } from '@/lib/auth';
import { desmarcarToma, fechaEditable, marcarToma, obtenerEstado } from '@/lib/casos/tomas';
import { crearRepositorioSupabase } from '@/lib/repositorio-supabase';

async function manejar(request: NextRequest, accion: typeof marcarToma) {
  if (!(await usuarioPermitido())) return noAutorizado();
  const body = await request.json().catch(() => null);
  const ahora = new Date();
  const fecha = fechaEditable(body?.fecha, ahora);
  if (!fecha) {
    return NextResponse.json({ error: 'Solo se puede anotar hoy o ayer' }, { status: 400 });
  }

  const repo = crearRepositorioSupabase();
  await accion(repo, fecha, ahora);
  return NextResponse.json(await obtenerEstado(repo, ahora));
}

export function POST(request: NextRequest) {
  return manejar(request, marcarToma);
}

export function DELETE(request: NextRequest) {
  return manejar(request, desmarcarToma);
}
