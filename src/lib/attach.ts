import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { json, readJson } from "~/lib/files";
import type { Monorepo, RootManifest } from "~/lib/workspace";

type TurboConfig = {
	tasks?: Record<string, unknown>;
};

type AttachOptions = {
	monorepo: Monorepo;
	workspace: string;
	shortcut: string;
	script: string;
	buildOutputs: string[];
	env: string[];
	withTurbo: boolean;
};

const shortcutFor = (monorepo: Monorepo, workspace: string, script: string) =>
	monorepo.packageManager === "npm"
		? `npm run ${script} --workspace ${workspace}`
		: `${monorepo.packageManager} run ${script} --filter=${workspace}`;

export const attachWorkspace = ({
	monorepo,
	workspace,
	shortcut,
	script,
	buildOutputs,
	env,
	withTurbo,
}: AttachOptions) => {
	const manifestPath = join(monorepo.root, "package.json");
	const manifest = readJson<RootManifest>(manifestPath);

	if (manifest) {
		const scripts = manifest.scripts ?? {};

		if (!scripts[shortcut]) {
			manifest.scripts = { ...scripts, [shortcut]: shortcutFor(monorepo, workspace, script) };
			writeFileSync(manifestPath, json(manifest));
		}
	}

	if (!withTurbo || !monorepo.hasTurbo) return;

	const turboPath = join(monorepo.root, "turbo.json");
	const raw = readFileSync(turboPath, "utf8");
	const turbo = readJson<TurboConfig>(turboPath);

	if (!turbo?.tasks || raw.includes(`${workspace}#build`)) return;

	turbo.tasks = {
		...turbo.tasks,
		[`${workspace}#build`]: {
			dependsOn: ["^build"],
			outputs: buildOutputs,
			...(env.length > 0 ? { env } : {}),
		},
		[`${workspace}#dev`]: {
			cache: false,
			persistent: true,
			...(env.length > 0 ? { env } : {}),
		},
	};

	writeFileSync(turboPath, json(turbo));
};
