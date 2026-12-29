import { NextResponse, type NextRequest } from 'next/server';
import { noAutorizado, usuarioPermitido } from '@/lib/auth';
import { empezarBlister } from '@/lib/casos/blisters';
import { obtenerEstado } from '@/lib/casos/tomas';
import { crearRepositorioSupabase } from '@/lib/repositorio-supabase';

export async function POST(request: NextRequest) {
  if (!(await usuarioPermitido())) return noAutorizado();
  const body = await request.json().catch(() => null);
  const repo = crearRepositorioSupabase();
  const ahora = new Date();
  const error = await empezarBlister(repo, body?.inicio, ahora);
  if (error) return NextResponse.json({ error }, { status: 400 });
  return NextResponse.json(await obtenerEstado(repo, ahora));
}
