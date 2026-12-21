import { Suspense } from 'react';
import { BotonLogin } from './boton-login';

type Props = { searchParams: Promise<{ error?: string }> };

async function Acceso({ searchParams }: Props) {
  const { error } = await searchParams;
  return <BotonLogin sinAcceso={error === 'sin-acceso'} />;
}

export default function Login({ searchParams }: Props) {
  return (
    <main className="contenedor centrado">
      <h1>¿Tomaste la pasti?</h1>
      <Suspense>
        <Acceso searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
