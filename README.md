# Verbete 🟩

Jogo diário de palavras de 5 letras — V é 5 em algarismo romano. Para rodar na sua VPS.

**Acessos:** `/` (jogo) · `/auth` (entrar/criar conta) · `/ranking` · `/admin` (apenas ADMIN)

## Funcionalidades

- **Palavra do dia** — mesma palavra para todos, reset à meia-noite (America/Sao_Paulo), 6 tentativas.
- **Modo livre** — palavras aleatórias ilimitadas (botão "Livre ▶").
- **Sem login também funciona** — visitante joga e guarda stats no navegador (localStorage).
- **Contas** — e-mail/senha (bcrypt) + login Google (opcional, configurar no `.env`).
- **Estatísticas** — jogos, % vitórias, sequência atual/máxima, distribuição 1–6.
- **Compartilhar** — bloco de emojis 🟩🟨⬜, copiado para a área de transferência.
- **Ranking** — top 100 por vitórias, % de acerto ou sequência.
- **Painel admin** — visível no cabeçalho quando o usuário logado é ADMIN:
  - dashboard (jogos hoje/semana, taxa de vitória, usuários, convites pendentes);
  - **convite por e-mail** — admin adiciona o e-mail, o usuário recebe o link para criar a senha (sem SMTP, o painel gera o link para copiar);
  - **edição de usuário** — nome e e-mail;
  - **reset de senha** — dispara e-mail para o dono da conta (o admin nunca vê a senha); link de uso único com validade de 1 h;
  - banir/promover; gestão de palavras (adicionar/remover em lote).

## Stack

Next.js 16 (App Router, TypeScript) · PostgreSQL + Prisma · NextAuth v5 · Tailwind 4 · Docker Compose (Caddy p/ HTTPS)

## Desenvolvimento local

```bash
# 1. Banco (PostgreSQL em container — podman ou docker)
podman volume create termo_pgdata
podman run -d --name termo_postgres \
  -e POSTGRES_USER=termo -e POSTGRES_PASSWORD=SUA_SENHA_DEV -e POSTGRES_DB=termo \
  -p 127.0.0.1:5433:5432 -v termo_pgdata:/var/lib/postgresql/data \
  postgres:16-alpine

# 2. Dependências + banco
npm install
npx prisma migrate deploy
node prisma/seed.mjs          # importa as palavras de data/piscina.py

# 3. Servidor
npm run dev                   # http://localhost:3000

# Testes da lógica do jogo
npx vitest run
```

## Deploy na VPS (via SSH)

Pré-requisitos: Docker (ou Podman com alias `docker`), domínio `jogos.edersongoncalves.online` com **DNS apontando para a VPS** (crie o subdomínio antes — o Caddy precisa do nome para emitir o HTTPS).

### 1. Publicar no GitHub

O `.env` está no `.gitignore` (só o `.env.example` é versionado) — pode publicar tranquilo.

```bash
cd termo
git add -A && git commit -m "feat: admin, convites, painel"
git remote add origin git@github.com:SEU_USER/verbete.git
git push -u origin main
```

### 2. Preparar a VPS (uma vez só)

```bash
ssh usuario@IP_DA_VPS

# Docker (pule se já tiver)
curl -fsSL https://get.docker.com | sh

# Clonar
git clone git@github.com:SEU_USER/verbete.git
cd verbete

# Configurar
cp .env.example .env
nano .env   # preencha:
#   POSTGRES_PASSWORD  → senha forte p/ o banco
#   AUTH_SECRET        → openssl rand -base64 32
#   WORD_SALT          → openssl rand -hex 16
#   SMTP_*             → opcional (sem SMTP o painel gera link p/ copiar)
```

### 3. Subir

```bash
docker compose up -d --build

# Criar sua conta em https://jogos.edersongoncalves.online/auth
# e promover a admin:
docker compose exec app node prisma/make-admin.mjs seu@email.com
```

Acessos: `/` (jogo) · `/auth` · `/ranking` · painel aparece no cabeçalho ao logar como admin.

### 4. Atualizações (deployes futuros)

```bash
ssh usuario@IP_DA_VPS
cd verbete
git pull
docker compose up -d --build
# migrações de banco aplicam sozinhas na subida do container
```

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
