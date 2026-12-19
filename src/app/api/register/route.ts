import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';


const schema = z.object({
  name: z.string().min(2).max(60),
  email: z.string().email(),
  password: z.string().min(6).max(100),
});

/** POST /api/register — cria conta e-mail/senha. */
export async function POST(req: NextRequest) {
  let parsed;
  try {
    parsed = schema.parse(await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: 'Dados inválidos.' }, { status: 400 });
  }

  const email = parsed.email.toLowerCase();
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) {
    return NextResponse.json({ ok: false, error: 'E-mail já cadastrado.' }, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(parsed.password, 12);
  await prisma.user.create({
    data: { name: parsed.name, email, passwordHash },
  });

  return NextResponse.json({ ok: true });
}
