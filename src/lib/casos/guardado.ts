import type { Toques } from './estado-optimista';
import type { Estado } from './tomas';

interface Opciones {
  enviar: (fecha: string, tomada: boolean) => Promise<Estado>;
  alCambiar: (toques: Toques) => void;
  alConfirmar: (estado: Estado) => void;
  alFallar: (error: unknown) => void;
}

/** Cola de toques: los envía de a uno y, por fecha, solo el último elegido. */
export function crearGuardado({ enviar, alCambiar, alConfirmar, alFallar }: Opciones) {
  const pendientes = new Map<string, boolean>();
  let enviando = false;
  let version = 0;

  const avisar = () => alCambiar(Object.fromEntries(pendientes));

  async function procesar() {
    if (enviando) return;
    enviando = true;
    for (let siguiente; (siguiente = pendientes.entries().next().value); ) {
      const [fecha, tomada] = siguiente;
      version++;
      try {
        const estado = await enviar(fecha, tomada);
        version++;
        if (pendientes.get(fecha) === tomada) pendientes.delete(fecha);
        alConfirmar(estado);
      } catch (error) {
        version++; // antes de avisar: alFallar puede recargar
        pendientes.delete(fecha);
        alFallar(error);
      }
      avisar();
    }
    enviando = false;
  }

  return {
    tocar(fecha: string, tomada: boolean) {
      pendientes.set(fecha, tomada);
      avisar();
      void procesar();
    },
    /** Cambia con cada envío: sirve para descartar lecturas que quedaron viejas. */
    version: () => version,
  };
}
