# Termo 🟩

Jogo diário de palavras estilo term.ooo, para rodar na sua VPS.

**Acessos:** `/` (jogo) · `/auth` (entrar/criar conta) · `/ranking` · `/admin` (apenas ADMIN)

## Funcionalidades

- **Palavra do dia** — mesma palavra para todos, reset à meia-noite (America/Sao_Paulo), 6 tentativas.
- **Modo livre** — palavras aleatórias ilimitadas (botão "Livre ▶").
- **Sem login também funciona** — visitante joga e guarda stats no navegador (localStorage).
- **Contas** — e-mail/senha (bcrypt) + login Google (opcional, configurar no `.env`).
- **Estatísticas** — jogos, % vitórias, sequência atual/máxima, distribuição 1–6.
- **Compartilhar** — bloco de emojis 🟩🟨⬜ estilo Wordle, copiado para a área de transferência.
- **Ranking** — top 100 por vitórias, % de acerto ou sequência.
- **Admin** (`/admin`) — adicionar/remover palavras em lote, promover/banir usuários.

## Stack

Next.js 16 (App Router, TypeScript) · PostgreSQL + Prisma · NextAuth v5 · Tailwind 4 · Docker Compose (Caddy p/ HTTPS)

## Desenvolvimento local

```bash
# 1. Banco (PostgreSQL em container — podman ou docker)
podman volume create termo_pgdata
podman run -d --name termo_postgres \
  -e POSTGRES_USER=termo -e POSTGRES_PASSWORD=termo_dev_2026 -e POSTGRES_DB=termo \
  -p 127.0.0.1:5433:5432 -v termo_pgdata:/var/lib/postgresql/data \
  postgres:16-alpine

# 2. Dependências + banco
npm install
npx prisma migrate deploy
node prisma/seed.mjs          # importa as palavras de ../piscina.py

# 3. Servidor
npm run dev                   # http://localhost:3000

# Testes da lógica do jogo
npx vitest run
```

## Deploy na VPS

Pré-requisitos: Docker (ou Podman com alias `docker`), domínio `jogos.edersongoncalves.online` com DNS apontando para a VPS.

```bash
git clone <seu-repo> && cd termo

# 1. Configurar
cp .env.example .env
# edite .env: POSTGRES_PASSWORD, AUTH_SECRET (openssl rand -base64 32),
#            WORD_SALT (openssl rand -hex 16)

# 2. Subir (app + postgres + caddy com HTTPS automático)
docker compose up -d --build

# 3. Criar sua conta em https://jogos.edersongoncalves.online/auth
#    e promover a admin:
docker compose exec app node prisma/make-admin.mjs seu@email.com
```

Atualizações: `git pull && docker compose up -d --build` (migrações aplicam sozinhas na subida do container).

### Login com Google (opcional)

1. [Google Cloud Console](https://console.cloud.google.com) → novo projeto
2. **APIs & Services → OAuth consent screen** (External, escopos `email profile`)
3. **Credentials → Create OAuth client → Web application**
4. Authorized redirect URI: `https://jogos.edersongoncalves.online/api/auth/callback/google`
5. Preencha `GOOGLE_ID`, `GOOGLE_SECRET` e `NEXT_PUBLIC_GOOGLE_ENABLED="1"` no `.env` e reinicie.

## Estrutura

```
src/
├── app/
│   ├── page.tsx                 # jogo (tabuleiro, teclado, modais)
│   ├── auth/  ranking/  admin/  # telas
│   └── api/
│       ├── game/{daily,free,guess}   # partidas (validação server-side)
│       ├── leaderboard/  register/   # ranking e registro
│       ├── admin/{words,users}/       # painel (role ADMIN)
│       └── auth/[...nextauth]        # NextAuth
├── components/  # Board, Keyboard, StatsModal
├── lib/
│   ├── gameLogic.ts   # feedback verdes/amarelos/cinza (testado)
│   ├── gameService.ts # palavra do dia, partidas, Score
│   ├── auth.ts  db.ts  words.ts  guest.ts
└── proxy.ts           # proteção de /admin (Next 16)
prisma/  # schema, migrações, seed, make-admin
```

## Segurança

- Resposta da palavra só sai do servidor ao fim da partida.
- Índices únicos garantem 1 partida/dia por usuário **e** por visitante.
- Rate limiting (30 tentativas/min/IP), validação zod, bcrypt 12 rounds.
- Banimento e promoção a admin valem imediatamente (sessão sincroniza com o banco).
