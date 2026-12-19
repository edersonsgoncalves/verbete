'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { signOut } from 'next-auth/react';

type Word = { value: string; isAnswer: boolean; active: boolean };
type UserRow = {
  id: string;
  name: string | null;
  email: string;
  role: string;
  banned: boolean;
  createdAt: string;
  _count: { games: number };
  score: { played: number; wins: number } | null;
};

export default function AdminPage() {
  const [tab, setTab] = useState<'words' | 'users'>('words');
  const [words, setWords] = useState<Word[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [newWords, setNewWords] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);

  const authHeaders = { 'Content-Type': 'application/json' };

  const load = async () => {
    const [w, u] = await Promise.all([
      fetch('/api/admin/words'),
      fetch('/api/admin/users'),
    ]);
    if (!w.ok || !u.ok) {
      setDenied(true);
      return;
    }
    setWords((await w.json()).words);
    setUsers((await u.json()).users);
  };

  useEffect(() => {
    // carregamento inicial: load só seta estado após await, nunca síncrono
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  const addWords = async () => {
    setMsg(null);
    const values = newWords.split(/[\s,;]+/).filter(Boolean);
    const r = await fetch('/api/admin/words', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ action: 'add', values }),
    });
    const res = await r.json();
    setMsg(res.ok ? `✔ ${res.count} palavras adicionadas.` : `✖ ${res.error}`);
    if (res.ok) setNewWords('');
    load();
  };

  const removeWord = async (value: string) => {
    await fetch('/api/admin/words', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ action: 'remove', values: [value] }),
    });
    load();
  };

  const toggleUser = async (u: UserRow, patch: { banned?: boolean; role?: string }) => {
    await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ userId: u.id, ...patch }),
    });
    load();
  };

  if (denied) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center gap-4">
        <p className="text-xl">🔒 Acesso restrito a administradores.</p>
        <Link href="/" className="underline opacity-70">Voltar ao jogo</Link>
      </main>
    );
  }

  return (
    <main className="flex-1 max-w-3xl mx-auto w-full px-4 py-6">
      <header className="flex items-center justify-between mb-5">
        <h1 className="text-2xl font-extrabold">⚙️ ADMIN</h1>
        <div className="flex gap-4 text-sm font-semibold">
          <Link href="/" className="opacity-70 hover:opacity-100">Jogo</Link>
          <button onClick={() => signOut({ callbackUrl: '/' })} className="opacity-70 hover:opacity-100">
            Sair
          </button>
        </div>
      </header>

      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setTab('words')}
          className={`px-4 py-2 rounded text-sm font-semibold ${tab === 'words' ? 'bg-tile-correct text-white' : 'border border-black/20 dark:border-white/20'}`}
        >
          Palavras ({words.length})
        </button>
        <button
          onClick={() => setTab('users')}
          className={`px-4 py-2 rounded text-sm font-semibold ${tab === 'users' ? 'bg-tile-correct text-white' : 'border border-black/20 dark:border-white/20'}`}
        >
          Usuários ({users.length})
        </button>
      </div>

      {msg && <p className="text-sm mb-3">{msg}</p>}

      {tab === 'words' && (
        <div>
          <div className="flex gap-2 mb-4">
            <textarea
              value={newWords}
              onChange={(e) => setNewWords(e.target.value)}
              placeholder="cole palavras separadas por espaço, vírgula ou quebra de linha"
              className="flex-1 border border-black/20 dark:border-white/20 rounded px-3 py-2 bg-transparent text-sm h-20 outline-none focus:border-tile-correct"
            />
            <button
              onClick={addWords}
              className="bg-tile-correct text-white font-bold px-4 rounded hover:opacity-90 self-start"
            >
              Adicionar
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {words.map((w) => (
              <span
                key={w.value}
                className={`group text-xs font-mono px-2 py-1 rounded border ${
                  w.active
                    ? 'border-black/20 dark:border-white/20'
                    : 'border-red-400/50 opacity-40 line-through'
                }`}
                title="Clique para desativar"
                onClick={() => w.active && removeWord(w.value)}
              >
                {w.value}
              </span>
            ))}
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="flex flex-col gap-2">
          {users.map((u) => (
            <div key={u.id} className="flex items-center gap-3 border border-black/10 dark:border-white/10 rounded px-3 py-2.5 text-sm">
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{u.name ?? '—'} {u.role === 'ADMIN' && '⭐'}</div>
                <div className="opacity-60 truncate">{u.email}</div>
              </div>
              <div className="text-xs opacity-70 text-right">
                {u._count.games} jogos<br />
                {u.score ? `${u.score.wins}/${u.score.played}V` : 'sem stats'}
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => toggleUser(u, { role: u.role === 'ADMIN' ? 'PLAYER' : 'ADMIN' })}
                  className="px-2 py-1 rounded border border-black/20 dark:border-white/20 text-xs"
                >
                  {u.role === 'ADMIN' ? 'Rebaixar' : 'Promover'}
                </button>
                <button
                  onClick={() => toggleUser(u, { banned: !u.banned })}
                  className={`px-2 py-1 rounded text-xs font-semibold ${
                    u.banned ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
                  }`}
                >
                  {u.banned ? 'Desbanir' : 'Banir'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
