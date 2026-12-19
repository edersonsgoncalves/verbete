'use client';

import type { LetterState } from '@/lib/gameLogic';

const COLORS: Record<LetterState, string> = {
  correct: 'bg-tile-correct border-tile-correct',
  present: 'bg-tile-present border-tile-present',
  absent: 'bg-tile-absent border-tile-absent',
};

export type RowState = {
  word: string;
  states: LetterState[] | null; // null = linha ainda sem avaliação
};

interface BoardProps {
  rows: RowState[];
  currentGuess: string;
  maxTries: number;
  shakeRow: number | null;
  flipRow: number | null;
}

export function Board({ rows, currentGuess, shakeRow, flipRow }: BoardProps) {
  return (
    <div className="grid gap-1.5 select-none">
      {rows.map((row, r) => {
        const isCurrent = row.states === null && r === rows.findIndex((x) => x.states === null);
        const word = isCurrent ? currentGuess : row.word;
        return (
          <div
            key={r}
            className={`grid grid-cols-5 gap-1.5 ${shakeRow === r ? 'animate-shake' : ''}`}
          >
            {Array.from({ length: 5 }).map((_, c) => {
              const letter = word[c] ?? '';
              const state = row.states?.[c];
              const filled = letter !== '';
              const revealed = row.states !== null;
              return (
                <div
                  key={c}
                  className={[
                    'w-14 h-14 sm:w-16 sm:h-16 border-2 flex items-center justify-center',
                    'text-3xl sm:text-4xl font-bold uppercase',
                    revealed
                      ? COLORS[state!]
                      : filled
                        ? 'border-tile-empty dark:border-[#3a3a3c] bg-white dark:bg-[#121213]'
                        : 'border-tile-empty/60 dark:border-[#3a3a3c]/60',
                    revealed && flipRow === r ? 'animate-flip' : '',
                    !revealed && filled && isCurrent ? 'animate-pop' : '',
                    revealed && state === 'correct' ? '' : '',
                  ].join(' ')}
                  style={
                    revealed && flipRow === r
                      ? { animationDelay: `${c * 0.15}s` }
                      : undefined
                  }
                >
                  <span className={revealed ? 'text-white' : ''}>{letter}</span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
