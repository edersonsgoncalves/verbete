'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

function ResetForm() {
  const params = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError('As senhas não conferem.');
      return;
    }
    setLoading(true);
    try {
      const r = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const res = await r.json();
      if (!res.ok) {
        setError(res.error ?? 'Erro ao redefinir senha.');
        return;
      }
      setMsg('Senha redefinida! Já pode fazer login.');
    } catch {
      setError('Falha na conexão.');
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <p className="text-red-500 text-sm text-center">
        Link incompleto. Copie o link inteiro do e-mail.
      </p>
    );
  }

  if (msg) {
    return (
      <div className="text-center">
        <p className="text-green-600 font-semibold mb-4">{msg}</p>
        <Link href="/auth" className="underline opacity-70">
          Ir para o login →
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 w-full">
      <p className="text-sm opacity-70 text-center mb-1">Escolha uma nova senha.</p>
      <input
        required
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Nova senha (mín. 6 caracteres)"
        minLength={6}
        className="border border-black/20 dark:border-white/20 rounded px-3 py-2.5 bg-transparent outline-none focus:border-tile-correct"
      />
      <input
        required
        type="password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        placeholder="Repita a nova senha"
        minLength={6}
        className="border border-black/20 dark:border-white/20 rounded px-3 py-2.5 bg-transparent outline-none focus:border-tile-correct"
      />
      {error && <p className="text-red-500 text-sm">{error}</p>}
      <button
        disabled={loading}
        className="bg-tile-correct text-white font-bold py-2.5 rounded hover:opacity-90 disabled:opacity-50"
      >
        {loading ? 'Salvando…' : 'Redefinir senha'}
      </button>
    </form>
  );
}

export default function ResetPage() {
  return (
    <main className="flex-1 flex flex-col items-center justify-center px-4 py-10">
      <h1 className="text-4xl font-extrabold tracking-widest mb-6">VERBETE</h1>
      <div className="w-full max-w-sm">
        <Suspense>
          <ResetForm />
        </Suspense>
      </div>
    </main>
  );
}
