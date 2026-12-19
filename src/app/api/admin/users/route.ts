import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { createToken, resetUrl } from '@/lib/tokens';
import { sendMail, resetEmail } from '@/lib/mailer';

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
      invitedAt: true,
      passwordHash: true,
      createdAt: true,
      _count: { select: { games: true } },
      scores: { select: { played: true, wins: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  // Normaliza: hash nunca sai daqui — só um booleano p/ a UI
  const normalized = users.map(({ passwordHash, scores, ...rest }) => ({
    ...rest,
    hasPassword: Boolean(passwordHash),
    score: Array.isArray(scores) ? scores[0] ?? null : scores,
  }));

  return NextResponse.json({ users: normalized });
}

const patchSchema = z.object({
  userId: z.string().min(1),
  name: z.string().min(2).max(60).optional(),
  email: z.string().email().optional(),
  banned: z.boolean().optional(),
  role: z.enum(['PLAYER', 'ADMIN']).optional(),
  action: z.enum(['update', 'resetPassword']).optional(),
});

/**
 * PATCH /api/admin/users — edição de dados (nome/e-mail), ban/promoção e
 * "resetar senha": dispara e-mail de redefinição para o DONO da conta.
 * O admin nunca vê nem define a senha.
 */
export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return NextResponse.json({ ok: false, error: 'Sem permissão.' }, { status: 403 });
  }

  let body: z.infer<typeof patchSchema>;
  try {
    body = patchSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: 'Dados inválidos.' }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id: body.userId } });
  if (!user) {
    return NextResponse.json({ ok: false, error: 'Usuário não encontrado.' }, { status: 404 });
  }
  if (user.id === session.user.id && body.banned === true) {
    return NextResponse.json(
      { ok: false, error: 'Você não pode banir a si mesmo.' },
      { status: 400 }
    );
  }

  // Reset de senha → e-mail só para o dono da conta
  if (body.action === 'resetPassword') {
    const token = createToken(user.email, 'reset', 60 * 60 * 1000); // 1 hora
    const url = resetUrl(token);
    const sent = await sendMail(resetEmail(user.email, url));
    return NextResponse.json({
      ok: true,
      sent,
      ...(sent ? {} : { link: url }),
    });
  }

  const data: {
    name?: string;
    email?: string;
    banned?: boolean;
    role?: 'PLAYER' | 'ADMIN';
  } = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.banned !== undefined) data.banned = body.banned;
  if (body.role !== undefined) data.role = body.role;
  if (body.email !== undefined) {
    const newEmail = body.email.toLowerCase();
    if (newEmail !== user.email) {
      const dup = await prisma.user.findUnique({ where: { email: newEmail } });
      if (dup) {
        return NextResponse.json(
          { ok: false, error: 'E-mail já usado por outro usuário.' },
          { status: 409 }
        );
      }
      data.email = newEmail;
    }
  }
  if (Object.keys(data).length === 0) {
    return NextResponse.json({ ok: false, error: 'Nada para alterar.' }, { status: 400 });
  }

  await prisma.user.update({ where: { id: user.id }, data });
  return NextResponse.json({ ok: true });
}
