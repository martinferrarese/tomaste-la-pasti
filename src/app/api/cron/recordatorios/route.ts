import { NextResponse, type NextRequest } from 'next/server';
import { autorizarCron } from '@/lib/acceso';
import { procesarRecordatorios } from '@/lib/casos/recordatorios';
import { enviarConWebPush } from '@/lib/push/web-push';
import { crearRepositorioSupabase } from '@/lib/repositorio-supabase';

export async function POST(request: NextRequest) {
  if (!autorizarCron(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const enviadas = await procesarRecordatorios(
    crearRepositorioSupabase(),
    enviarConWebPush,
    new Date(),
  );
  return NextResponse.json({ enviadas });
}
