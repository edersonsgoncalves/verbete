import { cookies } from 'next/headers';
import { randomUUID } from 'node:crypto';

const GUEST_COOKIE = 'verbete_guest';

/**
 * Identificação do jogador anônimo. Cookie de 1 ano, sem dados pessoais.
 * Usado para garantir 1 palavra/dia por visitante mesmo sem login.
 */
export async function getGuestId(): Promise<string> {
  const jar = await cookies();
  const existing = jar.get(GUEST_COOKIE)?.value;
  if (existing && /^[0-9a-f-]{36}$/.test(existing)) return existing;
  return randomUUID(); // não persistível aqui; o caller seta o cookie na resposta
}

export function guestCookieOptions() {
  return {
    name: GUEST_COOKIE,
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  };
}
