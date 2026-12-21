import { NextResponse, type NextRequest } from 'next/server';
import { noAutorizado, usuarioPermitido } from '@/lib/auth';
import { parsearSuscripcion } from '@/lib/casos/push';
import { crearRepositorioSupabase } from '@/lib/repositorio-supabase';

export async function POST(request: NextRequest) {
  const usuario = await usuarioPermitido();
  if (!usuario) return noAutorizado();
  const suscripcion = parsearSuscripcion(await request.json().catch(() => null));
  if (!suscripcion) return NextResponse.json({ error: 'Suscripción inválida' }, { status: 400 });
  await crearRepositorioSupabase().guardarSuscripcion(usuario.id, suscripcion);
  return NextResponse.json({ ok: true });
}
