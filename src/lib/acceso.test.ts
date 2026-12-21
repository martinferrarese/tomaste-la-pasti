import { describe, expect, it } from 'vitest';
import { autorizarCron, emailPermitido } from './acceso';

describe('emailPermitido', () => {
  const lista = 'Uno@Gmail.com, dos@gmail.com';

  it('acepta emails de la lista sin importar mayúsculas ni espacios', () => {
    expect(emailPermitido('uno@gmail.com', lista)).toBe(true);
    expect(emailPermitido('DOS@gmail.com', lista)).toBe(true);
  });

  it('rechaza emails fuera de la lista', () => {
    expect(emailPermitido('tres@gmail.com', lista)).toBe(false);
  });

  it('rechaza si falta el email o la lista', () => {
    expect(emailPermitido(undefined, lista)).toBe(false);
    expect(emailPermitido('uno@gmail.com', undefined)).toBe(false);
    expect(emailPermitido('uno@gmail.com', '')).toBe(false);
  });
});

describe('autorizarCron', () => {
  it('acepta el header Bearer con el secreto correcto', () => {
    expect(autorizarCron('Bearer s3cr3to', 's3cr3to')).toBe(true);
  });

  it('rechaza header ausente, incorrecto o secreto sin configurar', () => {
    expect(autorizarCron(null, 's3cr3to')).toBe(false);
    expect(autorizarCron('Bearer otro', 's3cr3to')).toBe(false);
    expect(autorizarCron('s3cr3to', 's3cr3to')).toBe(false);
    expect(autorizarCron('Bearer ', undefined)).toBe(false);
    expect(autorizarCron('Bearer ', '')).toBe(false);
  });
});
