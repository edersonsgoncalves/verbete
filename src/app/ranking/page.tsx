'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

type Row = {
  name: string;
  played: number;
  wins: number;
  rate: number;
  streak: number;
};

type Sort = 'wins' | 'rate' | 'streak';

const TABS: { key: Sort; label: string }[] = [
  { key: 'wins', label: 'Vitórias' },
  { key: 'rate', label: '% Acerto' },
  { key: 'streak', label: 'Sequência' },
];

export default function RankingPage() {
  const [sort, setSort] = useState<Sort>('wins');
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/leaderboard?sort=${sort}`)
      .then((r) => r.json())
      .then((d) => { if (!cancelled) setRows(d.rows); })
      .catch(() => { if (!cancelled) setRows([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [sort]);

  return (
    <main className="flex-1 max-w-lg mx-auto w-full px-4 py-6">
      <header className="flex items-center justify-between mb-5">
        <h1 className="text-3xl font-extrabold tracking-widest">VERBETE</h1>
        <Link href="/" className="text-sm font-semibold opacity-70 hover:opacity-100">← Jogo</Link>
      </header>

      <h2 className="text-xl font-bold mb-3">🏆 Ranking</h2>

      <div className="flex gap-2 mb-4">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setSort(t.key)}
            className={`px-3 py-1.5 rounded text-sm font-semibold border ${
              sort === t.key
                ? 'bg-tile-correct text-white border-tile-correct'
                : 'border-black/20 dark:border-white/20 opacity-70'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="opacity-60 animate-pulse">Carregando…</p>
      ) : rows.length === 0 ? (
        <p className="opacity-60">Nenhuma estatística ainda. Seja o primeiro a jogar com conta!</p>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {rows.map((r, i) => (
            <li
              key={`${r.name}-${i}`}
              className="flex items-center gap-3 border border-black/10 dark:border-white/10 rounded px-3 py-2.5"
            >
              <span className="w-7 text-center font-bold opacity-50">{i + 1}</span>
              <span className="flex-1 font-semibold truncate">{r.name}</span>
              <span className="text-sm opacity-70">{r.wins}V</span>
              <span className="text-sm opacity-70 w-12 text-right">
                {Math.round(r.rate * 100)}%
              </span>
              <span className="text-sm opacity-70 w-10 text-right">🔥{r.streak}</span>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
