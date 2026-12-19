import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getGuestId } from '@/lib/guest';
import { createFreeGame } from '@/lib/gameService';


/** POST /api/game/free — inicia uma partida livre (palavra aleatória). */
export async function POST() {
  const session = await auth();
  const ident = session?.user?.id
    ? { userId: session.user.id }
    : { guestId: await getGuestId() };

  const game = await createFreeGame(ident);
  return NextResponse.json({
    gameId: game.id,
    mode: game.mode,
    guesses: game.guesses,
    status: game.status,
    triesUsed: game.triesUsed,
  });
}
