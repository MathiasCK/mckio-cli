# @mckio/cli

## 0.2.1

### Minor Changes

- [`f2d8d0b`](https://github.com/MathiasCK/mckio-cli/commit/f2d8d0b5eefc375d585d9aaf6b3d72381dfaf7ae) Thanks [@MathiasCK](https://github.com/MathiasCK)! - Add `mckio new` — a scaffolder for the house stack.
  
  `mckio new repo` writes a Turborepo + workspaces root; `mckio new next`, `new worker` and `new package` write a workspace each. Run one of the three inside an existing workspace repo and it scaffolds into it — adding the root shortcut script, the `turbo.json` `#build`/`#dev` entries with their `env` arrays, and Tailwind's CSS parser option in `biome.json` — instead of starting a new repo.
  
  Everything with a sensible default is still asked: package manager, `~/*` or `@/*`, Tailwind v4 + shadcn/ui or plain CSS, the `@mrpc/core` data layer, client providers, locales, Worker triggers and bindings. `--yes` takes every default.
  
  Published as 0.2.1 — 0.2.0 was left staged by an interrupted publish and never reached npm.

  Generated apps arrive wired to `@mckio/utils` (a real `tryCatch` boundary, data types derived with `AsyncReturnType`), `@mckio/next/seo`, and zod-checked env. After the install the scaffolder runs `biome check --write` — and `wrangler types` for a Worker — so `typecheck` and `lint` pass on the files you are handed. It never commits.

## 0.1.0

### Minor Changes

- [`1a5da75`](https://github.com/MathiasCK/mckio-cli/commit/1a5da75a3109254b016bbf735b21194585bd7dde) Thanks [@MathiasCK](https://github.com/MathiasCK)! - Initial release: `mckio env:pull`, which downloads a Doppler config into a local env file. Written atomically beside the target so a failed download leaves the existing file untouched, with mode `0600` and `DOPPLER_*` metadata stripped. The config defaults to `prd` and can be overridden with a bare flag (`--dev`, `--stg`); on CI, `DOPPLER_TOKEN` replaces the interactive login.
