import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';

/** GET /api/admin/users — lista usuários com métricas. */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return NextResponse.json({ ok: false, error: 'Sem permissão.' }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      banned: true,
      createdAt: true,
      _count: { select: { games: true } },
      scores: { select: { played: true, wins: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  // Normaliza para o formato que a página usa (score singular)
  const normalized = users.map((u) => {
    const { scores, ...rest } = u;
    return { ...rest, score: Array.isArray(scores) ? scores[0] ?? null : scores };
  });

  return NextResponse.json({ users: normalized });
}

/** PATCH /api/admin/users — banir/desbanir, promover. */
export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return NextResponse.json({ ok: false, error: 'Sem permissão.' }, { status: 403 });
  }

  const body = await req.json();
  const { userId, banned, role } = body as { userId?: string; banned?: boolean; role?: string };
  if (!userId) {
    return NextResponse.json({ ok: false, error: 'userId ausente.' }, { status: 400 });
  }
  if (userId === session.user.id && banned === true) {
    return NextResponse.json({ ok: false, error: 'Você não pode banir a si mesmo.' }, { status: 400 });
  }

  const data: { banned?: boolean; role?: 'PLAYER' | 'ADMIN' } = {};
  if (typeof banned === 'boolean') data.banned = banned;
  if (role === 'PLAYER' || role === 'ADMIN') data.role = role;

  await prisma.user.update({ where: { id: userId }, data });
  return NextResponse.json({ ok: true });
}
