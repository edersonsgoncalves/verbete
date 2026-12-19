import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { verifyToken } from '@/lib/tokens';

const schema = z.object({
  token: z.string().min(1),
  password: z.string().min(6).max(100),
});

/** POST /api/auth/reset-password — troca a senha com token válido (1h). */
export async function POST(req: NextRequest) {
  let body: z.infer<typeof schema>;
  try {
    body = schema.parse(await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: 'Dados inválidos.' }, { status: 400 });
  }

  const payload = verifyToken(body.token, 'reset');
  if (!payload) {
    return NextResponse.json(
      { ok: false, error: 'Link inválido ou expirado (validade de 1 hora).' },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({ where: { email: payload.email } });
  if (!user) {
    return NextResponse.json({ ok: false, error: 'Usuário não encontrado.' }, { status: 404 });
  }
  // Uso único: só aceita token emitido após a última mudança de senha
  if (user.pwdChangedAt && payload.iat < user.pwdChangedAt.getTime()) {
    return NextResponse.json(
      { ok: false, error: 'Este link já foi usado. Solicite um novo.' },
      { status: 400 }
    );
  }

  const passwordHash = await bcrypt.hash(body.password, 12);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, pwdChangedAt: new Date() },
  });

  return NextResponse.json({ ok: true });
}
