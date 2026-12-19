import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { invalidateWordCache } from '@/lib/words';

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') return null;
  return session;
}

/** GET /api/admin/words — lista palavras. */
export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ ok: false, error: 'Sem permissão.' }, { status: 403 });
  }
  const words = await prisma.word.findMany({ orderBy: { value: 'asc' } });
  return NextResponse.json({ words });
}

/** POST /api/admin/words — adiciona/remove palavras em lote. */
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ ok: false, error: 'Sem permissão.' }, { status: 403 });
  }
  const body = await req.json();
  const action: string = body.action;
  const values: unknown = body.values;

  if (!Array.isArray(values) || values.some((v) => typeof v !== 'string')) {
    return NextResponse.json({ ok: false, error: 'Formato inválido.' }, { status: 400 });
  }
  const clean = (values as string[])
    .map((v) => v.trim().toLowerCase())
    .filter((v) => /^[a-zçãõáéíóúâêô]{5}$/.test(v));

  if (clean.length === 0) {
    return NextResponse.json({ ok: false, error: 'Nenhuma palavra válida (precisa ter 5 letras).' }, { status: 400 });
  }

  if (action === 'add') {
    await prisma.word.createMany({
      data: clean.map((value) => ({ value, isAnswer: true, active: true })),
      skipDuplicates: true,
    });
  } else if (action === 'remove') {
    await prisma.word.updateMany({
      where: { value: { in: clean } },
      data: { active: false },
    });
  } else {
    return NextResponse.json({ ok: false, error: 'Ação desconhecida.' }, { status: 400 });
  }

  invalidateWordCache();
  return NextResponse.json({ ok: true, count: clean.length });
}
