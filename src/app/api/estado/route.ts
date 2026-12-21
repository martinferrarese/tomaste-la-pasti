import { NextResponse } from 'next/server';
import { noAutorizado, usuarioPermitido } from '@/lib/auth';
import { obtenerEstado } from '@/lib/casos/tomas';
import { crearRepositorioSupabase } from '@/lib/repositorio-supabase';

export async function GET() {
  if (!(await usuarioPermitido())) return noAutorizado();
  return NextResponse.json(await obtenerEstado(crearRepositorioSupabase(), new Date()));
}
