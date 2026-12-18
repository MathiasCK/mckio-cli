---
"@mckio/cli": minor
---

Add `mckio new` — a scaffolder for the house stack.

`mckio new repo` writes a Turborepo + workspaces root; `mckio new next`, `new worker` and `new package` write a workspace each. Run one of the three inside an existing workspace repo and it scaffolds into it — adding the root shortcut script, the `turbo.json` `#build`/`#dev` entries with their `env` arrays, and Tailwind's CSS parser option in `biome.json` — instead of starting a new repo.

Everything with a sensible default is still asked: package manager, `~/*` or `@/*`, Tailwind v4 + shadcn/ui or plain CSS, the `@mrpc/core` data layer, client providers, locales, Worker triggers and bindings. `--yes` takes every default.

Generated apps arrive wired to `@mckio/utils` (a real `tryCatch` boundary, data types derived with `AsyncReturnType`), `@mckio/next/seo`, and zod-checked env. After the install the scaffolder runs `biome check --write` — and `wrangler types` for a Worker — so `typecheck` and `lint` pass on the files you are handed. It never commits.
