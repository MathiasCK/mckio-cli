export const PACKAGE_MANAGERS = ["bun", "pnpm", "npm"] as const;

export type PackageManager = (typeof PACKAGE_MANAGERS)[number];

export const isPackageManager = (value: string): value is PackageManager =>
	PACKAGE_MANAGERS.includes(value as PackageManager);

export const LOCKFILES: Record<PackageManager, string> = {
	bun: "bun.lock",
	pnpm: "pnpm-lock.yaml",
	npm: "package-lock.json",
};

export const installCommand = (manager: PackageManager) => [manager, "install"] as const;

export const runCommand = (manager: PackageManager, script: string) => [manager, "run", script];

export const runScriptHint = (manager: PackageManager, script: string) =>
	runCommand(manager, script).join(" ");

export const filterHint = (manager: PackageManager, workspace: string, script: string) =>
	manager === "npm"
		? `npm run ${script} --workspace ${workspace}`
		: `${manager} run ${script} --filter=${workspace}`;

/** npm resolves workspace siblings from the tree, the other two take a protocol. */
export const workspaceRange = (manager: PackageManager) =>
	manager === "npm" ? "*" : "workspace:^";

export const frozenInstall = (manager: PackageManager) =>
	({
		bun: "bun install --frozen-lockfile",
		pnpm: "pnpm install --frozen-lockfile",
		npm: "npm ci",
	})[manager];
