import { prisma } from './db';
import { getWordLists } from './words';
import {
  evaluateGuess,
  dailyWordIndex,
  dateKeyFor,
  MAX_TRIES,
} from './gameLogic';
import type { Game, GameStatus, Mode } from '@prisma/client';

export const TIMEZONE = process.env.TZ || 'America/Sao_Paulo';
const WORD_SALT = process.env.WORD_SALT || 'verbete-salt-padrao';

export function todayKey(now = new Date()): string {
  return dateKeyFor(now, TIMEZONE);
}

export function dateKeyToDate(key: string): Date {
  // Meia-noite no fuso do usuário → usada apenas como marcador estável
  // (o índice do dia é derivado da string key, não deste Date).
  return new Date(`${key}T12:00:00.000Z`);
}

/** Palavra do dia: determinística por data + salt, sem armazenar nada. */
export async function getDailyWord(dateKey: string): Promise<string> {
  const { answers } = await getWordLists();
  const idx = dailyWordIndex(dateKey, WORD_SALT, answers.length);
  return answers[idx];
}

/** Garante que exista uma partida DAILY para (user|guest) hoje e retorna-a. */
export async function getOrCreateDaily(
  ident: { userId?: string; guestId?: string }
): Promise<Game> {
  const key = todayKey();
  const wordDate = dateKeyToDate(key);

  const where = ident.userId
    ? { userId_mode_wordDate: { userId: ident.userId, mode: 'DAILY' as Mode, wordDate } }
    : ident.guestId
      ? { guestId_mode_wordDate: { guestId: ident.guestId, mode: 'DAILY' as Mode, wordDate } }
      : null;
  if (!where) throw new Error('Sem identificação (user ou guest).');

  const existing = await prisma.game.findUnique({ where });
  if (existing) return existing;

  const word = await getDailyWord(key);
  return prisma.game.create({
    data: {
      ...ident,
      mode: 'DAILY',
      wordDate,
      word,
    },
  });
}

/** Cria uma partida FREE (palavra aleatória). */
export async function createFreeGame(
  ident: { userId?: string; guestId?: string }
): Promise<Game> {
  const { answers } = await getWordLists();
  const word = answers[Math.floor(Math.random() * answers.length)];
  return prisma.game.create({ data: { ...ident, mode: 'FREE', word } });
}

export async function getGame(id: string, ident: { userId?: string; guestId?: string }) {
  const game = await prisma.game.findUnique({ where: { id } });
  if (!game) return null;
  const owner = ident.userId ? game.userId === ident.userId : game.guestId === ident.guestId;
  return owner ? game : null;
}

export type GuessResult =
  | { ok: false; error: string }
  | {
      ok: true;
      states: ('correct' | 'present' | 'absent')[];
      guesses: string[];
      status: GameStatus;
      triesUsed: number;
      word?: string; // revelada só ao final
      won?: boolean;
    };

export async function submitGuess(game: Game, guessRaw: string): Promise<GuessResult> {
  if (game.status !== 'IN_PROGRESS') {
    return { ok: false, error: 'Partida já finalizada.' };
  }
  if (game.triesUsed >= MAX_TRIES) {
    return { ok: false, error: 'Sem tentativas restantes.' };
  }

  const guess = guessRaw.trim().toLowerCase();
  const { valid } = await getWordLists();
  if (!valid.has(guess)) {
    return { ok: false, error: 'Palavra não encontrada no dicionário.' };
  }

  const states = evaluateGuess(guess, game.word);
  const guesses = [...game.guesses, guess];
  const triesUsed = guesses.length;
  const won = guess === game.word;
  const status: GameStatus = won
    ? 'WON'
    : triesUsed >= MAX_TRIES
      ? 'LOST'
      : 'IN_PROGRESS';

  const updated = await prisma.game.update({
    where: { id: game.id },
    data: {
      guesses,
      triesUsed,
      status,
      ...(status !== 'IN_PROGRESS' ? { completedAt: new Date() } : {}),
    },
  });

  if (status === 'WON' && game.userId) {
    await updateScore(game.userId, triesUsed);
  } else if (status === 'LOST' && game.userId) {
    await updateScore(game.userId, null);
  }

  return {
    ok: true,
    states,
    guesses: updated.guesses,
    status: updated.status,
    triesUsed: updated.triesUsed,
    ...(status !== 'IN_PROGRESS' ? { word: game.word, won } : {}),
  };
}

/** Atualiza estatísticas agregadas do usuário ao fim de uma partida DAILY. */
async function updateScore(userId: string, tries: number | null) {
  const existing = await prisma.score.findUnique({ where: { userId } });
  const base = existing ?? {
    played: 0,
    wins: 0,
    currentStreak: 0,
    maxStreak: 0,
    dist1: 0, dist2: 0, dist3: 0, dist4: 0, dist5: 0, dist6: 0,
  };

  const won = tries !== null;
  const currentStreak = won ? base.currentStreak + 1 : 0;
  const data = {
    played: base.played + 1,
    wins: base.wins + (won ? 1 : 0),
    currentStreak,
    maxStreak: Math.max(base.maxStreak, currentStreak),
    dist1: base.dist1,
    dist2: base.dist2,
    dist3: base.dist3,
    dist4: base.dist4,
    dist5: base.dist5,
    dist6: base.dist6,
  };
  if (won) {
    const key = `dist${tries}` as 'dist1' | 'dist2' | 'dist3' | 'dist4' | 'dist5' | 'dist6';
    data[key] = base[key] + 1;
  }

  await prisma.score.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
}
