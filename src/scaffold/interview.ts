import { isValidName, kebab, titleCase } from "~/lib/naming";
import type { PackageManager } from "~/lib/package-manager";
import type { Ask } from "~/lib/prompts";
import type { Alias } from "~/lib/workspace";
import type {
	NextAnswers,
	NextProvider,
	PackageAnswers,
	RepoAnswers,
	Styling,
	WorkerAnswers,
	WorkerBinding,
	WorkerTrigger,
	WorkspaceKind,
} from "~/scaffold/types";

const askName = (ask: Ask, message: string, defaultValue: string) =>
	ask.text({ message, defaultValue, validate: isValidName });

export const askAlias = (ask: Ask, defaultValue: Alias) =>
	ask.select<Alias>({
		message: "Import alias for each workspace's src/",
		defaultValue,
		choices: [
			{ value: "~", label: "~/*", hint: "the house default" },
			{ value: "@", label: "@/*" },
		],
	});

export const askPackageManager = (ask: Ask, defaultValue: PackageManager) =>
	ask.select<PackageManager>({
		message: "Package manager",
		defaultValue,
		choices: [
			{ value: "bun", label: "Bun", hint: "text lockfile, bunfig.toml" },
			{ value: "pnpm", label: "pnpm", hint: "pnpm-workspace.yaml" },
			{ value: "npm", label: "npm" },
		],
	});

export const askRepo = async (ask: Ask, name: string): Promise<RepoAnswers> => {
	const description = await ask.text({
		message: "One sentence — what is this repo?",
		defaultValue: `${titleCase(name)}, a Turborepo monorepo.`,
	});

	const scope = await ask.text({
		message: "Workspace scope",
		defaultValue: `@${name}`,
		validate: (value) => isValidName(value.replace(/^@/, "")),
	});

	const packageManager = await askPackageManager(ask, "bun");

	const houseDirs = await ask.confirm({
		message: "Use apps/ and packages/ for the workspace folders?",
		defaultValue: true,
	});

	const appsDir = houseDirs ? "apps" : await askName(ask, "Folder for apps", "apps");
	const packagesDir = houseDirs
		? "packages"
		: await askName(ask, "Folder for shared packages", "packages");

	const alias = await askAlias(ask, "~");

	const workspaces = await ask.multiselect<WorkspaceKind>({
		message: "Which workspaces should exist to start?",
		defaultValues: ["next"],
		choices: [
			{ value: "next", label: "Next.js app", hint: "App Router" },
			{ value: "worker", label: "Cloudflare Worker", hint: "Hono" },
			{ value: "package", label: "Shared package", hint: "raw .ts, no build step" },
		],
	});

	const biome = await ask.confirm({
		message: "Biome for formatting and linting?",
		defaultValue: true,
	});

	const ci = await ask.confirm({
		message: "GitHub Actions CI — build, typecheck and lint?",
		defaultValue: true,
	});

	const license = await ask.confirm({ message: "MIT licence?", defaultValue: true });

	const author = license
		? await ask.text({ message: "Copyright holder", defaultValue: "Mathias Kolberg" })
		: "";

	const readmes = await ask.confirm({
		message: "READMEs — root plus one per workspace?",
		defaultValue: true,
	});

	const git = await ask.confirm({
		message: "Run `git init`? The first commit stays yours.",
		defaultValue: true,
	});

	const install = await ask.confirm({
		message: `Run \`${packageManager} install\` when the files are written?`,
		defaultValue: true,
	});

	return {
		name,
		description,
		scope: scope.startsWith("@") ? scope : `@${scope}`,
		packageManager,
		appsDir,
		packagesDir,
		alias,
		biome,
		ci,
		license,
		author,
		readmes,
		git,
		install,
		workspaces,
	};
};

const splitList = (value: string) =>
	value
		.split(/[,\s]+/)
		.map((part) => part.trim())
		.filter(Boolean);

export const askNext = async (
	ask: Ask,
	{ name, scope }: { name: string; scope: string },
): Promise<NextAnswers> => {
	const siteName = await ask.text({
		message: "Site name — it shows up in titles and metadata",
		defaultValue: titleCase(name === "web" ? scope.replace(/^@/, "") : name),
	});

	const description = await ask.text({
		message: "One sentence — what does this app do?",
		defaultValue: `The ${name} app.`,
	});

	const styling = await ask.select<Styling>({
		message: "Styling",
		defaultValue: "tailwind",
		choices: [
			{ value: "tailwind", label: "Tailwind v4", hint: "configured in CSS, no config file" },
			{ value: "css", label: "Plain CSS", hint: "native nesting, mobile-first" },
		],
	});

	const shadcn =
		styling === "tailwind"
			? await ask.confirm({ message: "shadcn/ui on top?", defaultValue: true })
			: false;

	const mrpc = await ask.confirm({
		message: "@mrpc/core data layer? End-to-end typed RPC, one type over two transports.",
		defaultValue: true,
	});

	const auth = await ask.confirm({
		message: "A session seam — getSession() plus an authedProcedure?",
		defaultValue: false,
	});

	const providers = await ask.multiselect<NextProvider>({
		message: "Client providers",
		defaultValues: ["theme", "toaster", ...(mrpc ? (["query"] as NextProvider[]) : [])],
		choices: [
			{ value: "theme", label: "next-themes", hint: "dark mode" },
			{ value: "query", label: "TanStack Query" },
			{ value: "jotai", label: "Jotai" },
			{ value: "toaster", label: "Sonner toaster" },
		],
	});

	const localized = await ask.confirm({
		message: "Localized — a [locale] segment and hreflang alternates?",
		defaultValue: false,
	});

	const locales = localized
		? splitList(
				await ask.text({
					message: "Locales, default first",
					defaultValue: "en, no",
				}),
			)
		: [];

	const indexable = await ask.confirm({
		message: "Public site? Yes adds sitemap.ts, robots.ts and index: true.",
		defaultValue: false,
	});

	const https = await ask.confirm({
		message: "HTTPS in dev? Matches production cookies and OAuth callbacks.",
		defaultValue: true,
	});

	const wantsDoppler = await ask.confirm({
		message: "Pull secrets from Doppler with `mckio env:pull`?",
		defaultValue: false,
	});

	const doppler = wantsDoppler
		? await ask.text({
				message: "Doppler project",
				defaultValue: kebab(scope.replace(/^@/, "")),
			})
		: null;

	return {
		name,
		description,
		siteName,
		styling,
		shadcn,
		providers,
		mrpc,
		auth,
		locales,
		indexable,
		https,
		doppler,
	};
};

export const askWorker = async (ask: Ask, { name }: { name: string }): Promise<WorkerAnswers> => {
	const description = await ask.text({
		message: "One sentence — what does it do and who calls it?",
		defaultValue: `The ${name} Worker.`,
	});

	const hono = await ask.confirm({
		message: "Route with Hono? No means a bare fetch handler.",
		defaultValue: true,
	});

	const triggers = await ask.multiselect<WorkerTrigger>({
		message: "Triggers",
		defaultValues: ["fetch"],
		required: true,
		choices: [
			{ value: "fetch", label: "fetch", hint: "HTTP requests" },
			{ value: "scheduled", label: "scheduled", hint: "cron" },
			{ value: "queue", label: "queue", hint: "consumer with a DLQ" },
		],
	});

	const bindings = await ask.multiselect<WorkerBinding>({
		message: "Bindings",
		defaultValues: [],
		choices: [
			{ value: "kv", label: "KV namespace" },
			{ value: "d1", label: "D1 database" },
			{ value: "r2", label: "R2 bucket" },
			{ value: "queue", label: "Queue producer" },
			{ value: "do", label: "Durable Object" },
		],
	});

	const nodeCompat = await ask.confirm({
		message: "nodejs_compat? Only if something needs a Node built-in.",
		defaultValue: false,
	});

	const wantsSecrets = await ask.confirm({
		message: "Document any secrets in wrangler.jsonc?",
		defaultValue: false,
	});

	const secrets = wantsSecrets
		? splitList(
				await ask.text({
					message: "Secret names",
					defaultValue: "WORKER_SECRET",
				}),
			)
		: [];

	return { name, description, hono, triggers, bindings, nodeCompat, secrets };
};

export const askPackage = async (ask: Ask, { name }: { name: string }): Promise<PackageAnswers> => {
	const description = await ask.text({
		message: "One sentence — what is shared?",
		defaultValue: "Types and schemas shared across workspaces.",
	});

	const zod = await ask.confirm({
		message: "Zod schemas inside it?",
		defaultValue: true,
	});

	return { name, description, zod };
};

export const askWorkspaceName = askName;
