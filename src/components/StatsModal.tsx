'use client';

import { useState } from 'react';

export type Stats = {
  played: number;
  wins: number;
  currentStreak: number;
  maxStreak: number;
  dist: number[]; // índice 0 = 1 tentativa
};

export const EMPTY_STATS: Stats = {
  played: 0,
  wins: 0,
  currentStreak: 0,
  maxStreak: 0,
  dist: [0, 0, 0, 0, 0, 0],
};

const STATS_KEY = 'verbete_stats';

export function loadLocalStats(): Stats {
  if (typeof window === 'undefined') return EMPTY_STATS;
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return EMPTY_STATS;
    const p = JSON.parse(raw);
    return { ...EMPTY_STATS, ...p };
  } catch {
    return EMPTY_STATS;
  }
}

export function saveLocalStats(s: Stats) {
  localStorage.setItem(STATS_KEY, JSON.stringify(s));
}

/** Registra o resultado local (jogador deslogado). */
export function recordLocalResult(tries: number | null) {
  const s = loadLocalStats();
  s.played += 1;
  if (tries !== null) {
    s.wins += 1;
    s.currentStreak += 1;
    s.maxStreak = Math.max(s.maxStreak, s.currentStreak);
    s.dist[tries - 1] += 1;
  } else {
    s.currentStreak = 0;
  }
  saveLocalStats(s);
  return s;
}

interface StatsModalProps {
  stats: Stats;
  onClose: () => void;
  shareText?: string; // presente quando a partida terminou
  dailyNumber?: number;
}

export function StatsModal({ stats, onClose, shareText }: StatsModalProps) {
  const [copied, setCopied] = useState(false);
  const pct = stats.played > 0 ? Math.round((stats.wins / stats.played) * 100) : 0;
  const maxDist = Math.max(...stats.dist, 1);

  const share = async () => {
    if (!shareText) return;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard indisponível */
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-white dark:bg-[#121213] rounded-xl p-6 w-full max-w-sm relative border border-black/10"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-3 right-4 text-2xl text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white"
          aria-label="Fechar"
        >
          ×
        </button>
        <h2 className="text-xl font-bold text-center mb-4">Estatísticas</h2>

        <div className="grid grid-cols-4 gap-2 text-center mb-6">
          <div>
            <div className="text-3xl font-bold">{stats.played}</div>
            <div className="text-xs opacity-70">Jogos</div>
          </div>
          <div>
            <div className="text-3xl font-bold">{pct}</div>
            <div className="text-xs opacity-70">% Vitórias</div>
          </div>
          <div>
            <div className="text-3xl font-bold">{stats.currentStreak}</div>
            <div className="text-xs opacity-70">Sequência</div>
          </div>
          <div>
            <div className="text-3xl font-bold">{stats.maxStreak}</div>
            <div className="text-xs opacity-70">Máxima</div>
          </div>
        </div>

        <h3 className="text-sm font-semibold text-center mb-2 opacity-80">Distribuição</h3>
        <div className="flex flex-col gap-1 mb-5">
          {stats.dist.map((v, i) => (
            <div key={i} className="flex items-center gap-2 text-sm">
              <span className="w-3 text-right font-semibold">{i + 1}</span>
              <div className="flex-1 h-5 bg-black/10 dark:bg-white/10 rounded-sm overflow-hidden">
                <div
                  className={`h-full flex items-center justify-end pr-1.5 font-bold text-white text-xs min-w-[1.5rem] ${
                    v === Math.max(...stats.dist) && v > 0 ? 'bg-tile-correct' : 'bg-tile-absent'
                  }`}
                  style={{ width: `${Math.max((v / maxDist) * 100, v > 0 ? 12 : 0)}%` }}
                >
                  {v > 0 ? v : ''}
                </div>
              </div>
            </div>
          ))}
        </div>

        {shareText && (
          <button
            onClick={share}
            className="w-full bg-tile-correct text-white font-bold py-2.5 rounded hover:opacity-90 transition"
          >
            {copied ? 'Copiado!' : 'Compartilhar resultado'}
          </button>
        )}
      </div>
    </div>
  );
}
