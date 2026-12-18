import { type FileMap, json, lines } from "~/lib/files";
import { frozenInstall, type PackageManager } from "~/lib/package-manager";
import { BIOME_SCHEMA, VERSIONS } from "~/lib/versions";
import type { RepoAnswers } from "~/scaffold/types";

export const GITIGNORE = lines(
	".DS_Store",
	"",
	"# Dependencies",
	"**/node_modules/",
	"",
	"# Turborepo cache",
	"**/.turbo",
	"",
	"# Build output",
	"**/dist/",
	"**/.next/",
	"**/out/",
	"**/.astro/",
	"",
	"# TypeScript incremental build info",
	"**/*.tsbuildinfo",
	"next-env.d.ts",
	"",
	"# Environment variables",
	"**/.env",
	"**/.env.local",
	"**/.env.*.local",
	"**/.dev.vars",
	"",
	"# Local HTTPS certificates",
	"**/certificates",
	"",
	"# Deploy",
	".vercel",
	"**/.wrangler",
	"",
	".claude/settings.local.json",
);

export const license = (author: string) =>
	lines(
		"MIT License",
		"",
		`Copyright (c) ${new Date().getFullYear()} ${author}`,
		"",
		"Permission is hereby granted, free of charge, to any person obtaining a copy",
		'of this software and associated documentation files (the "Software"), to deal',
		"in the Software without restriction, including without limitation the rights",
		"to use, copy, modify, merge, publish, distribute, sublicense, and/or sell",
		"copies of the Software, and to permit persons to whom the Software is",
		"furnished to do so, subject to the following conditions:",
		"",
		"The above copyright notice and this permission notice shall be included in all",
		"copies or substantial portions of the Software.",
		"",
		'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR',
		"IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,",
		"FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE",
		"AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER",
		"LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,",
		"OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE",
		"SOFTWARE.",
	);

export const TSCONFIG_BASE = json({
	$schema: "https://json.schemastore.org/tsconfig",
	compilerOptions: {
		strict: true,
		esModuleInterop: true,
		skipLibCheck: true,
		forceConsistentCasingInFileNames: true,
		module: "ESNext",
		moduleResolution: "bundler",
		resolveJsonModule: true,
		isolatedModules: true,
	},
});

export const biomeConfig = ({ tailwind }: { tailwind: boolean }) =>
	json({
		$schema: BIOME_SCHEMA,
		vcs: { enabled: true, clientKind: "git", useIgnoreFile: true },
		files: { ignoreUnknown: false, includes: ["**", "!**/worker-configuration.d.ts"] },
		formatter: { enabled: true, indentStyle: "tab" },
		linter: {
			enabled: true,
			rules: {
				preset: "recommended",
				correctness: { noUnusedImports: "warn" },
				suspicious: { noArrayIndexKey: "off" },
				security: { noDangerouslySetInnerHtml: "off" },
			},
		},
		javascript: { formatter: { quoteStyle: "double" } },
		...(tailwind ? { css: { parser: { tailwindDirectives: true } } } : {}),
	});

const VSCODE_SETTINGS = json({
	"editor.formatOnSave": true,
	"editor.codeActionsOnSave": {
		"source.addMissingImports.ts": "explicit",
		"source.removeUnusedImports": "explicit",
		"source.fixAll.biome": "explicit",
	},
	"[typescript]": { "editor.defaultFormatter": "biomejs.biome" },
	"[typescriptreact]": { "editor.defaultFormatter": "biomejs.biome" },
	"[javascript]": { "editor.defaultFormatter": "biomejs.biome" },
	"[javascriptreact]": { "editor.defaultFormatter": "biomejs.biome" },
	"[json]": { "editor.defaultFormatter": "biomejs.biome" },
	"[jsonc]": { "editor.defaultFormatter": "biomejs.biome" },
	"[css]": { "editor.defaultFormatter": "biomejs.biome" },
	"typescript.tsdk": "node_modules/typescript/lib",
	"typescript.enablePromptUseWorkspaceTsdk": true,
	"typescript.preferences.importModuleSpecifier": "non-relative",
	"javascript.preferences.importModuleSpecifier": "non-relative",
	"files.exclude": { "**/.turbo": true },
	"search.exclude": { "**/bun.lock": true, "**/.next": true, "**/dist": true },
	"files.watcherExclude": { "**/.next/**": true, "**/.turbo/**": true },
});

const vscodeExtensions = (packageManager: PackageManager, biome: boolean) =>
	json({
		recommendations: [
			...(biome ? ["biomejs.biome"] : []),
			...(packageManager === "bun" ? ["oven.bun-vscode"] : []),
			"mikestead.dotenv",
			"yoavbls.pretty-ts-errors",
			"usernamehw.errorlens",
			"eamodio.gitlens",
			"github.vscode-pull-request-github",
			"anthropic.claude-code",
		],
		unwantedRecommendations: biome ? ["esbenp.prettier-vscode", "dbaeumer.vscode-eslint"] : [],
	});

const setupSteps = (packageManager: PackageManager) => {
	if (packageManager === "bun") {
		return [
			"      - uses: oven-sh/setup-bun@v2",
			"        with:",
			"          bun-version-file: package.json",
		];
	}

	if (packageManager === "pnpm") {
		return [
			"      - uses: pnpm/action-setup@v4",
			"",
			"      - uses: actions/setup-node@v5",
			"        with:",
			'          node-version: "22"',
			"          cache: pnpm",
		];
	}

	return [
		"      - uses: actions/setup-node@v5",
		"        with:",
		'          node-version: "22"',
		"          cache: npm",
	];
};

export const ciWorkflow = ({
	packageManager,
	biome,
}: {
	packageManager: PackageManager;
	biome: boolean;
}) =>
	lines(
		"name: CI",
		"",
		"on:",
		"  push:",
		"    branches: [main]",
		"  pull_request:",
		"",
		"concurrency:",
		`  group: ci-\${{ github.ref }}`,
		"  cancel-in-progress: true",
		"",
		"jobs:",
		"  verify:",
		`    name: Build, typecheck${biome ? " and lint" : ""}`,
		"    runs-on: ubuntu-latest",
		"    timeout-minutes: 10",
		"",
		"    steps:",
		"      - uses: actions/checkout@v7",
		"",
		...setupSteps(packageManager),
		"",
		"      - name: Install",
		`        run: ${frozenInstall(packageManager)}`,
		"",
		"      - name: Build",
		`        run: ${packageManager} run build`,
		"",
		"      - name: Typecheck",
		`        run: ${packageManager} run typecheck`,
		...(biome ? ["", "      - name: Lint", `        run: ${packageManager} run lint`] : []),
	);

const pinnedPackageManager = (manager: PackageManager) => {
	if (manager === "bun") return `bun@${VERSIONS.bun}`;
	if (manager === "pnpm") return `pnpm@${VERSIONS.pnpm}`;

	return undefined;
};

const rootManifest = (
	answers: RepoAnswers,
	shortcuts: Record<string, string>,
): Record<string, unknown> => ({
	name: answers.name,
	private: true,
	description: answers.description,
	keywords: [
		answers.name,
		"monorepo",
		"turborepo",
		answers.packageManager,
		"workspaces",
		"typescript",
	],
	...(answers.license ? { license: "MIT", author: answers.author } : {}),
	...(answers.packageManager === "pnpm"
		? {}
		: { workspaces: [`${answers.appsDir}/*`, `${answers.packagesDir}/*`] }),
	packageManager: pinnedPackageManager(answers.packageManager),
	engines: { node: VERSIONS.node },
	scripts: {
		build: "turbo run build",
		dev: "turbo run dev",
		typecheck: "turbo run typecheck",
		test: "turbo run test",
		...shortcuts,
		...(answers.biome ? { lint: "biome check .", format: "biome check --write ." } : {}),
	},
	devDependencies: {
		...(answers.biome ? { "@biomejs/biome": VERSIONS.biome } : {}),
		turbo: VERSIONS.turbo,
	},
});

export const rootFiles = (
	answers: RepoAnswers,
	{
		shortcuts,
		turboTasks,
		tailwind,
		emptyDirs,
	}: {
		shortcuts: Record<string, string>;
		turboTasks: Record<string, unknown>;
		tailwind: boolean;
		emptyDirs: string[];
	},
): FileMap => ({
	"package.json": json(rootManifest(answers, shortcuts)),
	"turbo.json": json({
		$schema: "https://turbo.build/schema.json",
		ui: "tui",
		globalDependencies: ["tsconfig.base.json"],
		tasks: {
			build: {
				dependsOn: ["^build"],
				outputs: [".next/**", "!.next/cache/**", "dist/**"],
			},
			dev: { cache: false, persistent: true },
			typecheck: {
				dependsOn: ["^build"],
				inputs: ["$TURBO_DEFAULT$", "!**/*.tsbuildinfo"],
			},
			test: { dependsOn: ["^build"] },
			...turboTasks,
		},
	}),
	"tsconfig.base.json": TSCONFIG_BASE,
	".gitignore": GITIGNORE,
	".vscode/settings.json": VSCODE_SETTINGS,
	".vscode/extensions.json": vscodeExtensions(answers.packageManager, answers.biome),
	...(answers.packageManager === "bun"
		? { "bunfig.toml": lines("[install]", "saveTextLockfile = true") }
		: {}),
	...(answers.packageManager === "pnpm"
		? {
				"pnpm-workspace.yaml": lines(
					"packages:",
					`  - "${answers.appsDir}/*"`,
					`  - "${answers.packagesDir}/*"`,
				),
			}
		: {}),
	...(answers.biome ? { "biome.json": biomeConfig({ tailwind }) } : {}),
	...(answers.license ? { LICENSE: license(answers.author) } : {}),
	...(answers.ci
		? {
				".github/workflows/ci.yml": ciWorkflow({
					packageManager: answers.packageManager,
					biome: answers.biome,
				}),
			}
		: {}),
	...Object.fromEntries(emptyDirs.map((dir) => [`${dir}/.gitkeep`, ""])),
});
