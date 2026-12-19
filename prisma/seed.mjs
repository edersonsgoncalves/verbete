// Importa as palavras de ../piscina.py para a tabela Word.
// Uso: node prisma/seed.mjs
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const prisma = new PrismaClient();

// Extrai as strings do dicionário Python (lista de strings simples)
const src = readFileSync(join(__dirname, '..', '..', 'piscina.py'), 'utf-8');
const words = [...src.matchAll(/'([a-z]+)'/g)]
  .map((m) => m[1])
  .filter((w) => w.length === 5);

if (words.length < 50) {
  console.error(`Apenas ${words.length} palavras encontradas — abortando.`);
  process.exit(1);
}

const unique = [...new Set(words)];

for (const w of unique) {
  await prisma.word.upsert({
    where: { value: w },
    update: {},
    create: { value: w, isAnswer: true, active: true },
  });
}

const total = await prisma.word.count();
console.log(`Seed concluído: ${unique.length} palavras importadas (${total} no banco).`);
await prisma.$disconnect();
