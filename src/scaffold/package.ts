import { type FileMap, json, lines } from "~/lib/files";
import { packageName } from "~/lib/naming";
import { VERSIONS } from "~/lib/versions";
import type { Context, PackageAnswers } from "~/scaffold/types";

const manifest = (answers: PackageAnswers, context: Context) => ({
	name: packageName(context.scope, answers.name),
	version: "1.0.0",
	private: true,
	description: answers.description,
	type: "module",
	main: "./src/index.ts",
	types: "./src/index.ts",
	module: "./src/index.ts",
	exports: {
		".": {
			types: "./src/index.ts",
			default: "./src/index.ts",
		},
	},
	scripts: { typecheck: "tsc --noEmit" },
	...(answers.zod ? { dependencies: { zod: VERSIONS.zod } } : {}),
	devDependencies: { typescript: VERSIONS.typescript },
});

export const packageFiles = (answers: PackageAnswers, context: Context): FileMap => ({
	"package.json": json(manifest(answers, context)),
	"tsconfig.json": json({
		extends: "../../tsconfig.base.json",
		compilerOptions: {
			target: "ES2022",
			lib: ["ES2022"],
			noEmit: true,
			paths: { [`${context.alias}/*`]: ["./src/*"] },
		},
		include: ["src/**/*.ts"],
		exclude: ["node_modules"],
	}),
	"src/index.ts": answers.zod
		? lines(
				'import { z } from "zod";',
				"",
				"export const zenSchema = z.object({",
				"	message: z.string().min(1),",
				"	source: z.string(),",
				"	ok: z.boolean(),",
				"});",
				"",
				"export type Zen = z.infer<typeof zenSchema>;",
			)
		: lines(
				"export type Zen = {",
				"	message: string;",
				"	source: string;",
				"	ok: boolean;",
				"};",
			),
});
