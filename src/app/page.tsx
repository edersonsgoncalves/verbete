'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Board, type RowState } from '@/components/Board';
import { Keyboard } from '@/components/Keyboard';
import { StatsModal, loadLocalStats, recordLocalResult, type Stats } from '@/components/StatsModal';
import { evaluateGuess, keyboardStates, MAX_TRIES, type LetterState } from '@/lib/gameLogic';

type Mode = 'DAILY' | 'FREE';

type GameResp = {
  gameId: string;
  mode: Mode;
  guesses: string[];
  status: 'IN_PROGRESS' | 'WON' | 'LOST';
  triesUsed: number;
  word?: string;
};

const EMOJI: Record<LetterState, string> = {
  correct: '🟩',
  present: '🟨',
  absent: '⬜',
};

export default function Home() {
  const [mode, setMode] = useState<Mode>('DAILY');
  const [gameId, setGameId] = useState<string | null>(null);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [status, setStatus] = useState<GameResp['status']>('IN_PROGRESS');
  const [word, setWord] = useState<string | undefined>();
  const [current, setCurrent] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [shakeRow, setShakeRow] = useState<number | null>(null);
  const [flipRow, setFlipRow] = useState<number | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [stats, setStats] = useState<Stats>(loadLocalStats);
  const [loading, setLoading] = useState(true);
  const [freeStarted, setFreeStarted] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  // Carrega o jogo do dia
  useEffect(() => {
    fetch('/api/game/daily')
      .then((r) => r.json())
      .then((g: GameResp) => {
        setGameId(g.gameId);
        setGuesses(g.guesses);
        setStatus(g.status);
        setWord(g.word);
        if (g.status !== 'IN_PROGRESS') setShowStats(true);
      })
      .catch(() => showToast('Erro ao carregar o jogo.'))
      .finally(() => setLoading(false));
    // stats já inicializa de forma lazy no useState(loadLocalStats)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows: RowState[] = guesses.map((g) => ({ word: g, states: evaluateGuess(g, word ?? g) }));
  // linhas vazias restantes
  while (rows.length < MAX_TRIES) rows.push({ word: '', states: null });

  const kbdStates: Record<string, LetterState> = word
    ? keyboardStates(guesses, word)
    : {};

  const startFree = async () => {
    try {
      const r = await fetch('/api/game/free', { method: 'POST' });
      const g: GameResp = await r.json();
      setMode('FREE');
      setGameId(g.gameId);
      setGuesses([]);
      setStatus('IN_PROGRESS');
      setWord(undefined);
      setCurrent('');
      setFreeStarted(true);
    } catch {
      showToast('Erro ao iniciar modo livre.');
    }
  };

  const backToDaily = async () => {
    setMode('DAILY');
    setFreeStarted(false);
    setLoading(true);
    try {
      const r = await fetch('/api/game/daily');
      const g: GameResp = await r.json();
      setGameId(g.gameId);
      setGuesses(g.guesses);
      setStatus(g.status);
      setWord(g.word);
      setCurrent('');
    } finally {
      setLoading(false);
    }
  };

  const submit = useCallback(async () => {
    if (!gameId || busy.current) return;
    if (current.length < 5) {
      showToast('Faltam letras!');
      setShakeRow(guesses.length);
      setTimeout(() => setShakeRow(null), 500);
      return;
    }
    busy.current = true;
    try {
      const r = await fetch('/api/game/guess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameId, guess: current }),
      });
      const res = await r.json();
      if (!res.ok) {
        showToast(res.error ?? 'Erro.');
        setShakeRow(guesses.length);
        setTimeout(() => setShakeRow(null), 500);
        return;
      }

      const newGuesses = res.guesses as string[];
      setFlipRow(guesses.length);
      setTimeout(() => setFlipRow(null), 700);

      // revela letra por letra via flip — atualiza estado ao final da animação
      setTimeout(() => {
        setGuesses(newGuesses);
        setCurrent('');
      }, 250);

      if (res.status !== 'IN_PROGRESS') {
        setWord(res.word);
        setStatus(res.status);
        const tries = res.status === 'WON' ? newGuesses.length : null;
        const s = recordLocalResult(tries);
        setTimeout(() => {
          setStats(s);
          setShowStats(true);
        }, 1600);
      }
    } catch {
      showToast('Falha na conexão.');
    } finally {
      busy.current = false;
    }
  }, [gameId, current, guesses.length, showToast]);

  const onKey = useCallback(
    (key: string) => {
      if (status !== 'IN_PROGRESS' || loading) return;
      if (key === 'ENTER') return submit();
      if (key === '⌫') return setCurrent((c) => c.slice(0, -1));
      const k = key.length === 1 ? key.toLowerCase() : key;
      if (/^[a-zçãõáéíóúâêô]$/.test(k) && current.length < 5) {
        setCurrent((c) => c + k);
      }
    },
    [status, loading, submit, current.length]
  );

  // Teclado físico
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Enter') onKey('ENTER');
      else if (e.key === 'Backspace') onKey('⌫');
      else if (/^[a-zA-Zçãõáéíóúâêô]$/.test(e.key)) onKey(e.key);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onKey]);

  // Texto de compartilhamento
  const shareText = (() => {
    if (status === 'IN_PROGRESS') return undefined;
    const n = guesses.length;
    const head = mode === 'DAILY' ? 'Termo' : 'Termo (livre)';
    const grid = guesses
      .map((g) => {
        const st = evaluateGuess(g, word ?? g);
        return st.map((s) => EMOJI[s]).join('');
      })
      .join('\n');
    return `${head} ${n}/${MAX_TRIES}\n\n${grid}`;
  })();

  if (loading) {
    return (
      <main className="flex-1 flex items-center justify-center">
        <p className="opacity-60 animate-pulse">Carregando…</p>
      </main>
    );
  }

  return (
    <main className="flex-1 flex flex-col items-center py-4 px-2 max-w-lg mx-auto w-full">
      {/* Cabeçalho */}
      <header className="w-full flex items-center justify-between mb-3 border-b border-black/10 dark:border-white/10 pb-2">
        <nav className="flex gap-3 text-sm font-semibold">
          <Link href="/ranking" className="opacity-70 hover:opacity-100">Ranking</Link>
          <Link href="/auth" className="opacity-70 hover:opacity-100">Entrar</Link>
        </nav>
        <h1 className="text-3xl font-extrabold tracking-widest">TERMO</h1>
        <div className="flex gap-3 text-sm font-semibold">
          <button
            onClick={() => setShowStats(true)}
            className="opacity-70 hover:opacity-100"
          >
            Stats
          </button>
          <button onClick={mode === 'DAILY' ? startFree : backToDaily} className="opacity-70 hover:opacity-100">
            {mode === 'DAILY' ? 'Livre ▶' : '← Diário'}
          </button>
        </div>
      </header>

      {mode === 'DAILY' && (
        <p className="text-xs opacity-60 mb-2">
          Palavra do dia — {new Date().toLocaleDateString('pt-BR')}
        </p>
      )}
      {mode === 'FREE' && (
        <p className="text-xs opacity-60 mb-2">Modo livre — quantas quiser!</p>
      )}

      {toast && (
        <div className="animate-toast fixed top-20 left-1/2 z-40 bg-black text-white dark:bg-white dark:text-black text-sm font-semibold px-4 py-2 rounded shadow-lg">
          {toast}
        </div>
      )}

      <Board rows={rows} currentGuess={current} maxTries={MAX_TRIES} shakeRow={shakeRow} flipRow={flipRow} />

      {status !== 'IN_PROGRESS' && word && (
        <div className="mt-3 text-center">
          <p className="font-bold text-lg">
            {status === 'WON' ? '🎉 Você acertou!' : `😞 Era ${word.toUpperCase()}`}
          </p>
          {mode === 'DAILY' && (
            <p className="text-xs opacity-60">Volte amanhã para a próxima palavra.</p>
          )}
        </div>
      )}

      <Keyboard states={kbdStates} onKey={onKey} disabled={status !== 'IN_PROGRESS'} />

      {mode === 'FREE' && !freeStarted && (
        <button
          onClick={startFree}
          className="mt-4 bg-tile-correct text-white font-bold px-6 py-2.5 rounded hover:opacity-90"
        >
          Jogar palavra aleatória
        </button>
      )}

      {showStats && (
        <StatsModal
          stats={stats}
          shareText={shareText}
          onClose={() => setShowStats(false)}
        />
      )}
    </main>
  );
}
