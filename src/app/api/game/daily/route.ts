import { NextRequest, NextResponse } from 'next/server';
import { getGuestId, guestCookieOptions } from '@/lib/guest';
import { getOrCreateDaily } from '@/lib/gameService';
import { evaluateGuess } from '@/lib/gameLogic';
import { auth } from '@/lib/auth';

/** GET /api/game/daily — estado do jogo do dia (cria se não existir). */
export async function GET(req: NextRequest) {
  const session = await auth();
  const ident = session?.user?.id
    ? { userId: session.user.id }
    : { guestId: await getGuestId() };

  const game = await getOrCreateDaily(ident);

  const res = NextResponse.json({
    gameId: game.id,
    mode: game.mode,
    guesses: game.guesses,
    // Feedback de cada linha calculado no servidor — a palavra em si
    // NUNCA sai daqui antes de a partida terminar.
    states: game.guesses.map((g) => evaluateGuess(g, game.word)),
    status: game.status,
    triesUsed: game.triesUsed,
    ...(game.status !== 'IN_PROGRESS' ? { word: game.word } : {}),
  });

  // Se era a primeira visita, grava o cookie de guest
  if (!session?.user?.id && !req.cookies.get('verbete_guest')?.value) {
    res.cookies.set(guestCookieOptions().name, ident.guestId!, guestCookieOptions());
  }
  return res;
}
