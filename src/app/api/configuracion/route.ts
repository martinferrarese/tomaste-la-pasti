import { NextResponse, type NextRequest } from 'next/server';
import { noAutorizado, usuarioPermitido } from '@/lib/auth';
import { validarHoras } from '@/lib/casos/configuracion';
import { crearRepositorioSupabase } from '@/lib/repositorio-supabase';

export async function GET() {
  if (!(await usuarioPermitido())) return noAutorizado();
  const { horaRecordatorio, horaAtrasado } = await crearRepositorioSupabase().obtenerConfiguracion();
  return NextResponse.json({ horaRecordatorio, horaAtrasado });
}

export async function PUT(request: NextRequest) {
  if (!(await usuarioPermitido())) return noAutorizado();
  const resultado = validarHoras(await request.json().catch(() => null));
  if (!resultado.ok) return NextResponse.json({ error: resultado.error }, { status: 400 });
  await crearRepositorioSupabase().actualizarHoras(resultado.horas);
  return NextResponse.json(resultado.horas);
}
