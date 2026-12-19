import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { verifyToken } from '@/lib/tokens';

const schema = z.object({
  token: z.string().min(1),
  name: z.string().min(2).max(60),
  password: z.string().min(6).max(100),
});

/** POST /api/auth/accept-invite — define nome/senha e ativa a conta. */
export async function POST(req: NextRequest) {
  let body: z.infer<typeof schema>;
  try {
    body = schema.parse(await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: 'Dados inválidos.' }, { status: 400 });
  }

  const payload = verifyToken(body.token, 'invite');
  if (!payload) {
    return NextResponse.json(
      { ok: false, error: 'Convite inválido ou expirado. Peça um novo ao administrador.' },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({ where: { email: payload.email } });
  if (!user) {
    return NextResponse.json({ ok: false, error: 'Convite não encontrado.' }, { status: 404 });
  }
  if (user.passwordHash) {
    return NextResponse.json(
      { ok: false, error: 'Esta conta já foi ativada. Faça login.' },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(body.password, 12);
  await prisma.user.update({
    where: { id: user.id },
    data: { name: body.name, passwordHash, invitedAt: null },
  });

  return NextResponse.json({ ok: true });
}
