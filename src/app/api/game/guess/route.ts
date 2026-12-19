import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { getGuestId } from '@/lib/guest';
import { getGame, submitGuess } from '@/lib/gameService';


const bodySchema = z.object({
  gameId: z.string().min(1),
  guess: z.string().length(5),
});

// Rate limiting simples em memória: 30 tentativas/min por IP.
const bucket = new Map<string, { count: number; resetAt: number }>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const b = bucket.get(ip);
  if (!b || now > b.resetAt) {
    bucket.set(ip, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  b.count++;
  return b.count > 30;
}

/** POST /api/game/guess — submete uma tentativa. */
export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  if (rateLimited(ip)) {
    return NextResponse.json({ ok: false, error: 'Muitas tentativas. Aguarde um minuto.' }, { status: 429 });
  }

  let parsed;
  try {
    parsed = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: 'Requisição inválida.' }, { status: 400 });
  }

  const session = await auth();
  const ident = session?.user?.id
    ? { userId: session.user.id }
    : { guestId: await getGuestId() };

  const game = await getGame(parsed.gameId, ident);
  if (!game) {
    return NextResponse.json({ ok: false, error: 'Partida não encontrada.' }, { status: 404 });
  }

  const result = await submitGuess(game, parsed.guess);
  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }
  return NextResponse.json(result);
}
