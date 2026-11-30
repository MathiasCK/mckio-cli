# 🔐 @mckio/cli

A small command-line companion 🛠️ — zero runtime dependencies 🪶.

| Command | What it does |
| --- | --- |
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
