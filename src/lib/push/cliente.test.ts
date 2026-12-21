import { describe, expect, it } from 'vitest';
import { claveABytes } from './cliente';

describe('claveABytes', () => {
  it('decodifica base64 url-safe sin padding', () => {
    // "hola?" en base64 es "aG9sYT8=", url-safe sin padding: "aG9sYT8"
    expect(Array.from(claveABytes('aG9sYT8'))).toEqual([104, 111, 108, 97, 63]);
  });

  it('convierte - y _ a + y /', () => {
    // bytes [251, 255] en base64 es "+/8=", url-safe: "-_8"
    expect(Array.from(claveABytes('-_8'))).toEqual([251, 255]);
  });
});
