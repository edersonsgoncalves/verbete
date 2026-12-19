// Lógica pura do jogo — sem dependências de servidor/cliente.

export type LetterState = 'correct' | 'present' | 'absent';

export const MAX_TRIES = 6;
export const WORD_LENGTH = 5;

/**
 * Algoritmo clássico de feedback (verde/amarelo/cinza):
 * 1. Marca primeiro todas as letras corretas (posição certa).
 * 2. Depois, para as restantes, marca como "presente" (na palavra,
 *    posição errada) apenas se ainda houver ocorrências disponíveis
 *    daquela letra na palavra-alvo que não foram consumidas pelos verdes.
 */
export function evaluateGuess(guess: string, answer: string): LetterState[] {
  const result: LetterState[] = Array(WORD_LENGTH).fill('absent');
  const target = answer.split('');
  const used = Array(WORD_LENGTH).fill(false);

  // Passo 1: verdes
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (guess[i] === target[i]) {
      result[i] = 'correct';
      used[i] = true;
    }
  }

  // Passo 2: amarelos
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (result[i] === 'correct') continue;
    for (let j = 0; j < WORD_LENGTH; j++) {
      if (!used[j] && guess[i] === target[j]) {
        result[i] = 'present';
        used[j] = true;
        break;
      }
    }
  }

  return result;
}

/** Estado consolidado de cada letra do teclado a partir das linhas já avaliadas. */
export function keyboardStates(
  guesses: string[],
  evaluated: LetterState[][]
): Record<string, LetterState> {
  const priority: Record<LetterState, number> = { absent: 0, present: 1, correct: 2 };
  const map: Record<string, LetterState> = {};
  guesses.forEach((g, idx) => {
    const states = evaluated[idx];
    if (!states) return;
    for (let i = 0; i < g.length; i++) {
      const cur = map[g[i]];
      if (!cur || priority[states[i]] > priority[cur]) {
        map[g[i]] = states[i];
      }
    }
  });
  return map;
}

/**
 * Hash determinístico da data → índice da palavra do dia.
 * Todo mundo vê a mesma palavra; nada é armazenado em tabela.
 * Usa SALT via env para que a palavra não seja adivinhável por quem
 * só tem a lista de palavras.
 */
export function dailyWordIndex(dateKey: string, salt: string, poolSize: number): number {
  const input = `${salt}:${dateKey}`;
  // FNV-1a 32-bit
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % poolSize;
}

/** Chave de data no fuso configurado (padrão America/Sao_Paulo). */
export function dateKeyFor(d: Date, timeZone: string): string {
  // en-CA dá formato YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export function isValidGuess(word: string, dictionary: Set<string>): boolean {
  return word.length === WORD_LENGTH && dictionary.has(word.toLowerCase());
}
