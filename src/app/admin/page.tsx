'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { signOut } from 'next-auth/react';

type Word = { value: string; isAnswer: boolean; active: boolean };
type UserRow = {
  id: string;
  name: string | null;
  email: string;
  role: string;
  banned: boolean;
  invitedAt: string | null;
  hasPassword: boolean;
  createdAt: string;
  _count: { games: number };
  score: { played: number; wins: number } | null;
};
type Stats = {
  totalUsers: number;
  pendingInvites: number;
  banned: number;
  gamesToday: number;
  gamesTotal: number;
  gamesWeek: number;
  winRateToday: number;
};

type Tab = 'painel' | 'usuarios' | 'palavras';

const H = { 'Content-Type': 'application/json' };

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>('painel');
  const [words, setWords] = useState<Word[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [newWords, setNewWords] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);

  const load = async () => {
    const [w, u, s] = await Promise.all([
      fetch('/api/admin/words'),
      fetch('/api/admin/users'),
      fetch('/api/admin/stats'),
    ]);
    if (!w.ok || !u.ok || !s.ok) {
      setDenied(true);
      return;
    }
    setWords((await w.json()).words);
    setUsers((await u.json()).users);
    setStats(await s.json());
  };

  useEffect(() => {
    // carregamento inicial: load só seta estado após await, nunca síncrono
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  const ok = (m: string) => setMsg(`✔ ${m}`);
  const fail = (m: string) => setMsg(`✖ ${m}`);

  // ---- palavras ----
  const addWords = async () => {
    setMsg(null);
    const values = newWords.split(/[\s,;]+/).filter(Boolean);
    const r = await fetch('/api/admin/words', {
      method: 'POST',
      headers: H,
      body: JSON.stringify({ action: 'add', values }),
    });
    const res = await r.json();
    if (res.ok) {
      ok(`${res.count} palavras adicionadas.`);
      setNewWords('');
    } else fail(res.error);
    load();
  };

  const removeWord = async (value: string) => {
    await fetch('/api/admin/words', {
      method: 'POST',
      headers: H,
      body: JSON.stringify({ action: 'remove', values: [value] }),
    });
    load();
  };

  // ---- convite ----
  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setInviteLink(null);
    const r = await fetch('/api/admin/invite', {
      method: 'POST',
      headers: H,
      body: JSON.stringify({ email: inviteEmail }),
    });
    const res = await r.json();
    if (!res.ok) return fail(res.error);
    if (res.sent) ok(`Convite enviado para ${res.email}.`);
    else {
      setInviteLink(res.link);
      setMsg(`⚠ ${res.warning ?? 'Sem SMTP — copie o link abaixo e envie ao usuário.'}`);
    }
    setInviteEmail('');
    load();
  };

  const copyInvite = async () => {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      ok('Link copiado!');
    } catch {
      /* sem clipboard */
    }
  };

  // ---- usuários ----
  const startEdit = (u: UserRow) => {
    setEditing(u);
    setEditName(u.name ?? '');
    setEditEmail(u.email);
    setMsg(null);
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setMsg(null);
    const r = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: H,
      body: JSON.stringify({ userId: editing.id, name: editName, email: editEmail, action: 'update' }),
    });
    const res = await r.json();
    if (res.ok) {
      ok('Dados atualizados.');
      setEditing(null);
    } else fail(res.error);
    load();
  };

  const resetPassword = async (u: UserRow) => {
    setMsg(null);
    setInviteLink(null);
    const r = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: H,
      body: JSON.stringify({ userId: u.id, action: 'resetPassword' }),
    });
    const res = await r.json();
    if (!res.ok) return fail(res.error);
    if (res.sent) ok(`Link de redefinição enviado para ${u.email}.`);
    else {
      setInviteLink(res.link);
      setMsg(`⚠ Sem SMTP — copie o link abaixo e envie para ${u.email} (expira em 1h).`);
    }
  };

  const toggleUser = async (u: UserRow, patch: { banned?: boolean; role?: string }) => {
    setMsg(null);
    const r = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: H,
      body: JSON.stringify({ userId: u.id, ...patch }),
    });
    const res = await r.json();
    if (!res.ok) return fail(res.error);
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

  const tabs: { key: Tab; label: string }[] = [
    { key: 'painel', label: 'Painel' },
    { key: 'usuarios', label: `Usuários${stats ? ` (${stats.totalUsers})` : ''}` },
    { key: 'palavras', label: `Palavras (${words.length})` },
  ];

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
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded text-sm font-semibold ${
              tab === t.key
                ? 'bg-tile-correct text-white'
                : 'border border-black/20 dark:border-white/20'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {msg && <p className="text-sm mb-3">{msg}</p>}
      {inviteLink && (
        <div className="mb-3 flex items-center gap-2 border border-amber-500/50 rounded p-2 text-sm">
          <input
            readOnly
            value={inviteLink}
            className="flex-1 bg-transparent outline-none font-mono text-xs"
            onFocus={(e) => e.currentTarget.select()}
          />
          <button onClick={copyInvite} className="bg-amber-500 text-black font-bold px-3 py-1 rounded text-xs">
            Copiar
          </button>
        </div>
      )}

      {/* ---------- PAINEL ---------- */}
      {tab === 'painel' && stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Jogos hoje', value: stats.gamesToday },
            { label: 'Vitórias hoje', value: `${stats.winRateToday}%` },
            { label: 'Jogos (7 dias)', value: stats.gamesWeek },
            { label: 'Jogos total', value: stats.gamesTotal },
            { label: 'Usuários', value: stats.totalUsers },
            { label: 'Convites pendentes', value: stats.pendingInvites },
            { label: 'Banidos', value: stats.banned },
            { label: 'Palavras ativas', value: words.filter((w) => w.active).length },
          ].map((c) => (
            <div key={c.label} className="border border-black/10 dark:border-white/10 rounded p-4 text-center">
              <div className="text-3xl font-bold">{c.value}</div>
              <div className="text-xs opacity-60 mt-1">{c.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* ---------- USUÁRIOS ---------- */}
      {tab === 'usuarios' && (
        <div>
          <form onSubmit={invite} className="flex gap-2 mb-4">
            <input
              required
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="convidar por e-mail…"
              className="flex-1 border border-black/20 dark:border-white/20 rounded px-3 py-2.5 bg-transparent text-sm outline-none focus:border-tile-correct"
            />
            <button className="bg-tile-correct text-white font-bold px-4 rounded hover:opacity-90 text-sm">
              Convidar
            </button>
          </form>

          {editing && (
            <form onSubmit={saveEdit} className="mb-4 border border-tile-correct/50 rounded p-3 flex flex-col gap-2">
              <p className="text-xs font-semibold opacity-70">Editando {editing.email}</p>
              <div className="flex gap-2">
                <input
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Nome"
                  minLength={2}
                  className="flex-1 border border-black/20 dark:border-white/20 rounded px-3 py-2 bg-transparent text-sm outline-none"
                />
                <input
                  required
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="E-mail"
                  className="flex-1 border border-black/20 dark:border-white/20 rounded px-3 py-2 bg-transparent text-sm outline-none"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-3 py-1.5 rounded border border-black/20 dark:border-white/20 text-sm"
                >
                  Cancelar
                </button>
                <button className="bg-tile-correct text-white px-4 py-1.5 rounded text-sm font-semibold">
                  Salvar
                </button>
              </div>
            </form>
          )}

          <div className="flex flex-col gap-2">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex items-center gap-3 border border-black/10 dark:border-white/10 rounded px-3 py-2.5 text-sm flex-wrap"
              >
                <div className="flex-1 min-w-40">
                  <div className="font-semibold truncate">
                    {u.name ?? '—'} {u.role === 'ADMIN' && '⭐'}{' '}
                    {u.banned && <span className="text-red-500 text-xs">BANIDO</span>}{' '}
                    {!u.hasPassword && (
                      <span className="text-amber-500 text-xs">CONVITE PENDENTE</span>
                    )}
                  </div>
                  <div className="opacity-60 truncate">{u.email}</div>
                </div>
                <div className="text-xs opacity-70 text-right">
                  {u._count.games} jogos
                  <br />
                  {u.score ? `${u.score.wins}/${u.score.played}V` : 'sem stats'}
                </div>
                <div className="flex gap-1.5 flex-wrap justify-end">
                  <button
                    onClick={() => startEdit(u)}
                    className="px-2 py-1 rounded border border-black/20 dark:border-white/20 text-xs"
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => resetPassword(u)}
                    className="px-2 py-1 rounded border border-black/20 dark:border-white/20 text-xs"
                    title="Envia link de redefinição para o e-mail do usuário"
                  >
                    Reset senha
                  </button>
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
        </div>
      )}

      {/* ---------- PALAVRAS ---------- */}
      {tab === 'palavras' && (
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
    </main>
  );
}
