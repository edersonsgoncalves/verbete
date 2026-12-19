import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

/** GET /api/leaderboard?sort=wins|rate|streak — top 100. */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const sort = searchParams.get('sort') ?? 'wins';

  // Trazer tudo e ordenar em memória: escala de VPS solo é pequena.
  // (Se um dia crescer, trocar por agregação SQL com paginação.)
  const scores = await prisma.score.findMany({
    where: { played: { gte: 1 } },
    include: { user: { select: { name: true, email: true } } },
    take: 1000,
  });

  const rows = scores.map((s) => ({
    name: s.user.name ?? s.user.email.split('@')[0],
    played: s.played,
    wins: s.wins,
    rate: s.played > 0 ? s.wins / s.played : 0,
    streak: s.maxStreak,
  }));

  rows.sort((a, b) => {
    if (sort === 'rate') return b.rate - a.rate || b.played - a.played;
    if (sort === 'streak') return b.streak - a.streak || b.wins - a.wins;
    return b.wins - a.wins || b.rate - a.rate;
  });

  return NextResponse.json({ rows: rows.slice(0, 100) });
}
