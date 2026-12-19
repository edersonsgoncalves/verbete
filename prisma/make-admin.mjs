// Cria (ou promove) um administrador.
// Uso: node prisma/make-admin.mjs email@exemplo.com
import { PrismaClient } from '@prisma/client';

const email = process.argv[2];
if (!email) {
  console.error('Uso: node prisma/make-admin.mjs email@exemplo.com');
  process.exit(1);
}

const prisma = new PrismaClient();
const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });

if (!user) {
  console.error(`Usuário ${email} não existe. Registre-se primeiro na tela /auth.`);
  process.exit(1);
}

await prisma.user.update({ where: { id: user.id }, data: { role: 'ADMIN' } });
console.log(`✔ ${email} agora é ADMIN.`);
await prisma.$disconnect();
