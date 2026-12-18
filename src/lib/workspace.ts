import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { readJson } from "~/lib/files";
import { isPackageManager, LOCKFILES, type PackageManager } from "~/lib/package-manager";

export type Alias = "~" | "@";

export type RootManifest = {
	name?: string;
	workspaces?: string[] | { packages?: string[] };
	packageManager?: string;
	scripts?: Record<string, string>;
	devDependencies?: Record<string, string>;
};

export type Monorepo = {
	root: string;
	scope: string;
	appsDir: string;
	packagesDir: string;
	packageManager: PackageManager;
	alias: Alias;
	hasTurbo: boolean;
	hasBiome: boolean;
};

const globsOf = (manifest: RootManifest) => {
	const workspaces = manifest.workspaces;

	if (Array.isArray(workspaces)) return workspaces;
	if (workspaces && Array.isArray(workspaces.packages)) return workspaces.packages;

	return [];
};

const dirFromGlobs = (globs: string[], fallback: string, hint: RegExp) =>
	globs.find((glob) => hint.test(glob))?.split("/")[0] ?? fallback;

const detectPackageManager = (root: string, manifest: RootManifest): PackageManager => {
	for (const [manager, lockfile] of Object.entries(LOCKFILES)) {
		if (existsSync(join(root, lockfile)) && isPackageManager(manager)) return manager;
	}

	const pinned = manifest.packageManager?.split("@")[0] ?? "";

	return isPackageManager(pinned) ? pinned : "bun";
};

/** Workspace names carry the scope; the root manifest may be bare. */
const detectScope = (root: string, dirs: string[], fallback: string) => {
	for (const dir of dirs) {
		const path = join(root, dir);

		if (!existsSync(path)) continue;

		for (const entry of readdirSync(path)) {
			const name = readJson<{ name?: string }>(join(path, entry, "package.json"))?.name;

			if (name?.startsWith("@")) return name.split("/")[0] ?? fallback;
		}
	}

	return fallback;
};

const detectAlias = (root: string, appsDir: string): Alias => {
	const appsPath = join(root, appsDir);

	if (!existsSync(appsPath)) return "~";

	for (const entry of readdirSync(appsPath)) {
		const paths = readJson<{ compilerOptions?: { paths?: Record<string, string[]> } }>(
			join(appsPath, entry, "tsconfig.json"),
		)?.compilerOptions?.paths;

		if (paths?.["@/*"]) return "@";
		if (paths?.["~/*"]) return "~";
	}

	return "~";
};

export const findMonorepo = (from = process.cwd()): Monorepo | null => {
	let current = from;

	while (true) {
		const manifest = readJson<RootManifest>(join(current, "package.json"));
		const hasPnpmWorkspaces = existsSync(join(current, "pnpm-workspace.yaml"));

		if (manifest && (globsOf(manifest).length > 0 || hasPnpmWorkspaces)) {
			const globs = globsOf(manifest);
			const appsDir = dirFromGlobs(globs, "apps", /^apps\//);
			const packagesDir = dirFromGlobs(globs, "packages", /^packages\//);

			return {
				root: current,
				scope: detectScope(
					current,
					[appsDir, packagesDir],
					`@${(manifest.name ?? "workspace").replace(/^@/, "").split("/")[0]}`,
				),
				appsDir,
				packagesDir,
				packageManager: detectPackageManager(current, manifest),
				alias: detectAlias(current, appsDir),
				hasTurbo: existsSync(join(current, "turbo.json")),
				hasBiome: existsSync(join(current, "biome.json")),
			};
		}

		const parent = dirname(current);

		if (parent === current) return null;

		current = parent;
	}
};
