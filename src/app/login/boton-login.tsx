'use client';

import { useEffect } from 'react';
import { crearClienteNavegador } from '@/lib/supabase/navegador';

export function BotonLogin({ sinAcceso }: { sinAcceso: boolean }) {
  useEffect(() => {
    if (sinAcceso) void crearClienteNavegador().auth.signOut();
  }, [sinAcceso]);

  function entrar() {
    void crearClienteNavegador().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  }

  return (
    <>
      {sinAcceso && <p className="error">Esta cuenta no tiene acceso.</p>}
      <button className="boton-principal" onClick={entrar}>
        Entrar con Google
      </button>
    </>
  );
}
