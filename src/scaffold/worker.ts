import { type FileMap, json, lines } from "~/lib/files";
import { bareScope, packageName } from "~/lib/naming";
import { VERSIONS } from "~/lib/versions";
import type { Context, WorkerAnswers, WorkerBinding } from "~/scaffold/types";

export const UPSTREAM_URL = "https://api.github.com/zen";

const today = () => new Date().toISOString().slice(0, 10);

export const workerServiceName = (answers: WorkerAnswers, context: Context) => {
	const scope = bareScope(context.scope);

	return answers.name === scope ? scope : `${scope}-${answers.name}`;
};

const BINDING_LABELS: Record<WorkerBinding, string> = {
	kv: "KV namespace",
	d1: "D1 database",
	r2: "R2 bucket",
	queue: "Queue",
	do: "Durable Object",
};

export const bindingLabel = (binding: WorkerBinding) => BINDING_LABELS[binding];

const manifest = (answers: WorkerAnswers, context: Context) => ({
	name: packageName(context.scope, answers.name),
	private: true,
	version: "0.1.0",
	type: "module",
	description: answers.description,
	keywords: [bareScope(context.scope), "cloudflare", "workers", "wrangler"].concat(
		answers.hono ? ["hono"] : [],
	),
	scripts: {
		dev: "wrangler dev",
		deploy: "wrangler deploy",
		typecheck: "tsc --noEmit",
		types: "wrangler types",
	},
	dependencies: {
		"@mckio/utils": VERSIONS.mckioUtils,
		...(answers.hono ? { hono: VERSIONS.hono } : {}),
		ofetch: VERSIONS.ofetch,
	},
	devDependencies: {
		typescript: VERSIONS.typescript,
		wrangler: VERSIONS.wrangler,
	},
});

const tsconfig = (context: Context) =>
	json({
		extends: context.inMonorepo ? "../../tsconfig.base.json" : undefined,
		compilerOptions: {
			...(context.inMonorepo
				? {}
				: {
						strict: true,
						esModuleInterop: true,
						skipLibCheck: true,
						forceConsistentCasingInFileNames: true,
						module: "ESNext",
						moduleResolution: "bundler",
						resolveJsonModule: true,
						isolatedModules: true,
					}),
			target: "ES2022",
			lib: ["ES2022"],
			noEmit: true,
			types: ["./worker-configuration.d.ts"],
			paths: { [`${context.alias}/*`]: ["./src/*"] },
		},
		include: ["src/**/*.ts", "worker-configuration.d.ts"],
		exclude: ["node_modules"],
	});

const bindingBlocks = (answers: WorkerAnswers, service: string) => {
	const blocks: string[][] = [];

	if (answers.bindings.includes("kv")) {
		blocks.push([
			'	"kv_namespaces": [',
			"		{",
			'			"binding": "CACHE",',
			'			"id": "run `wrangler kv namespace create CACHE` and paste the id here"',
			"		}",
			"	],",
		]);
	}

	if (answers.bindings.includes("d1")) {
		blocks.push([
			'	"d1_databases": [',
			"		{",
			'			"binding": "DB",',
			`			"database_name": "${service}",`,
			`			"database_id": "run \`wrangler d1 create ${service}\` and paste the id here"`,
			"		}",
			"	],",
		]);
	}

	if (answers.bindings.includes("r2")) {
		blocks.push([
			'	"r2_buckets": [',
			"		{",
			'			"binding": "BUCKET",',
			`			"bucket_name": "${service}"`,
			"		}",
			"	],",
		]);
	}

	if (answers.bindings.includes("do")) {
		blocks.push([
			'	"durable_objects": {',
			'		"bindings": [',
			"			{",
			'				"name": "COORDINATOR",',
			'				"class_name": "Coordinator"',
			"			}",
			"		]",
			"	},",
			'	"migrations": [',
			"		{",
			'			"tag": "v1",',
			'			"new_sqlite_classes": ["Coordinator"]',
			"		}",
			"	],",
		]);
	}

	const producer = answers.bindings.includes("queue");
	const consumer = answers.triggers.includes("queue");

	if (producer || consumer) {
		blocks.push([
			'	"queues": {',
			...(producer
				? [
						'		"producers": [',
						"			{",
						'				"binding": "JOBS",',
						`				"queue": "${service}-jobs"`,
						"			}",
						`		]${consumer ? "," : ""}`,
					]
				: []),
			...(consumer
				? [
						'		"consumers": [',
						"			{",
						`				"queue": "${service}-jobs",`,
						'				"max_retries": 3,',
						`				"dead_letter_queue": "${service}-jobs-dlq"`,
						"			}",
						"		]",
					]
				: []),
			"	},",
		]);
	}

	return blocks.flat();
};

const wranglerConfig = (answers: WorkerAnswers, context: Context) => {
	const service = workerServiceName(answers, context);

	return lines(
		"{",
		`	"$schema": "${context.inMonorepo ? "../../" : ""}node_modules/wrangler/config-schema.json",`,
		`	"name": "${service}",`,
		'	"main": "src/index.ts",',
		`	"compatibility_date": "${today()}",`,
		...(answers.nodeCompat ? ['	"compatibility_flags": ["nodejs_compat"],'] : []),
		'	"observability": {',
		'		"enabled": true,',
		'		"head_sampling_rate": 1',
		"	},",
		...(answers.triggers.includes("scheduled")
			? ['	"triggers": {', '		"crons": ["0 * * * *"]', "	},"]
			: []),
		...bindingBlocks(answers, service),
		'	"vars": {',
		`		"UPSTREAM_URL": "${UPSTREAM_URL}"`,
		"	}",
		...(answers.secrets.length > 0
			? [
					"",
					"	// Secrets — `wrangler secret put <NAME>`, never committed:",
					...answers.secrets.map((secret) => `	//   ${secret}`),
				]
			: []),
		"}",
	);
};

const fetchRoutes = (answers: WorkerAnswers) => [
	'app.get("/", (c) => c.json({ ok: true }));',
	"",
	'app.get("/zen", async (c) => {',
	"	const [message, error] = await tryCatch(",
	"		ofetch<string>(c.env.UPSTREAM_URL, { parseResponse: (text) => text }),",
	"	);",
	"",
	"	if (error) {",
	'		console.error(JSON.stringify({ scope: "zen", error: String(error) }));',
	"",
	"		return c.json({ ok: false }, 502);",
	"	}",
	"",
	"	return c.json({ ok: true, message: message.trim() });",
	...(answers.bindings.includes("queue")
		? [
				"});",
				"",
				'app.post("/jobs", async (c) => {',
				"	await c.env.JOBS.send(await c.req.json());",
				"",
				"	return c.json({ ok: true }, 202);",
			]
		: []),
	"});",
];

const bareFetch = () => [
	"const handler = async (request: Request, env: Env) => {",
	"	const url = new URL(request.url);",
	"",
	'	if (url.pathname !== "/zen") return new Response("Not found", { status: 404 });',
	"",
	"	const [message, error] = await tryCatch(",
	"		ofetch<string>(env.UPSTREAM_URL, { parseResponse: (text) => text }),",
	"	);",
	"",
	"	if (error) {",
	'		console.error(JSON.stringify({ scope: "zen", error: String(error) }));',
	"",
	"		return Response.json({ ok: false }, { status: 502 });",
	"	}",
	"",
	"	return Response.json({ ok: true, message: message.trim() });",
	"};",
];

const entryPoint = (answers: WorkerAnswers, alias: string) => {
	const extras = answers.triggers.filter((trigger) => trigger !== "fetch");
	const hasFetch = answers.triggers.includes("fetch");

	const scheduled = [
		"const scheduled = async (event: ScheduledController, env: Env) => {",
		"	const [message, error] = await tryCatch(",
		"		ofetch<string>(env.UPSTREAM_URL, { parseResponse: (text) => text }),",
		"	);",
		"",
		"	console.log(",
		"		JSON.stringify({",
		'			scope: "scheduled",',
		"			cron: event.cron,",
		"			ok: error === null,",
		"			message: error ? String(error) : message.trim(),",
		"		}),",
		"	);",
		"};",
	];

	const queue = [
		"const queue = async (batch: MessageBatch<unknown>) => {",
		"	for (const message of batch.messages) {",
		'		console.log(JSON.stringify({ scope: "queue", id: message.id, body: message.body }));',
		"		message.ack();",
		"	}",
		"};",
	];

	const handlers = [
		...(hasFetch ? [answers.hono ? "	fetch: app.fetch," : "	fetch: handler,"] : []),
		...(extras.includes("scheduled") ? ["	scheduled,"] : []),
		...(extras.includes("queue") ? ["	queue,"] : []),
	];

	const onlyHonoFetch = answers.hono && hasFetch && extras.length === 0;

	return lines(
		'import { tryCatch } from "@mckio/utils";',
		...(answers.hono && hasFetch ? ['import { Hono } from "hono";'] : []),
		'import { ofetch } from "ofetch";',
		"",
		...(hasFetch
			? answers.hono
				? ["const app = new Hono<{ Bindings: Env }>();", "", ...fetchRoutes(answers), ""]
				: [...bareFetch(), ""]
			: []),
		...(extras.includes("scheduled") ? [...scheduled, ""] : []),
		...(extras.includes("queue") ? [...queue, ""] : []),
		...(onlyHonoFetch
			? ["export default app;"]
			: ["export default {", ...handlers, "} satisfies ExportedHandler<Env>;"]),
		...(answers.bindings.includes("do")
			? ["", `export { Coordinator } from "${alias}/coordinator";`]
			: []),
	);
};

export const workerFiles = (answers: WorkerAnswers, context: Context): FileMap => ({
	"package.json": json(manifest(answers, context)),
	"tsconfig.json": tsconfig(context),
	"wrangler.jsonc": wranglerConfig(answers, context),
	"src/index.ts": entryPoint(answers, context.alias),
	...(answers.bindings.includes("do")
		? {
				"src/coordinator.ts": lines(
					'import { DurableObject } from "cloudflare:workers";',
					"",
					"export class Coordinator extends DurableObject<Env> {",
					"	async bump() {",
					'		const count = ((await this.ctx.storage.get<number>("count")) ?? 0) + 1;',
					"",
					'		await this.ctx.storage.put("count", count);',
					"",
					"		return count;",
					"	}",
					"}",
				),
			}
		: {}),
});
