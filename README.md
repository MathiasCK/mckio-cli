# 🔐 @mckio/cli

A small command-line companion 🛠️ — zero runtime dependencies 🪶.

| Command | What it does |
| --- | --- |
| [`mckio new`](#-mckio-new) | Scaffold a monorepo, a Next.js app, a Worker or a shared package |
| [`mckio env:pull`](#-mckio-envpull) | Pull a [Doppler](https://doppler.com) config into a local env file |

## 📥 Install

```bash
bun add -d @mckio/cli
# or: npm i -D @mckio/cli
```

Then wire it into the scripts you already run:

```json
{
  "scripts": {
    "env:pull": "mckio env:pull --doppler-project=my-project --out .env.local"
  }
}
```

One-off, without installing:

```bash
bunx @mckio/cli env:pull --doppler-project=my-project
```

Requires **Node 20+** and the [Doppler CLI](https://docs.doppler.com/docs/install-cli) on your `PATH`:

```bash
brew install dopplerhq/cli/doppler
```

---

## 🧱 `mckio new`

```bash
mckio new [repo|next|worker|package] [name] [options]
```

Scaffolds a project on the house stack — Turborepo + Bun workspaces, Next.js App Router, Cloudflare Workers with Hono — and asks about everything that is a real decision. Run it bare and it asks what to make:

```bash
mckio new                     # pick a kind, then answer the questions
mckio new repo my-thing       # Turborepo, apps/ + packages/
mckio new next web            # Next.js App Router app
mckio new worker ingest       # Cloudflare Worker, Hono by default
mckio new package schemas     # shared raw-TypeScript package
```

### 🧭 It finds the repo you're already in

Run `new next`, `new worker` or `new package` inside a workspace repo and it scaffolds **into** that repo: the app lands in `apps/`, the root `package.json` gets its shortcut script, `turbo.json` gets the `#build` and `#dev` entries with the right `env` arrays, and `biome.json` learns about Tailwind's CSS directives if the app uses them. Outside a repo, you get a standalone project instead. `--standalone` forces the latter.

### ❓ What it asks

| Kind | Questions |
| --- | --- |
| **repo** | Scope, package manager, workspace folder names, `~/*` or `@/*`, which workspaces to start with, Biome, CI, licence, READMEs, `git init`, install |
| **next** | Site name, Tailwind v4 + shadcn/ui or plain CSS, the [`@mrpc/core`](https://npmjs.com/package/@mrpc/core) data layer, a session seam, client providers, locales, public or `noindex`, HTTPS in dev, Doppler project |
| **worker** | Hono or a bare `fetch` handler, triggers (`fetch` / `scheduled` / `queue`), bindings (KV, D1, R2, Queue, Durable Object), `nodejs_compat`, secret names |
| **package** | What's shared, zod or plain types |

Every answer has a default, and `--yes` takes all of them without asking.

### 📦 What you get

Every generated app arrives wired to the house packages rather than a blank page:

- **[`@mckio/utils`](https://npmjs.com/package/@mckio/utils)** — a working `tryCatch` call at the one fallible boundary in the app, and the data type derived with `AsyncReturnType<typeof getZen>` instead of hand-written. 🪢
- **[`@mckio/next`](https://npmjs.com/package/@mckio/next)** — `createSeo()` in `lib/seo.ts`, plus `sitemap.ts` and `robots.ts` for a public site. 🔎
- **[`@mrpc/core`](https://npmjs.com/package/@mrpc/core)**, if you say yes — `data/` with a router, the in-process caller, the HTTP client and the `#rpc` import condition that picks between them. 🔌
- **zod + `@t3-oss/env-core`** — `lib/env.ts` is the only file that reads `process.env`, and its `.describe()` calls replace `.env.example`. 🔐

Plus the parts that are not decisions: Biome, `~/*` imports, kebab-case filenames, thin `page.tsx` re-exports, the Unsuspended/Suspense/Skeleton triple, and an emoji-rich README per workspace.

### ⚙️ Options

| Flag | Default | What it does |
| --- | --- | --- |
| `-y`, `--yes` | — | Take every default without asking |
| `--pm=<name>` | `bun` | `bun`, `pnpm` or `npm` |
| `--alias=<~\|@>` | `~` | Import alias for each workspace's `src/` |
| `--dir=<path>` | `./<name>` | Write somewhere else |
| `--standalone` | — | Ignore an enclosing monorepo |
| `--no-install` | — | Skip the install step |
| `--no-git` | — | Skip `git init` |
| `--force` | — | Write into a directory that already has files |
| `--help`, `-h` | — | Usage for this command |

### 🧷 What it guarantees

- **It never commits.** `git init`, yes; the first commit is yours. 🪪
- **It lands green.** After the install it runs `biome check --write`, and for a Worker `wrangler types`, so `typecheck` and `lint` pass on the files you were just handed. ✅
- **It won't clobber.** A target directory with files in it stops the run before anything is written, unless you pass `--force`. 🛑

---

## 🔑 `mckio env:pull`

```bash
mckio env:pull --doppler-project=<project> [--<config>] [--out <file>]
```

Downloads a Doppler config and writes it to an env file. The config defaults to **`prd`**, so a `package.json` script only needs the project — the environment comes from a bare flag at the call site:

```bash
bun run env:pull            # → prd
bun run env:pull --dev      # → dev
bun run env:pull --stg      # → stg
```

### ⚙️ Options

| Flag | Default | What it does |
| --- | --- | --- |
| `--doppler-project=<name>` | — | **Required.** The Doppler project to read from |
| `--config=<name>` / `--<name>` | `prd` | The Doppler config. A bare flag (`--dev`) is the shorthand |
| `--out <file>` / `--outfile <file>` | `.env` | Where to write |
| `--help`, `-h` | — | Usage for this command |

### 🧷 What it guarantees

- **Atomic.** The file is staged beside the target and `rename`d into place, so a failed download leaves your existing env file untouched — unlike `doppler … > .env`, which truncates first and asks questions later. 💥
- **`0600`.** Owner read/write only. Secrets on disk shouldn't be world-readable. 🙈
- **No Doppler noise.** `DOPPLER_*` metadata lines are stripped, so you get only your own variables. 🧹
- **Loud, not silent.** An empty config, an unreadable project or an unwritable path all exit non-zero with a real message. 🚨

### 🤖 On CI

There's no browser to log in with, so hand it a service token instead — the CLI picks it up automatically and skips the interactive login:

```bash
DOPPLER_TOKEN=dp.st.xxxx mckio env:pull --doppler-project=my-project --out .env
```

Locally, an unauthenticated run launches `doppler login` for you. 👋

---

## 🚀 Releasing

Changesets + a local release script. Describe the change, then publish:

```bash
bun run changeset   # write a changeset
bun run deploy      # preflight → version → build → publish → push
```

`deploy` refuses to run from a dirty tree, an unpushed branch or a non-`main` checkout, and inspects the tarball before anything reaches npm. Add `--yes` to skip the final prompt.

## 📄 License

MIT © Mathias Kolberg
