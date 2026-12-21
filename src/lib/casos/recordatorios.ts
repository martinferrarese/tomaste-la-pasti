import { ayerEnZona, hoyEnZona } from '@/lib/dominio/fechas';
import { evaluarNotificaciones } from '@/lib/dominio/notificaciones';
import type { Notificacion } from '@/lib/dominio/tipos';
import { enviarATodas, type EnviarPush } from '@/lib/push/enviar';
import { MENSAJES } from '@/lib/push/mensajes';
import type { Repositorio } from '@/lib/repositorio';

export async function procesarRecordatorios(
  repo: Repositorio,
  enviar: EnviarPush,
  ahora: Date,
): Promise<Notificacion[]> {
  const hoy = hoyEnZona(ahora);
  const ayer = ayerEnZona(ahora);
  const [config, tomas, enviadas] = await Promise.all([
    repo.obtenerConfiguracion(),
    repo.tomasDe([hoy, ayer]),
    repo.notificacionesEnviadas([hoy, ayer]),
  ]);

  const pendientes = evaluarNotificaciones({
    ahora,
    config,
    hayTomaHoy: tomas.some((t) => t.fecha === hoy),
    hayTomaAyer: tomas.some((t) => t.fecha === ayer),
    enviadas,
  });
  if (pendientes.length === 0) return [];

  const suscripciones = await repo.suscripciones();
  if (suscripciones.length === 0) return [];

  const enviadasAhora: Notificacion[] = [];
  for (const notificacion of pendientes) {
    const { exitosos } = await enviarATodas(
      suscripciones,
      MENSAJES[notificacion.tipo],
      enviar,
      (endpoint) => repo.borrarSuscripcion(endpoint),
    );
    if (exitosos > 0) {
      await repo.registrarEnviada(notificacion, ahora);
      enviadasAhora.push(notificacion);
    }
  }
  return enviadasAhora;
}
