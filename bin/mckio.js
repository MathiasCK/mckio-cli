#!/usr/bin/env node
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const entry = join(here, "..", "dist", "cli.js");

if (!existsSync(entry)) {
	console.error("✖  mckio is not built yet. Run `bun run build` in the @mckio/cli package.");
	process.exit(1);
}

await import(entry);
