import { normalizarHora } from './dominio/fechas';
import type { TipoNotificacion } from './dominio/tipos';
import type { Repositorio } from './repositorio';
import { crearClienteAdmin } from './supabase/admin';

function verificar(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export function crearRepositorioSupabase(): Repositorio {
  const db = crearClienteAdmin();

  return {
    async tomasDe(fechas) {
      const { data, error } = await db.from('tomas').select('fecha, marcada_at').in('fecha', fechas);
      verificar(error);
      return (data ?? []).map((r) => ({ fecha: r.fecha as string, marcadaAt: r.marcada_at as string }));
    },

    async tomasEntre(desde, hasta) {
      const { data, error } = await db
        .from('tomas')
        .select('fecha, marcada_at')
        .gte('fecha', desde)
        .lte('fecha', hasta);
      verificar(error);
      return (data ?? []).map((r) => ({ fecha: r.fecha as string, marcadaAt: r.marcada_at as string }));
    },

    async iniciosDeBlisters() {
      const { data, error } = await db.from('blisters').select('inicio');
      verificar(error);
      return (data ?? []).map((r) => r.inicio as string);
    },

    async crearBlister(inicio) {
      const { error } = await db
        .from('blisters')
        .upsert({ inicio }, { onConflict: 'inicio', ignoreDuplicates: true });
      verificar(error);
    },

    async insertarToma(fecha, ahora) {
      const { error } = await db
        .from('tomas')
        .upsert({ fecha, marcada_at: ahora.toISOString() }, { onConflict: 'fecha', ignoreDuplicates: true });
      verificar(error);
    },

    async borrarToma(fecha) {
      const { error } = await db.from('tomas').delete().eq('fecha', fecha);
      verificar(error);
    },

    async obtenerConfiguracion() {
      const { data, error } = await db
        .from('configuracion')
        .select('hora_recordatorio, hora_atrasado, inicio_uso')
        .eq('id', 1)
        .single();
      verificar(error);
      return {
        horaRecordatorio: normalizarHora(data!.hora_recordatorio as string),
        horaAtrasado: normalizarHora(data!.hora_atrasado as string),
        inicioUso: data!.inicio_uso as string,
      };
    },

    async actualizarHoras({ horaRecordatorio, horaAtrasado }) {
      const { error } = await db
        .from('configuracion')
        .update({ hora_recordatorio: horaRecordatorio, hora_atrasado: horaAtrasado })
        .eq('id', 1);
      verificar(error);
    },

    async guardarSuscripcion(userId, s) {
      const { error } = await db
        .from('push_suscripciones')
        .upsert(
          { user_id: userId, endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth },
          { onConflict: 'endpoint' },
        );
      verificar(error);
    },

    async suscripciones(userId) {
      let consulta = db.from('push_suscripciones').select('endpoint, p256dh, auth');
      if (userId) consulta = consulta.eq('user_id', userId);
      const { data, error } = await consulta;
      verificar(error);
      return (data ?? []).map((r) => ({
        endpoint: r.endpoint as string,
        p256dh: r.p256dh as string,
        auth: r.auth as string,
      }));
    },

    async borrarSuscripcion(endpoint) {
      const { error } = await db.from('push_suscripciones').delete().eq('endpoint', endpoint);
      verificar(error);
    },

    async notificacionesEnviadas(fechas) {
      const { data, error } = await db
        .from('notificaciones_enviadas')
        .select('tipo, fecha_objetivo')
        .in('fecha_objetivo', fechas);
      verificar(error);
      return (data ?? []).map((r) => ({
        tipo: r.tipo as TipoNotificacion,
        fechaObjetivo: r.fecha_objetivo as string,
      }));
    },

    async registrarEnviada(n, ahora) {
      const { error } = await db
        .from('notificaciones_enviadas')
        .upsert(
          { tipo: n.tipo, fecha_objetivo: n.fechaObjetivo, enviada_at: ahora.toISOString() },
          { onConflict: 'tipo,fecha_objetivo', ignoreDuplicates: true },
        );
      verificar(error);
    },
  };
}
