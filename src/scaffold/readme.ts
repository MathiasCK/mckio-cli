import { lines } from "~/lib/files";
import { titleCase } from "~/lib/naming";
import { filterHint, type PackageManager, runScriptHint } from "~/lib/package-manager";
import type {
	Context,
	NextAnswers,
	PackageAnswers,
	RepoAnswers,
	WorkerAnswers,
} from "~/scaffold/types";

const fence = "```";

const table = (headers: string[], rows: string[][]) => [
	`| ${headers.join(" | ")} |`,
	`| ${headers.map(() => "---").join(" | ")} |`,
	...rows.map((row) => `| ${row.join(" | ")} |`),
];

export type WorkspaceSummary = {
	path: string;
	name: string;
	what: string;
};

export const rootReadme = (
	answers: RepoAnswers,
	workspaces: WorkspaceSummary[],
	shortcuts: Record<string, string>,
) => {
	const pm = answers.packageManager;

	return lines(
		`# 🧩 ${titleCase(answers.name)}`,
		"",
		answers.description,
		"",
		"## ✨ What's inside",
		"",
		...table(
			["📦 Workspace", "🏷️ Package", "💡 What it is"],
			workspaces.map((workspace) => [
				`\`${workspace.path}\``,
				`\`${workspace.name}\``,
				workspace.what,
			]),
		),
		"",
		"## 🚀 Getting started",
		"",
		`${fence}bash`,
		`${pm} install`,
		`${runScriptHint(pm, "dev")}`,
		fence,
		"",
		"## 📜 Scripts",
		"",
		...table(
			["⚙️ Script", "💡 What it does"],
			[
				["`build`", "Build every workspace through Turborepo"],
				["`dev`", "Run every workspace in dev mode"],
				["`typecheck`", "`tsc --noEmit` across the repo"],
				["`test`", "Run every workspace's tests"],
				...Object.keys(shortcuts).map((shortcut) => [
					`\`${shortcut}\``,
					`Dev server for \`${shortcut}\` only`,
				]),
				...(answers.biome
					? [
							["`lint`", "`biome check .`"],
							["`format`", "`biome check --write .`"],
						]
					: []),
			],
		),
		"",
		"## 🧱 Stack",
		"",
		...table(
			["🧰 Tool", "💡 Why"],
			[
				["Turborepo", "Task graph and caching across workspaces"],
				[`${pm[0]?.toUpperCase()}${pm.slice(1)}`, "Package manager and workspace runner"],
				["TypeScript", `Strict everywhere, \`${answers.alias}/*\` inside each workspace`],
				...(answers.biome ? [["Biome", "Formatter and linter, tabs and double quotes"]] : []),
				["@mckio/utils", "`tryCatch` and `AsyncReturnType`"],
			],
		),
		"",
		"## 📁 Layout",
		"",
		fence,
		`${answers.name}/`,
		`├── ${answers.appsDir}/`,
		...workspaces
			.filter((workspace) => workspace.path.startsWith(`${answers.appsDir}/`))
			.map((workspace) => `│   └── ${workspace.path.split("/")[1]}/`),
		`├── ${answers.packagesDir}/`,
		...workspaces
			.filter((workspace) => workspace.path.startsWith(`${answers.packagesDir}/`))
			.map((workspace) => `│   └── ${workspace.path.split("/")[1]}/`),
		"├── turbo.json",
		"└── tsconfig.base.json",
		fence,
		...(answers.license ? ["", "## 📄 Licence", "", `MIT © ${answers.author}`] : []),
	);
};

const devHint = (context: Context, workspace: string) =>
	context.inMonorepo
		? filterHint(context.packageManager, workspace, "dev")
		: runScriptHint(context.packageManager, "dev");

export const nextReadme = (answers: NextAnswers, context: Context) => {
	const workspace = `${context.scope}/${answers.name}`;

	return lines(
		`# 🌐 ${answers.siteName}`,
		"",
		answers.description,
		"",
		"## 🚀 Run it",
		"",
		`${fence}bash`,
		devHint(context, workspace),
		fence,
		"",
		"## 🧭 Layout",
		"",
		...table(
			["📁 Path", "💡 What lives there"],
			[
				["`src/app/`", "Route tree — every `page.tsx` is a re-export, nothing else"],
				["`src/components/pages/`", "The real page components"],
				["`src/features/`", "One folder per domain slice, behind an `index.ts` barrel"],
				["`src/lib/`", "`env.ts`, `seo.ts`, shared helpers"],
				...(answers.mrpc ? [["`src/data/`", "@mrpc/core router, caller and client"]] : []),
				...(answers.locales.length > 0 ? [["`src/i18n/`", "Locales and the active locale"]] : []),
			],
		),
		"",
		"## 🔐 Configuration",
		"",
		"`src/lib/env.ts` is the only file that reads `process.env`, and its `.describe()` calls are the documentation — there is no `.env.example`.",
		...(answers.doppler
			? ["", `${fence}bash`, runScriptHint(context.packageManager, "env:pull"), fence]
			: []),
		"",
		"## 🧪 Patterns worth knowing",
		"",
		...table(
			["🧩 Pattern", "💡 Why"],
			[
				[
					"`tryCatch` from `@mckio/utils`",
					"Tuple-style errors at every fallible boundary — see `src/features/zen/api.ts`",
				],
				["`AsyncReturnType<typeof getZen>`", "The page's data type is derived, never hand-written"],
				[
					"Unsuspended / Suspense / Skeleton",
					"Each awaiting page exports its own skeleton so parents can compose it",
				],
				...(answers.mrpc
					? [
							[
								'`import { rpc } from "#rpc"`',
								"Resolves to the in-process caller on the server and the HTTP client in the browser",
							],
						]
					: []),
				...(answers.styling === "tailwind"
					? [["Tailwind v4", "Configured in CSS via `@theme` — there is no `tailwind.config.ts`"]]
					: [["Plain CSS", "Native nesting, mobile-first, neutral palette"]]),
			],
		),
	);
};

export const workerReadme = (
	answers: WorkerAnswers,
	context: Context,
	packageManager: PackageManager,
) => {
	const workspace = `${context.scope}/${answers.name}`;

	return lines(
		`# ⚡ ${titleCase(answers.name)}`,
		"",
		answers.description,
		"",
		"## 🚀 Run it",
		"",
		`${fence}bash`,
		devHint(context, workspace),
		fence,
		"",
		"## 🎛️ Triggers",
		"",
		...table(
			["🔔 Trigger", "💡 What it does"],
			[
				...(answers.triggers.includes("fetch")
					? [["`fetch`", `HTTP requests${answers.hono ? ", routed with Hono" : ""}`]]
					: []),
				...(answers.triggers.includes("scheduled") ? [["`scheduled`", "Cron, hourly"]] : []),
				...(answers.triggers.includes("queue") ? [["`queue`", "Queue consumer with a DLQ"]] : []),
			],
		),
		"",
		"## 🔐 Secrets and bindings",
		"",
		"Public configuration lives in `wrangler.jsonc` under `vars`. Secrets never do:",
		"",
		`${fence}bash`,
		...(answers.secrets.length > 0
			? answers.secrets.map((secret) => `wrangler secret put ${secret}`)
			: ["wrangler secret put MY_SECRET"]),
		fence,
		"",
		"Local values go in `.dev.vars`, which is gitignored.",
		"",
		"## 🧬 Types",
		"",
		"`worker-configuration.d.ts` is generated from the bindings. Re-run it after every change to `wrangler.jsonc`:",
		"",
		`${fence}bash`,
		runScriptHint(packageManager, "types"),
		fence,
	);
};

export const packageReadme = (answers: PackageAnswers, context: Context) =>
	lines(
		`# 📦 ${context.scope}/${answers.name}`,
		"",
		answers.description,
		"",
		"## 🧩 Shape",
		"",
		"Raw TypeScript, no build step — the consumer's bundler compiles it.",
		"",
		`${fence}bash`,
		`${context.packageManager} add ${context.scope}/${answers.name}`,
		fence,
	);
