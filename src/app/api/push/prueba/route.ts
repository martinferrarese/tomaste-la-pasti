import { NextResponse } from 'next/server';
import { noAutorizado, usuarioPermitido } from '@/lib/auth';
import { enviarPrueba } from '@/lib/casos/push';
import { enviarConWebPush } from '@/lib/push/web-push';
import { crearRepositorioSupabase } from '@/lib/repositorio-supabase';

export async function POST() {
  const usuario = await usuarioPermitido();
  if (!usuario) return noAutorizado();
  const resultado = await enviarPrueba(crearRepositorioSupabase(), enviarConWebPush, usuario.id);
  if (!resultado) {
    return NextResponse.json(
      { error: 'No hay dispositivos con notificaciones activadas' },
      { status: 400 },
    );
  }
  return NextResponse.json(resultado);
}
