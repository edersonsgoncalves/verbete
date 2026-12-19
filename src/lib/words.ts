import { prisma } from './db';

// Cache em memória do dicionário (a lista muda só via admin).
// Em produção multi-worker cada processo tem seu próprio cache — ok,
// pois a lista é pequena e atualizações são raras.

let cache: { answers: string[]; valid: Set<string>; loadedAt: number } | null = null;
const TTL_MS = 5 * 60 * 1000;

export async function getWordLists(): Promise<{ answers: string[]; valid: Set<string> }> {
  if (cache && Date.now() - cache.loadedAt < TTL_MS) {
    return { answers: cache.answers, valid: cache.valid };
  }
  const rows = await prisma.word.findMany({
    where: { active: true },
    select: { value: true, isAnswer: true },
  });
  const answers = rows.filter((r) => r.isAnswer).map((r) => r.value);
  if (answers.length === 0) {
    throw new Error('Nenhuma palavra-resposta ativa no banco. Rode o seed.');
  }
  cache = {
    answers,
    valid: new Set(rows.map((r) => r.value)),
    loadedAt: Date.now(),
  };
  return { answers, valid: cache.valid };
}

export function invalidateWordCache() {
  cache = null;
}
