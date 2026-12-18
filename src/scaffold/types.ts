import type { PackageManager } from "~/lib/package-manager";
import type { Alias } from "~/lib/workspace";

export type RepoAnswers = {
	name: string;
	description: string;
	scope: string;
	packageManager: PackageManager;
	appsDir: string;
	packagesDir: string;
	alias: Alias;
	biome: boolean;
	ci: boolean;
	license: boolean;
	author: string;
	readmes: boolean;
	git: boolean;
	install: boolean;
	workspaces: WorkspaceKind[];
};

export type WorkspaceKind = "next" | "worker" | "package";

export type Styling = "tailwind" | "css";

export type NextProvider = "theme" | "query" | "jotai" | "toaster";

export type NextAnswers = {
	name: string;
	description: string;
	styling: Styling;
	shadcn: boolean;
	providers: NextProvider[];
	mrpc: boolean;
	auth: boolean;
	locales: string[];
	indexable: boolean;
	siteName: string;
	https: boolean;
	doppler: string | null;
};

export type WorkerTrigger = "fetch" | "scheduled" | "queue";

export type WorkerBinding = "kv" | "d1" | "r2" | "queue" | "do";

export type WorkerAnswers = {
	name: string;
	description: string;
	hono: boolean;
	triggers: WorkerTrigger[];
	bindings: WorkerBinding[];
	nodeCompat: boolean;
	secrets: string[];
};

export type PackageAnswers = {
	name: string;
	description: string;
	zod: boolean;
};

/** Everything a workspace generator needs that it does not own itself. */
export type Context = {
	scope: string;
	alias: Alias;
	packageManager: PackageManager;
	appsDir: string;
	packagesDir: string;
	author: string;
	inMonorepo: boolean;
};
