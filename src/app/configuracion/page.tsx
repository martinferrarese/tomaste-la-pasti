'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { activarNotificaciones, notificacionesActivas, soportaPush } from '@/lib/push/cliente';

export default function Configuracion() {
  const [horaRecordatorio, setHoraRecordatorio] = useState('');
  const [horaAtrasado, setHoraAtrasado] = useState('');
  const [soporta, setSoporta] = useState<boolean | null>(null);
  const [activas, setActivas] = useState<boolean | null>(null);
  const [mensaje, setMensaje] = useState<{ texto: string; error: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const router = useRouter();

  useEffect(() => {
    void (async () => {
      // Se calcula acá y no en el render para no romper la hidratación (en el servidor no hay window).
      setSoporta(soportaPush());
      const respuesta = await fetch('/api/configuracion');
      if (respuesta.status === 401) {
        router.replace('/login');
        return;
      }
      if (respuesta.ok) {
        const datos = await respuesta.json();
        setHoraRecordatorio(datos.horaRecordatorio);
        setHoraAtrasado(datos.horaAtrasado);
      }
      setActivas(await notificacionesActivas());
    })();
  }, [router]);

  async function ejecutar(accion: () => Promise<string>) {
    setOcupado(true);
    setMensaje(null);
    try {
      setMensaje({ texto: await accion(), error: false });
    } catch (e) {
      setMensaje({ texto: e instanceof Error ? e.message : 'Algo salió mal.', error: true });
    } finally {
      setOcupado(false);
    }
  }

  const guardarHoras = () =>
    ejecutar(async () => {
      const respuesta = await fetch('/api/configuracion', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ horaRecordatorio, horaAtrasado }),
      });
      if (!respuesta.ok) throw new Error((await respuesta.json()).error ?? 'No se pudo guardar.');
      return 'Horarios guardados.';
    });

  const activar = () =>
    ejecutar(async () => {
      await activarNotificaciones();
      setActivas(true);
      return 'Notificaciones activadas en este dispositivo.';
    });

  const probar = () =>
    ejecutar(async () => {
      const respuesta = await fetch('/api/push/prueba', { method: 'POST' });
      if (!respuesta.ok) throw new Error((await respuesta.json()).error ?? 'No se pudo enviar.');
      return 'Notificación de prueba enviada.';
    });

  return (
    <main className="contenedor">
      <header className="encabezado">
        <h1>Configuración</h1>
        <Link href="/" aria-label="Volver">
          ←
        </Link>
      </header>

      <section className="tarjeta" style={{ marginTop: 24 }}>
        <label className="campo">
          Recordatorio
          <input type="time" value={horaRecordatorio} onChange={(e) => setHoraRecordatorio(e.target.value)} />
        </label>
        <label className="campo">
          Aviso de atrasado
          <input type="time" value={horaAtrasado} onChange={(e) => setHoraAtrasado(e.target.value)} />
        </label>
        <button className="boton-secundario" disabled={ocupado || !horaRecordatorio} onClick={guardarHoras}>
          Guardar horarios
        </button>
      </section>

      <section className="tarjeta">
        {soporta === false ? (
          <p className="detalle">
            Este navegador no soporta notificaciones. En iPhone, primero agregá la app a la pantalla de inicio.
          </p>
        ) : (
          <>
            <p className="detalle">
              {activas === null
                ? 'Revisando notificaciones…'
                : activas
                  ? 'Notificaciones activas en este dispositivo ✅'
                  : 'Notificaciones no activadas en este dispositivo'}
            </p>
            {activas === false && (
              <button className="boton-principal" disabled={ocupado} onClick={activar}>
                Activar notificaciones en este dispositivo
              </button>
            )}
            {activas && (
              <button className="boton-secundario" disabled={ocupado} onClick={probar}>
                Enviar notificación de prueba
              </button>
            )}
          </>
        )}
      </section>

      {mensaje && <p className={mensaje.error ? 'error' : 'ok'}>{mensaje.texto}</p>}
    </main>
  );
}
