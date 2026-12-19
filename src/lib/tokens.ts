import { createHmac, timingSafeEqual } from 'node:crypto';

// Tokens assinados (HMAC-SHA256) para convite e redefinição de senha.
// Sem estado no banco: o token carrega e-mail + propósito + expiração.
// O segredo é o mesmo AUTH_SECRET do NextAuth.

const secret = process.env.AUTH_SECRET || 'dev-secret-inseguro';

export type TokenPurpose = 'invite' | 'reset';

interface Payload {
  email: string;
  purpose: TokenPurpose;
  iat: number; // emitido em (epoch ms) — para invalidar após mudança de senha
  exp: number; // epoch ms
}

function sign(body: string): string {
  return createHmac('sha256', secret).update(body).digest('base64url');
}

export function createToken(
  email: string,
  purpose: TokenPurpose,
  ttlMs: number
): string {
  const now = Date.now();
  const payload: Payload = {
    email: email.toLowerCase(),
    purpose,
    iat: now,
    exp: now + ttlMs,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body)}`;
}

/** Retorna o payload ou null se assinatura inválida, expirada ou propósito errado. */
export function verifyToken(token: string | undefined | null, purpose: TokenPurpose): Payload | null {
  if (!token || !token.includes('.')) return null;
  const idx = token.lastIndexOf('.');
  const body = token.slice(0, idx);
  const sig = token.slice(idx + 1);

  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString()) as Payload;
    if (payload.purpose !== purpose) return null;
    if (payload.exp < Date.now()) return null;
    if (typeof payload.email !== 'string') return null;
    return payload;
  } catch {
    return null;
  }
}

/** URLs de convite e redefinição. */
export function inviteUrl(token: string): string {
  return `${baseUrl()}/convite?token=${encodeURIComponent(token)}`;
}
export function resetUrl(token: string): string {
  return `${baseUrl()}/redefinir?token=${encodeURIComponent(token)}`;
}

function baseUrl(): string {
  return (
    process.env.AUTH_URL ||
    process.env.NEXTAUTH_URL ||
    'http://localhost:3000'
  ).replace(/\/$/, '');
}
