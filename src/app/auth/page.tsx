'use client';

import Link from 'next/link';
import { useState, Suspense } from 'react';
import { signIn } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';

function AuthForm() {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const params = useSearchParams();
  const callbackUrl = params.get('callbackUrl') ?? '/';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setLoading(true);
    try {
      if (tab === 'register') {
        const r = await fetch('/api/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password }),
        });
        const res = await r.json();
        if (!res.ok) {
          setMsg(res.error ?? 'Erro ao registrar.');
          return;
        }
        // registrou → faz login automático
        const login = await signIn('credentials', {
          email,
          password,
          redirect: false,
          callbackUrl,
        });
        if (login?.error) {
          setMsg('Conta criada, mas o login falhou. Tente entrar.');
          setTab('login');
        } else {
          window.location.href = callbackUrl;
        }
      } else {
        const login = await signIn('credentials', {
          email,
          password,
          redirect: false,
          callbackUrl,
        });
        if (login?.error) setMsg('E-mail ou senha incorretos.');
        else window.location.href = callbackUrl;
      }
    } finally {
      setLoading(false);
    }
  };

  const hasGoogle = process.env.NEXT_PUBLIC_GOOGLE_ENABLED === '1';

  return (
    <div className="w-full max-w-sm">
      <div className="flex border border-black/20 dark:border-white/20 rounded overflow-hidden mb-5">
        <button
          onClick={() => { setTab('login'); setMsg(null); }}
          className={`flex-1 py-2.5 font-semibold text-sm ${tab === 'login' ? 'bg-tile-correct text-white' : ''}`}
        >
          Entrar
        </button>
        <button
          onClick={() => { setTab('register'); setMsg(null); }}
          className={`flex-1 py-2.5 font-semibold text-sm ${tab === 'register' ? 'bg-tile-correct text-white' : ''}`}
        >
          Criar conta
        </button>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-3">
        {tab === 'register' && (
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome"
            minLength={2}
            className="border border-black/20 dark:border-white/20 rounded px-3 py-2.5 bg-transparent outline-none focus:border-tile-correct"
          />
        )}
        <input
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="E-mail"
          className="border border-black/20 dark:border-white/20 rounded px-3 py-2.5 bg-transparent outline-none focus:border-tile-correct"
        />
        <input
          required
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Senha (mín. 6 caracteres)"
          minLength={6}
          className="border border-black/20 dark:border-white/20 rounded px-3 py-2.5 bg-transparent outline-none focus:border-tile-correct"
        />
        {msg && <p className="text-red-500 text-sm">{msg}</p>}
        <button
          disabled={loading}
          className="bg-tile-correct text-white font-bold py-2.5 rounded hover:opacity-90 disabled:opacity-50"
        >
          {loading ? 'Aguarde…' : tab === 'login' ? 'Entrar' : 'Criar conta'}
        </button>
      </form>

      {hasGoogle && (
        <>
          <div className="flex items-center gap-3 my-4 text-xs opacity-50">
            <div className="flex-1 border-t border-black/20 dark:border-white/20" />
            ou
            <div className="flex-1 border-t border-black/20 dark:border-white/20" />
          </div>
          <button
            onClick={() => signIn('google', { callbackUrl })}
            className="w-full border border-black/20 dark:border-white/20 rounded py-2.5 font-semibold text-sm hover:bg-black/5 dark:hover:bg-white/10"
          >
            Continuar com Google
          </button>
        </>
      )}

      <p className="text-center mt-5 text-sm opacity-60">
        <Link href="/" className="hover:opacity-100 underline">← Voltar ao jogo</Link>
      </p>
    </div>
  );
}

export default function AuthPage() {
  return (
    <main className="flex-1 flex flex-col items-center justify-center px-4 py-10">
      <h1 className="text-4xl font-extrabold tracking-widest mb-6">VERBETE</h1>
      <Suspense>
        <AuthForm />
      </Suspense>
    </main>
  );
}
