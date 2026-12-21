export function emailPermitido(
  email: string | null | undefined,
  lista: string | undefined,
): boolean {
  if (!email || !lista) return false;
  const permitidos = lista
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return permitidos.includes(email.trim().toLowerCase());
}

export function autorizarCron(header: string | null, secreto: string | undefined): boolean {
  if (!secreto || !header) return false;
  return header === `Bearer ${secreto}`;
}
