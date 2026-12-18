import { existsSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "~/lib/args";
import { attachWorkspace } from "~/lib/attach";
import type { Command } from "~/lib/command";
import { exec } from "~/lib/exec";
import {
	displayPath,
	type FileMap,
	isEmptyish,
	json,
	readJson,
	sortKeys,
	writeFiles,
} from "~/lib/files";
import { kebab } from "~/lib/naming";
import { die } from "~/lib/output";
import {
	installCommand,
	isPackageManager,
	type PackageManager,
	runScriptHint,
} from "~/lib/package-manager";
import { type Ask, createAsk, intro, log, note, outro, spinner } from "~/lib/prompts";
import { VERSIONS } from "~/lib/versions";
import { type Alias, findMonorepo, type Monorepo } from "~/lib/workspace";
import {
	askAlias,
	askNext,
	askPackage,
	askPackageManager,
	askRepo,
	askWorker,
	askWorkspaceName,
} from "~/scaffold/interview";
import { NEXT_ENV_VARS, nextAppFiles } from "~/scaffold/next-app";
import { packageFiles } from "~/scaffold/package";
import {
	nextReadme,
	packageReadme,
	rootReadme,
	type WorkspaceSummary,
	workerReadme,
} from "~/scaffold/readme";
import { biomeConfig, GITIGNORE, rootFiles } from "~/scaffold/root";
import type { Context, NextAnswers, WorkerAnswers, WorkspaceKind } from "~/scaffold/types";
import { workerFiles } from "~/scaffold/worker";

const KINDS = ["repo", "next", "worker", "package"] as const;

type Kind = (typeof KINDS)[number];

const USAGE = "mckio new [repo|next|worker|package] [name] [options]";

const DEFAULT_NAMES: Record<WorkspaceKind, string> = {
	next: "web",
	worker: "worker",
	package: "schemas",
};

const isKind = (value: string): value is Kind => KINDS.includes(value as Kind);

const prefixed = (dir: string, files: FileMap): FileMap =>
	Object.fromEntries(Object.entries(files).map(([path, contents]) => [`${dir}/${path}`, contents]));

type Flags = {
	yes: boolean;
	force: boolean;
	git: boolean;
	install: boolean;
	standalone: boolean;
	packageManager: PackageManager | null;
	alias: Alias | null;
};

const run = async (argv: string[]) => {
	const { positionals, options, flags } = parseArgs(argv, {
		expectsValue: ["pm", "package-manager", "alias", "dir"],
	});

	const parsed: Flags = {
		yes: flags.includes("yes") || flags.includes("y"),
		force: flags.includes("force"),
		git: !flags.includes("no-git"),
		install: !flags.includes("no-install"),
		standalone: flags.includes("standalone"),
		packageManager: resolvePackageManagerFlag(options.pm ?? options["package-manager"]),
		alias: resolveAliasFlag(options.alias),
	};

	if (!process.stdin.isTTY && !parsed.yes) {
		die(
			"✖  `mckio new` is interactive and this isn't a terminal.",
			"",
			`   Pass --yes to take every default: ${USAGE} --yes`,
		);
	}

	const ask = createAsk({ yes: parsed.yes });
	const kind = await resolveKind(ask, positionals[0]);
	const name = kebab(
		(isKind(positionals[0] ?? "") ? positionals[1] : positionals[0]) ??
			(await askWorkspaceName(ask, nameQuestion(kind), defaultNameFor(kind))),
	);

	if (!name) die("✖  A name is required.", "", `   usage: ${USAGE}`);

	intro(`mckio new ${kind}`);

	if (kind === "repo") {
		await createRepo(ask, name, parsed, options.dir);
		return;
	}

	await createWorkspace(ask, kind, name, parsed, options.dir);
};

const resolvePackageManagerFlag = (value: string | undefined) => {
	if (value === undefined) return null;
	if (!isPackageManager(value)) die(`✖  Unknown package manager "${value}".`);

	return value;
};

const resolveAliasFlag = (value: string | undefined): Alias | null => {
	if (value === undefined) return null;

	const normalized = value.replace(/\/\*$/, "");

	if (normalized !== "~" && normalized !== "@") die(`✖  Alias must be ~ or @, not "${value}".`);

	return normalized;
};

const nameQuestion = (kind: Kind) =>
	kind === "repo" ? "Repository name" : `Name for the ${kind === "next" ? "app" : kind}`;

const defaultNameFor = (kind: Kind) => (kind === "repo" ? "my-app" : DEFAULT_NAMES[kind]);

const resolveKind = async (ask: Ask, candidate: string | undefined): Promise<Kind> => {
	if (candidate !== undefined && isKind(candidate)) return candidate;

	return ask.select<Kind>({
		message: "What are we making?",
		defaultValue: "repo",
		choices: [
			{ value: "repo", label: "Monorepo", hint: "Turborepo, apps/ + packages/" },
			{ value: "next", label: "Next.js app", hint: "App Router" },
			{ value: "worker", label: "Cloudflare Worker", hint: "Hono" },
			{ value: "package", label: "Shared package", hint: "raw .ts, no build step" },
		],
	});
};

const ensureWritable = (target: string, force: boolean) => {
	if (!isEmptyish(target) && !force) {
		die(
			`✖  ${displayPath(target)} already has files in it.`,
			"",
			"   Pick another name, or re-run with --force.",
		);
	}
};

const devShortcut = (manager: PackageManager, workspace: string) =>
	manager === "npm"
		? `npm run dev --workspace ${workspace}`
		: `${manager} run dev --filter=${workspace}`;

const nextTurboTasks = (workspace: string) => ({
	[`${workspace}#build`]: {
		dependsOn: ["^build"],
		outputs: [".next/**", "!.next/cache/**"],
		env: NEXT_ENV_VARS,
	},
	[`${workspace}#dev`]: {
		cache: false,
		persistent: true,
		env: NEXT_ENV_VARS,
	},
});

type Built = {
	files: FileMap;
	summaries: WorkspaceSummary[];
	shortcuts: Record<string, string>;
	turboTasks: Record<string, unknown>;
	tailwind: boolean;
	workerDirs: string[];
};

const buildWorkspace = async (
	ask: Ask,
	kind: WorkspaceKind,
	context: Context,
	{ readme, name }: { readme: boolean; name: string },
): Promise<Built> => {
	const workspace = context.scope ? `${context.scope}/${name}` : name;

	if (kind === "next") {
		const answers: NextAnswers = await askNext(ask, { name, scope: context.scope });
		const dir = `${context.appsDir}/${name}`;

		return {
			files: {
				...nextAppFiles(answers, context),
				...(readme ? { "README.md": nextReadme(answers, context) } : {}),
			},
			summaries: [{ path: dir, name: workspace, what: answers.description }],
			shortcuts: { [name]: devShortcut(context.packageManager, workspace) },
			turboTasks: nextTurboTasks(workspace),
			tailwind: answers.styling === "tailwind",
			workerDirs: [],
		};
	}

	if (kind === "worker") {
		const answers: WorkerAnswers = await askWorker(ask, { name });
		const dir = `${context.appsDir}/${name}`;

		return {
			files: {
				...workerFiles(answers, context),
				...(readme ? { "README.md": workerReadme(answers, context, context.packageManager) } : {}),
			},
			summaries: [{ path: dir, name: workspace, what: answers.description }],
			shortcuts: { [name]: devShortcut(context.packageManager, workspace) },
			turboTasks: {},
			tailwind: false,
			workerDirs: [dir],
		};
	}

	const answers = await askPackage(ask, { name });
	const dir = `${context.packagesDir}/${name}`;

	return {
		files: {
			...packageFiles(answers, context),
			...(readme ? { "README.md": packageReadme(answers, context) } : {}),
		},
		summaries: [{ path: dir, name: workspace, what: answers.description }],
		shortcuts: {},
		turboTasks: {},
		tailwind: false,
		workerDirs: [],
	};
};

const dirFor = (kind: WorkspaceKind, context: Context, name: string) =>
	`${kind === "package" ? context.packagesDir : context.appsDir}/${name}`;

const createRepo = async (ask: Ask, name: string, flags: Flags, dir: string | undefined) => {
	const target = resolve(dir ?? name);

	ensureWritable(target, flags.force);

	const asked = await askRepo(ask, name);

	const answers = {
		...asked,
		...(flags.packageManager ? { packageManager: flags.packageManager } : {}),
		...(flags.alias ? { alias: flags.alias } : {}),
		...(flags.git ? {} : { git: false }),
		...(flags.install ? {} : { install: false }),
	};

	const context: Context = {
		scope: answers.scope,
		alias: answers.alias,
		packageManager: answers.packageManager,
		appsDir: answers.appsDir,
		packagesDir: answers.packagesDir,
		author: answers.author,
		inMonorepo: true,
	};

	const files: FileMap = {};
	const summaries: WorkspaceSummary[] = [];
	const shortcuts: Record<string, string> = {};
	const turboTasks: Record<string, unknown> = {};
	const workerDirs: string[] = [];
	let tailwind = false;

	for (const kind of answers.workspaces) {
		const workspaceName = kebab(
			await askWorkspaceName(ask, nameQuestion(kind), DEFAULT_NAMES[kind]),
		);
		const built = await buildWorkspace(ask, kind, context, {
			readme: answers.readmes,
			name: workspaceName,
		});

		Object.assign(files, prefixed(dirFor(kind, context, workspaceName), built.files));
		Object.assign(shortcuts, built.shortcuts);
		Object.assign(turboTasks, built.turboTasks);
		summaries.push(...built.summaries);
		workerDirs.push(...built.workerDirs);
		tailwind = tailwind || built.tailwind;
	}

	const emptyDirs = [
		...(summaries.some((summary) => summary.path.startsWith(`${answers.appsDir}/`))
			? []
			: [answers.appsDir]),
		...(summaries.some((summary) => summary.path.startsWith(`${answers.packagesDir}/`))
			? []
			: [answers.packagesDir]),
	];

	Object.assign(files, rootFiles(answers, { shortcuts, turboTasks, tailwind, emptyDirs }));

	if (answers.readmes) files["README.md"] = rootReadme(answers, summaries, shortcuts);

	const written = writeFiles(target, files, { force: flags.force });

	log.success(`${written} files written to ${displayPath(target)}/`);

	await finish({
		root: target,
		packageManager: answers.packageManager,
		git: answers.git,
		install: answers.install,
		formatTarget: answers.biome ? "." : null,
		workerDirs: workerDirs.map((workerDir) => join(target, workerDir)),
		nextSteps: [
			`cd ${displayPath(target)}`,
			...(answers.install ? [] : [installCommand(answers.packageManager).join(" ")]),
			runScriptHint(answers.packageManager, "dev"),
		],
	});
};

const patchBiomeForTailwind = (path: string) => {
	const config = readJson<Record<string, unknown>>(path);

	if (!config || "css" in config) return false;

	writeFileSync(path, json({ ...config, css: { parser: { tailwindDirectives: true } } }));

	return true;
};

const withExtraScripts = (
	manifest: string,
	scripts: Record<string, string>,
	dev: Record<string, string>,
) => {
	const parsed = JSON.parse(manifest) as {
		scripts?: Record<string, string>;
		devDependencies?: Record<string, string>;
	};

	return json({
		...parsed,
		scripts: { ...parsed.scripts, ...scripts },
		devDependencies: sortKeys({ ...parsed.devDependencies, ...dev }),
	});
};

const attachToMonorepo = async (
	ask: Ask,
	kind: WorkspaceKind,
	name: string,
	flags: Flags,
	monorepo: Monorepo,
) => {
	const workspaceDir = kind === "package" ? monorepo.packagesDir : monorepo.appsDir;
	const target = join(monorepo.root, workspaceDir, name);

	ensureWritable(target, flags.force);

	log.info(
		`Found ${monorepo.scope} at ${displayPath(monorepo.root)} — adding ${workspaceDir}/${name}.`,
	);

	const packageManager = flags.packageManager ?? monorepo.packageManager;
	const alias = flags.alias ?? (await askAlias(ask, monorepo.alias));
	const readme = await ask.confirm({ message: "Write a README for it?", defaultValue: true });

	const context: Context = {
		scope: monorepo.scope,
		alias,
		packageManager,
		appsDir: monorepo.appsDir,
		packagesDir: monorepo.packagesDir,
		author: "",
		inMonorepo: true,
	};

	const built = await buildWorkspace(ask, kind, context, { readme, name });
	const written = writeFiles(target, built.files, { force: flags.force });
	const workspace = `${monorepo.scope}/${name}`;

	if (kind !== "package") {
		attachWorkspace({
			monorepo,
			workspace,
			shortcut: name,
			script: "dev",
			buildOutputs: [".next/**", "!.next/cache/**"],
			env: kind === "next" ? NEXT_ENV_VARS : [],
			withTurbo: kind === "next",
		});
	}

	const patched = built.tailwind && patchBiomeForTailwind(join(monorepo.root, "biome.json"));

	log.success(`${written} files written to ${displayPath(target)}/`);

	if (patched) log.step("biome.json now parses Tailwind's CSS directives.");

	const install = flags.install
		? await ask.confirm({
				message: `Run \`${packageManager} install\` at the repo root?`,
				defaultValue: true,
			})
		: false;

	await finish({
		root: monorepo.root,
		packageManager,
		git: false,
		install,
		formatTarget: monorepo.hasBiome ? `${workspaceDir}/${name}` : null,
		workerDirs: kind === "worker" ? [target] : [],
		nextSteps: [
			...(install ? [] : [`${packageManager} install`]),
			kind === "package"
				? `Import it as ${workspace} from another workspace`
				: `${packageManager} run ${name}`,
		],
	});
};

const createStandalone = async (
	ask: Ask,
	kind: WorkspaceKind,
	name: string,
	flags: Flags,
	dir: string | undefined,
) => {
	const target = resolve(dir ?? name);

	ensureWritable(target, flags.force);

	log.info("No monorepo above this directory — making a standalone project.");

	const packageManager = flags.packageManager ?? (await askPackageManager(ask, "bun"));
	const alias = flags.alias ?? (await askAlias(ask, "~"));
	const biome = await ask.confirm({
		message: "Biome for formatting and linting?",
		defaultValue: true,
	});
	const readme = await ask.confirm({ message: "Write a README?", defaultValue: true });

	const git = flags.git
		? await ask.confirm({
				message: "Run `git init`? The first commit stays yours.",
				defaultValue: true,
			})
		: false;

	const install = flags.install
		? await ask.confirm({
				message: `Run \`${packageManager} install\` when the files are written?`,
				defaultValue: true,
			})
		: false;

	const context: Context = {
		scope: "",
		alias,
		packageManager,
		appsDir: ".",
		packagesDir: ".",
		author: "",
		inMonorepo: false,
	};

	const built = await buildWorkspace(ask, kind, context, { readme, name });

	const manifest = built.files["package.json"] ?? "{}";

	const files: FileMap = {
		...built.files,
		"package.json": biome
			? withExtraScripts(
					manifest,
					{ lint: "biome check .", format: "biome check --write ." },
					{ "@biomejs/biome": VERSIONS.biome },
				)
			: manifest,
		".gitignore": GITIGNORE,
		...(biome ? { "biome.json": biomeConfig({ tailwind: built.tailwind }) } : {}),
		...(packageManager === "bun" ? { "bunfig.toml": "[install]\nsaveTextLockfile = true\n" } : {}),
	};

	const written = writeFiles(target, files, { force: flags.force });

	log.success(`${written} files written to ${displayPath(target)}/`);

	await finish({
		root: target,
		packageManager,
		git,
		install,
		formatTarget: biome ? "." : null,
		workerDirs: kind === "worker" ? [target] : [],
		nextSteps: [
			`cd ${displayPath(target)}`,
			...(install ? [] : [`${packageManager} install`]),
			runScriptHint(packageManager, "dev"),
		],
	});
};

const createWorkspace = async (
	ask: Ask,
	kind: Exclude<Kind, "repo">,
	name: string,
	flags: Flags,
	dir: string | undefined,
) => {
	const monorepo = flags.standalone ? null : findMonorepo();

	if (monorepo) {
		await attachToMonorepo(ask, kind, name, flags, monorepo);
		return;
	}

	await createStandalone(ask, kind, name, flags, dir);
};

type FinishOptions = {
	root: string;
	packageManager: PackageManager;
	git: boolean;
	install: boolean;
	formatTarget: string | null;
	workerDirs: string[];
	nextSteps: string[];
};

const finish = async ({
	root,
	packageManager,
	git,
	install,
	formatTarget,
	workerDirs,
	nextSteps,
}: FinishOptions) => {
	if (git && !existsSync(join(root, ".git"))) {
		const result = await exec("git", ["init", "-q"], { cwd: root });

		if (result.exitCode === 0) log.step("git init — the first commit is yours to make.");
	}

	const warnings: string[] = [];

	if (install) {
		const [binary, ...args] = installCommand(packageManager);
		const progress = spinner();

		progress.start(`${packageManager} install`);

		const result = await exec(binary, args, { cwd: root });

		if (result.exitCode === 0) {
			progress.stop(`${packageManager} install`);
		} else {
			progress.stop(`${packageManager} install failed`);
			warnings.push(result.stderr.trim().split("\n").slice(-4).join("\n"));
		}
	}

	for (const workerDir of workerDirs) {
		if (!install) {
			warnings.push(
				`${displayPath(workerDir)} has no worker-configuration.d.ts yet — run \`${runScriptHint(packageManager, "types")}\` there before typechecking.`,
			);
			continue;
		}

		const progress = spinner();

		progress.start("wrangler types");

		const result = await exec(packageManager, ["run", "types"], { cwd: workerDir });

		if (result.exitCode === 0) {
			progress.stop("wrangler types → worker-configuration.d.ts");
		} else {
			progress.stop("wrangler types failed");
			warnings.push(
				`\`${runScriptHint(packageManager, "types")}\` failed in ${displayPath(workerDir)}; run it once you are logged in to Cloudflare.`,
			);
		}
	}

	if (!install && formatTarget) {
		warnings.push(
			`Formatting was skipped with the install — run \`${packageManager} install\` then \`${runScriptHint(packageManager, "format")}\` before the first lint.`,
		);
	}

	const biomeBinary = join(root, "node_modules", ".bin", "biome");

	if (install && formatTarget && existsSync(biomeBinary)) {
		const progress = spinner();

		progress.start("biome check --write");

		const result = await exec(biomeBinary, ["check", "--write", formatTarget], { cwd: root });

		progress.stop(result.exitCode === 0 ? "biome check --write" : "formatting skipped");
	}

	if (warnings.length > 0) note(warnings.join("\n\n"), "Worth knowing");

	note(nextSteps.join("\n"), "Next");
	outro("Built. Nothing committed.");
};

export const newCommand: Command = {
	name: "new",
	summary: "Scaffold a monorepo, a Next.js app, a Worker or a shared package",
	usage: [USAGE],
	details: [
		"Run it bare and it asks what to make:",
		"",
		"  mckio new                    → pick a kind, then answer the questions",
		"  mckio new repo my-thing      → Turborepo, apps/ + packages/",
		"  mckio new next web           → Next.js App Router app",
		"  mckio new worker ingest      → Cloudflare Worker, Hono by default",
		"  mckio new package schemas    → shared raw-TypeScript package",
		"",
		"Inside an existing workspace repo, `next`, `worker` and `package` scaffold",
		"into it — wiring the root scripts and turbo.json — instead of starting a",
		"new repo. Pass --standalone to force a fresh one.",
		"",
		"Every app arrives with @mckio/utils (tryCatch, AsyncReturnType), @mckio/next",
		"for SEO, zod-checked env, Biome, and an optional @mrpc/core data layer.",
		"",
		"options:",
		"  -y, --yes          take every default without asking",
		"      --pm=<name>    bun (default), pnpm or npm",
		"      --alias=<~|@>  import alias for each workspace's src/",
		"      --dir=<path>   write somewhere other than ./<name>",
		"      --standalone   ignore an enclosing monorepo",
		"      --no-install   skip the install step",
		"      --no-git       skip `git init`",
		"      --force        write into a directory that already has files",
	],
	run,
};
