import { NextResponse } from 'next/server';
import { emailPermitido } from './acceso';
import { crearClienteServidor } from './supabase/servidor';

export async function usuarioPermitido(): Promise<{ id: string } | null> {
  const supabase = await crearClienteServidor();
  // Verifica la firma del token acá mismo, sin viajar a Supabase.
  const { data } = await supabase.auth.getClaims();
  if (!data || !emailPermitido(data.claims.email, process.env.ALLOWED_EMAILS)) return null;
  return { id: data.claims.sub };
}

export function noAutorizado() {
  return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
}
