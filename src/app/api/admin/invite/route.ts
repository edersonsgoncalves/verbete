import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { createToken, inviteUrl } from '@/lib/tokens';
import { sendMail, inviteEmail, smtpConfigured } from '@/lib/mailer';

const inviteSchema = z.object({ email: z.string().email() });

/**
 * POST /api/admin/invite — cria conta pendente e envia convite por e-mail.
 * Sem SMTP configurado, devolve o link para o admin entregar manualmente.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return NextResponse.json({ ok: false, error: 'Sem permissão.' }, { status: 403 });
  }

  let email: string;
  try {
    email = inviteSchema.parse(await req.json()).email.toLowerCase();
  } catch {
    return NextResponse.json({ ok: false, error: 'E-mail inválido.' }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing && existing.passwordHash) {
    return NextResponse.json(
      { ok: false, error: 'Este e-mail já tem conta ativa.' },
      { status: 409 }
    );
  }

  // Conta pendente (sem senha) → reenvia convite; inexistente → cria
  if (!existing) {
    await prisma.user.create({ data: { email, invitedAt: new Date() } });
  } else if (!existing.invitedAt) {
    await prisma.user.update({ where: { id: existing.id }, data: { invitedAt: new Date() } });
  }

  const token = createToken(email, 'invite', 7 * 24 * 60 * 60 * 1000); // 7 dias
  const url = inviteUrl(token);
  const sent = await sendMail(inviteEmail(email, url));

  return NextResponse.json({
    ok: true,
    sent,
    email,
    // fallback p/ admin copiar quando não há SMTP
    ...(sent ? {} : { link: url }),
    ...(smtpConfigured() ? {} : { warning: 'SMTP não configurado — copie o link e envie manualmente.' }),
  });
}
