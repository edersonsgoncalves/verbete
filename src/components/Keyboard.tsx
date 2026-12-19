'use client';

import type { LetterState } from '@/lib/gameLogic';

const ROW1 = 'QWERTYUIOP'.split('');
const ROW2 = 'ASDFGHJKLÇ'.split('');
const ROW3 = ['ENTER', ...'ZXCVBNM'.split(''), '⌫'];

const KEY_COLORS: Record<LetterState, string> = {
  correct: 'bg-tile-correct border-tile-correct text-white',
  present: 'bg-tile-present border-tile-present text-white',
  absent: 'bg-tile-absent border-tile-absent text-white',
};

interface KeyboardProps {
  states: Record<string, LetterState>;
  onKey: (key: string) => void;
  disabled?: boolean;
}

export function Keyboard({ states, onKey, disabled }: KeyboardProps) {
  const renderKey = (k: string) => {
    const isWide = k === 'ENTER' || k === '⌫';
    const state = states[k];
    const stateLower = state ?? states[k.toLowerCase()];
    return (
      <button
        key={k}
        type="button"
        disabled={disabled}
        onClick={() => onKey(k)}
        className={[
          'h-14 rounded font-semibold text-sm sm:text-base border-b-4 active:border-b-0 transition',
          'active:translate-y-0.5 disabled:opacity-50',
          isWide ? 'px-3 text-xs sm:text-sm' : 'w-9 sm:w-11',
          stateLower ? KEY_COLORS[stateLower] : 'bg-key dark:bg-key-dark text-black dark:text-white border-black/10',
        ].join(' ')}
      >
        {k}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-1.5 w-full max-w-lg mx-auto mt-4">
      <div className="flex justify-center gap-1.5">{ROW1.map(renderKey)}</div>
      <div className="flex justify-center gap-1.5 px-2">{ROW2.map(renderKey)}</div>
      <div className="flex justify-center gap-1.5">{ROW3.map(renderKey)}</div>
    </div>
  );
}
