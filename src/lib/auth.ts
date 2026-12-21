import { NextResponse } from 'next/server';
import { emailPermitido } from './acceso';
import { crearClienteServidor } from './supabase/servidor';

export async function usuarioPermitido(): Promise<{ id: string } | null> {
  const supabase = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !emailPermitido(user.email, process.env.ALLOWED_EMAILS)) return null;
  return { id: user.id };
}

export function noAutorizado() {
  return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
}
