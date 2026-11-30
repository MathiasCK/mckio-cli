import { chmodSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { parseArgs } from "~/lib/args";
import type { Command } from "~/lib/command";
import { DEFAULT_CONFIG, download, ensureAuthenticated } from "~/lib/doppler";
import { die, success } from "~/lib/output";

const DEFAULT_OUTFILE = ".env";
const OWNER_READ_WRITE = 0o600;
const ENV_LINE = /^[A-Za-z_][A-Za-z0-9_]*=/;

const USAGE = "mckio env:pull --doppler-project=<project> [--<config>] [--out <file>]";

const OWN_FLAGS = ["help", "h"];
const FLAGS_EXPECTING_VALUES = ["doppler-project", "config", "out", "outfile"];

const stagingPathBeside = (target: string) =>
	join(dirname(target), `.${basename(target)}.mckio-${process.pid}`);

/**
 * Staged beside the target rather than in the system temp dir, so the rename
 * stays on one filesystem and is therefore atomic. A failed download leaves the
 * existing file untouched, unlike `doppler … > .env`.
 */
const writeAtomically = (outfile: string, contents: string) => {
	const target = resolve(outfile);
	const staged = stagingPathBeside(target);

	try {
		writeFileSync(staged, contents, { mode: OWNER_READ_WRITE });
		renameSync(staged, target);
		chmodSync(target, OWNER_READ_WRITE);
	} catch (error) {
		rmSync(staged, { force: true });
		die(`✖  Could not write ${outfile}: ${error instanceof Error ? error.message : error}`);
	}
};

const countSecrets = (envFile: string) =>
	envFile.split("\n").filter((line) => ENV_LINE.test(line)).length;

const dieMissingProject: () => never = () =>
	die(
		"✖  Missing --doppler-project.",
		"",
		`   usage: ${USAGE}`,
		"",
		`   config defaults to \`${DEFAULT_CONFIG}\`:`,
		"     mckio env:pull --doppler-project=my-project          → prd",
		"     mckio env:pull --doppler-project=my-project --dev    → dev",
	);

const pull = async (argv: string[]) => {
	const { options, flags } = parseArgs(argv, { expectsValue: FLAGS_EXPECTING_VALUES });

	const project = options["doppler-project"];
	const bareEnvironmentFlag = flags.find((flag) => !OWN_FLAGS.includes(flag));
	const config = options.config ?? bareEnvironmentFlag ?? DEFAULT_CONFIG;
	const outfile = options.out ?? options.outfile ?? DEFAULT_OUTFILE;

	if (!project) dieMissingProject();

	await ensureAuthenticated("mckio env:pull --doppler-project=<project>");

	const secrets = await download({
		project,
		config,
		leftUnchanged: `${outfile} left unchanged`,
	});

	writeAtomically(outfile, secrets);

	success(`wrote ${countSecrets(secrets)} secret(s) to ${outfile}  ←  ${project}/${config}`);
};

export const envPullCommand: Command = {
	name: "env:pull",
	summary: "Pull a Doppler config into a local env file",
	usage: [USAGE],
	details: [
		`The config defaults to \`${DEFAULT_CONFIG}\`, so a package.json script only needs`,
		"the Doppler project:",
		"",
		'  "env:pull": "mckio env:pull --doppler-project=my-project --out .env.local"',
		"",
		"  bun run env:pull            → prd",
		"  bun run env:pull --dev      → dev",
		"  bun run env:pull --stg      → stg",
		"",
		`The output file defaults to \`${DEFAULT_OUTFILE}\` and is written with mode 0600.`,
		"On CI, authenticate with DOPPLER_TOKEN instead of an interactive login.",
	],
	run: pull,
};
