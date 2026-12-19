import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { todayKey, dateKeyToDate } from '@/lib/gameService';

/** GET /api/admin/stats — visão geral para o painel do admin. */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return NextResponse.json({ ok: false, error: 'Sem permissão.' }, { status: 403 });
  }

  const todayStart = dateKeyToDate(todayKey());
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [totalUsers, pendingInvites, banned, gamesToday, gamesTotal, activeWeek, winsToday] =
    await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { passwordHash: null } }),
      prisma.user.count({ where: { banned: true } }),
      prisma.game.count({ where: { createdAt: { gte: todayStart } } }),
      prisma.game.count(),
      prisma.game.count({ where: { createdAt: { gte: weekAgo } } }),
      prisma.game.count({ where: { createdAt: { gte: todayStart }, status: 'WON' } }),
    ]);

  return NextResponse.json({
    totalUsers,
    pendingInvites,
    banned,
    gamesToday,
    gamesTotal,
    gamesWeek: activeWeek,
    winRateToday: gamesToday > 0 ? Math.round((winsToday / gamesToday) * 100) : 0,
  });
}
