import { type FileMap, json, lines, sortKeys } from "~/lib/files";
import { packageName } from "~/lib/naming";
import { VERSIONS } from "~/lib/versions";
import type { Context, NextAnswers } from "~/scaffold/types";

export const ZEN_URL = "https://api.github.com/zen";

export const NEXT_ENV_VARS = ["ZEN_URL", "NEXT_PUBLIC_SITE_URL"];

const dependencies = (answers: NextAnswers) => ({
	"@mckio/next": VERSIONS.mckioNext,
	"@mckio/utils": VERSIONS.mckioUtils,
	...(answers.mrpc ? { "@mrpc/core": VERSIONS.mrpc } : {}),
	"@t3-oss/env-core": VERSIONS.envCore,
	...(answers.providers.includes("query")
		? { "@tanstack/react-query": VERSIONS.tanstackQuery }
		: {}),
	...(answers.shadcn
		? {
				"class-variance-authority": "^0.7.1",
				clsx: "^2.1.1",
				"lucide-react": "^0.563.0",
				"tailwind-merge": "^3.4.1",
			}
		: {}),
	...(answers.providers.includes("jotai") ? { jotai: VERSIONS.jotai } : {}),
	next: VERSIONS.next,
	...(answers.providers.includes("theme") ? { "next-themes": VERSIONS.nextThemes } : {}),
	ofetch: VERSIONS.ofetch,
	react: VERSIONS.react,
	"react-dom": VERSIONS.reactDom,
	...(answers.providers.includes("toaster") ? { sonner: VERSIONS.sonner } : {}),
	...(answers.styling === "tailwind" ? { "tw-animate-css": VERSIONS.twAnimate } : {}),
	zod: VERSIONS.zod,
});

const devDependencies = (answers: NextAnswers) => ({
	...(answers.doppler ? { "@mckio/cli": VERSIONS.mckioCli } : {}),
	"@types/node": VERSIONS.typesNode,
	"@types/react": VERSIONS.typesReact,
	"@types/react-dom": VERSIONS.typesReactDom,
	...(answers.styling === "tailwind"
		? {
				"@tailwindcss/postcss": VERSIONS.tailwindPostcss,
				tailwindcss: VERSIONS.tailwind,
			}
		: {}),
	typescript: VERSIONS.typescript,
});

const manifest = (answers: NextAnswers, context: Context) => ({
	name: packageName(context.scope, answers.name),
	private: true,
	version: "0.0.0",
	type: "module",
	description: answers.description,
	...(answers.mrpc
		? {
				imports: {
					"#rpc": {
						types: "./src/data/rpc.client.ts",
						"react-server": "./src/data/rpc.server.ts",
						import: "./src/data/rpc.client.ts",
					},
				},
			}
		: {}),
	scripts: {
		dev: answers.https
			? "NODE_TLS_REJECT_UNAUTHORIZED=0 next dev --experimental-https"
			: "next dev",
		build: "next build",
		start: "next start",
		typecheck: "next typegen && tsc --noEmit",
		...(answers.doppler
			? {
					"env:pull": `mckio env:pull --doppler-project=${answers.doppler} --out .env.local`,
				}
			: {}),
	},
	dependencies: sortKeys(dependencies(answers)),
	devDependencies: sortKeys(devDependencies(answers)),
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
			lib: ["dom", "dom.iterable", "ES2022"],
			allowJs: true,
			noEmit: true,
			jsx: "preserve",
			incremental: true,
			noUnusedLocals: true,
			noUnusedParameters: true,
			noFallthroughCasesInSwitch: true,
			plugins: [{ name: "next" }],
			paths: { [`${context.alias}/*`]: ["./src/*"] },
		},
		include: [
			"next-env.d.ts",
			"**/*.ts",
			"**/*.tsx",
			".next/types/**/*.ts",
			".next/dev/types/**/*.ts",
		],
		exclude: ["node_modules"],
	});

const nextConfig = (answers: NextAnswers, context: Context) => {
	const redirect =
		answers.locales.length > 0
			? [
					"	redirects: async () => [",
					"		{",
					'			source: "/",',
					`			destination: "/${answers.locales[0]}",`,
					"			permanent: false,",
					"		},",
					"	],",
				]
			: [];

	return lines(
		context.inMonorepo ? 'import { fileURLToPath } from "node:url";' : null,
		'import type { NextConfig } from "next";',
		"",
		"const nextConfig: NextConfig = {",
		context.inMonorepo
			? '	outputFileTracingRoot: fileURLToPath(new URL("../../", import.meta.url)),'
			: null,
		...redirect,
		"};",
		"",
		"export default nextConfig;",
	);
};

const envFile = () =>
	lines(
		'import { createEnv } from "@t3-oss/env-core";',
		'import { z } from "zod";',
		"",
		"export const env = createEnv({",
		"	server: {",
		"		ZEN_URL: z",
		"			.url()",
		`			.default("${ZEN_URL}")`,
		'			.describe("Upstream the home page reads its one line of zen from"),',
		"	},",
		'	clientPrefix: "NEXT_PUBLIC_",',
		"	client: {",
		"		NEXT_PUBLIC_SITE_URL: z",
		"			.url()",
		'			.default("http://localhost:3000")',
		'			.describe("Public origin of this app, used to build canonical URLs"),',
		"	},",
		"	runtimeEnv: {",
		"		ZEN_URL: process.env.ZEN_URL,",
		"		NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,",
		"	},",
		"	emptyStringAsUndefined: true,",
		"});",
	);

const seoFile = (answers: NextAnswers, context: Context) => {
	const locales = answers.locales.length > 0 ? answers.locales : ["en"];

	return lines(
		'import { createSeo } from "@mckio/next/seo";',
		`import { env } from "${context.alias}/lib/env";`,
		"",
		"export const seo = createSeo({",
		"	baseUrl: env.NEXT_PUBLIC_SITE_URL,",
		`	siteName: "${answers.siteName}",`,
		`	locales: [${locales.map((locale) => `"${locale}"`).join(", ")}],`,
		`	defaultLocale: "${locales[0]}",`,
		`	titleTemplate: "%s · ${answers.siteName}",`,
		`	index: ${answers.indexable},`,
		"});",
	);
};

const sessionFile = () =>
	lines(
		'import { tryCatch } from "@mckio/utils";',
		'import { cookies } from "next/headers";',
		'import { z } from "zod";',
		"",
		'const SESSION_COOKIE = "session";',
		"",
		"const sessionSchema = z.object({",
		"	user: z.object({",
		"		id: z.string().min(1),",
		"		name: z.string().min(1),",
		"	}),",
		"});",
		"",
		"export type Session = z.infer<typeof sessionSchema>;",
		"",
		"export const getSession = async () => {",
		"	const store = await cookies();",
		"	const raw = store.get(SESSION_COOKIE)?.value;",
		"",
		"	if (!raw) return null;",
		"",
		"	const [session, error] = await tryCatch(() => sessionSchema.parse(JSON.parse(raw)));",
		"",
		"	return error ? null : session;",
		"};",
		"",
		'export type SessionUser = Session["user"];',
	);

const zenApi = (answers: NextAnswers, context: Context) =>
	answers.mrpc
		? lines(
				'import type { AsyncReturnType } from "@mckio/utils";',
				'import { rpc } from "#rpc";',
				"",
				"export const getZen = () => rpc.zen.get();",
				"",
				"export type Zen = AsyncReturnType<typeof getZen>;",
			)
		: lines(
				'import { type AsyncReturnType, tryCatch } from "@mckio/utils";',
				'import { ofetch } from "ofetch";',
				`import { env } from "${context.alias}/lib/env";`,
				"",
				'const FALLBACK = "The upstream was unreachable, and the page rendered anyway.";',
				"",
				"export const getZen = async () => {",
				"	const [message, error] = await tryCatch(",
				"		ofetch<string>(env.ZEN_URL, { parseResponse: (text) => text }),",
				"	);",
				"",
				"	return {",
				"		message: error ? FALLBACK : message.trim(),",
				'		source: error ? "fallback" : env.ZEN_URL,',
				"		ok: error === null,",
				"	};",
				"};",
				"",
				"export type Zen = AsyncReturnType<typeof getZen>;",
			);

const zenCard = (answers: NextAnswers, context: Context) => {
	const tailwind = answers.styling === "tailwind";

	const classes = {
		card: tailwind
			? "flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900"
			: "zen-card",
		label: tailwind
			? "text-xs font-medium uppercase tracking-widest text-neutral-500"
			: "zen-label",
		message: tailwind ? "text-xl font-semibold tracking-tight" : "zen-message",
		source: tailwind ? "text-sm text-neutral-500" : "zen-source",
		skeleton: tailwind
			? "h-32 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900"
			: "zen-card zen-card-skeleton",
	};

	return lines(
		`import type { Zen } from "${context.alias}/features/zen/api";`,
		"",
		"export type ZenCardProps = {",
		"	zen: Zen;",
		"};",
		"",
		"export const ZenCard = ({ zen }: ZenCardProps) => (",
		`	<article className="${classes.card}">`,
		`		<p className="${classes.label}">${answers.mrpc ? "via @mrpc/core" : "via ofetch + tryCatch"}</p>`,
		`		<p className="${classes.message}">{zen.message}</p>`,
		`		<p className="${classes.source}">{zen.ok ? zen.source : "fallback"}</p>`,
		"	</article>",
		");",
		"",
		"export const ZenCardSkeleton = () => (",
		`	<div aria-hidden className="${classes.skeleton}" />`,
		");",
	);
};

const zenBarrel = (context: Context) =>
	lines(
		`export { getZen, type Zen } from "${context.alias}/features/zen/api";`,
		`export { ZenCard, ZenCardSkeleton } from "${context.alias}/features/zen/components/zen-card";`,
	);

const homePage = (answers: NextAnswers, context: Context) => {
	const localized = answers.locales.length > 0;
	const locale = localized ? answers.locales[0] : "en";
	const tailwind = answers.styling === "tailwind";

	return lines(
		'import { Suspense } from "react";',
		`import { getZen, ZenCard, ZenCardSkeleton } from "${context.alias}/features/zen";`,
		`import { seo } from "${context.alias}/lib/seo";`,
		"",
		"export const generateHomePageMetadata = () =>",
		"	seo.buildMetadata({",
		`		title: "${answers.siteName}",`,
		`		description: "${answers.description}",`,
		`		locale: "${locale}",`,
		'		pathname: "/",',
		"	});",
		"",
		"export const HomePageSkeleton = () => (",
		`	<main className="${tailwind ? "mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-6 p-6" : "home"}">`,
		"		<ZenCardSkeleton />",
		"	</main>",
		");",
		"",
		"const UnsuspendedHomePage = async () => {",
		"	const zen = await getZen();",
		"",
		"	return (",
		`		<main className="${tailwind ? "mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-6 p-6" : "home"}">`,
		`			<h1 className="${tailwind ? "text-3xl font-bold tracking-tight" : "home-title"}">${answers.siteName}</h1>`,
		"			<ZenCard zen={zen} />",
		"		</main>",
		"	);",
		"};",
		"",
		"export const HomePage: typeof UnsuspendedHomePage = async () => (",
		"	<Suspense fallback={<HomePageSkeleton />}>",
		"		<UnsuspendedHomePage />",
		"	</Suspense>",
		");",
	);
};

const pageReexport = (context: Context) =>
	lines(
		"export {",
		"	HomePage as default,",
		"	generateHomePageMetadata as generateMetadata,",
		`} from "${context.alias}/components/pages/home-page";`,
	);

const tab = (depth: number) => "\t".repeat(depth);

const wrapJsx = (tags: { open: string; close: string }[], inner: string, depth: number) => [
	...tags.map((tag, index) => `${tab(depth + index)}${tag.open}`),
	`${tab(depth + tags.length)}${inner}`,
	...tags.map((tag, index) => `${tab(depth + index)}${tag.close}`).reverse(),
];

const providersFile = (answers: NextAnswers) => {
	const { providers } = answers;
	const query = providers.includes("query");

	const tags = [
		...(query
			? [
					{
						open: "<QueryClientProvider client={queryClient}>",
						close: "</QueryClientProvider>",
					},
				]
			: []),
		...(providers.includes("theme")
			? [
					{
						open: '<ThemeProvider attribute="class" defaultTheme="system" enableSystem>',
						close: "</ThemeProvider>",
					},
				]
			: []),
		...(providers.includes("jotai")
			? [{ open: "<JotaiProvider>", close: "</JotaiProvider>" }]
			: []),
	];

	return lines(
		'"use client";',
		"",
		...(query ? ['import { QueryClient, QueryClientProvider } from "@tanstack/react-query";'] : []),
		...(providers.includes("jotai") ? ['import { Provider as JotaiProvider } from "jotai";'] : []),
		...(providers.includes("theme") ? ['import { ThemeProvider } from "next-themes";'] : []),
		'import type { PropsWithChildren } from "react";',
		...(query ? ['import { useState } from "react";'] : []),
		"",
		"export const Providers = ({ children }: PropsWithChildren) => {",
		...(query
			? [
					"	const [queryClient] = useState(",
					"		() =>",
					"			new QueryClient({",
					"				defaultOptions: {",
					"					queries: { staleTime: 30_000, refetchOnWindowFocus: false },",
					"				},",
					"			}),",
					"	);",
					"",
				]
			: []),
		"	return (",
		...wrapJsx(tags, "{children}", 2),
		"	);",
		"};",
	);
};

const layoutFile = (answers: NextAnswers, context: Context) => {
	const localized = answers.locales.length > 0;
	const route = localized ? "/[locale]" : "/";
	const hasProviders = answers.providers.length > 0;
	const toaster = answers.providers.includes("toaster");
	const asyncLayout = localized || answers.auth;

	const children = hasProviders ? "<Providers>{children}</Providers>" : "{children}";

	return lines(
		`import "${context.alias}/app/globals.css";`,
		...(toaster ? ['import { Toaster } from "sonner";'] : []),
		...(hasProviders ? [`import { Providers } from "${context.alias}/app/providers";`] : []),
		...(localized ? [`import { LOCALES } from "${context.alias}/i18n/config";`] : []),
		"",
		...(localized
			? ["export const generateStaticParams = () => LOCALES.map((locale) => ({ locale }));", ""]
			: []),
		`const RootLayout = ${asyncLayout ? "async " : ""}({ children${localized ? ", params" : ""} }: LayoutProps<"${route}">) => {`,
		...(localized ? ["	const { locale } = await params;", ""] : []),
		"	return (",
		`		<html lang=${localized ? "{locale}" : '"en"'} suppressHydrationWarning>`,
		"			<body>",
		`				${children}`,
		...(toaster ? ['				<Toaster richColors position="top-center" />'] : []),
		"			</body>",
		"		</html>",
		"	);",
		"};",
		"",
		"export default RootLayout;",
	);
};

const i18nConfig = (answers: NextAnswers) =>
	lines(
		`export const LOCALES = [${answers.locales.map((locale) => `"${locale}"`).join(", ")}] as const;`,
		"",
		"export type Locale = (typeof LOCALES)[number];",
		"",
		`export const DEFAULT_LOCALE: Locale = "${answers.locales[0]}";`,
		"",
		"export const isLocale = (value: string): value is Locale =>",
		"	LOCALES.includes(value as Locale);",
	);

const FONT_STACK =
	"-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Helvetica Neue', sans-serif";

const tailwindCss = lines(
	'@import "tailwindcss";',
	'@import "tw-animate-css";',
	"",
	"@custom-variant dark (&:where(.dark, .dark *));",
	"",
	"@theme {",
	`	--font-sans: ${FONT_STACK};`,
	"}",
	"",
	"body {",
	"	-webkit-font-smoothing: antialiased;",
	"	-moz-osx-font-smoothing: grayscale;",
	"}",
);

const plainCss = lines(
	"* {",
	"	margin: 0;",
	"	padding: 0;",
	"	box-sizing: border-box;",
	"}",
	"",
	"body {",
	`	font-family: ${FONT_STACK};`,
	"	background: #fafafa;",
	"	color: #171717;",
	"	line-height: 1.5;",
	"	-webkit-font-smoothing: antialiased;",
	"	-moz-osx-font-smoothing: grayscale;",
	"}",
	"",
	".home {",
	"	display: flex;",
	"	flex-direction: column;",
	"	justify-content: center;",
	"	gap: 24px;",
	"	min-height: 100dvh;",
	"	max-width: 680px;",
	"	margin: 0 auto;",
	"	padding: 24px 16px;",
	"",
	"	@media (min-width: 640px) {",
	"		padding: 48px 24px;",
	"	}",
	"}",
	"",
	".home-title {",
	"	font-size: 2em;",
	"	font-weight: 700;",
	"	letter-spacing: -0.04em;",
	"}",
	"",
	".zen-card {",
	"	display: flex;",
	"	flex-direction: column;",
	"	gap: 12px;",
	"	padding: 24px;",
	"	background: white;",
	"	border: 1px solid #e5e5e5;",
	"	border-radius: 12px;",
	"	box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);",
	"	transition: all 0.15s ease;",
	"",
	"	&:hover {",
	"		border-color: #d4d4d4;",
	"	}",
	"}",
	"",
	".zen-card-skeleton {",
	"	min-height: 128px;",
	"	background: #f5f5f5;",
	"}",
	"",
	".zen-label {",
	"	font-size: 0.75em;",
	"	font-weight: 500;",
	"	letter-spacing: 0.1em;",
	"	text-transform: uppercase;",
	"	color: #a3a3a3;",
	"}",
	"",
	".zen-message {",
	"	font-size: 1.25em;",
	"	font-weight: 600;",
	"	letter-spacing: -0.02em;",
	"}",
	"",
	".zen-source {",
	"	font-size: 0.875em;",
	"	color: #737373;",
	"}",
);

const dataFiles = (answers: NextAnswers, context: Context): FileMap => {
	const alias = context.alias;
	const procedure = answers.auth ? "authedProcedure" : "publicProcedure";

	return {
		"src/data/procedures.ts": lines(
			answers.auth
				? 'import { init, RPCError } from "@mrpc/core";'
				: 'import { init } from "@mrpc/core";',
			...(answers.auth ? [`import type { Session } from "${alias}/lib/session";`] : []),
			"",
			"export type Context = {",
			`	session: ${answers.auth ? "Session | null" : "null"};`,
			"};",
			"",
			"const base = init<Context>();",
			"",
			"export const publicProcedure = base;",
			...(answers.auth
				? [
						"",
						"export const authedProcedure = base.use(({ context, next }) => {",
						'	if (!context.session) throw new RPCError("UNAUTHORIZED");',
						"",
						"	return next();",
						"});",
					]
				: []),
		),
		"src/data/routes/zen.router.ts": lines(
			'import { tryCatch } from "@mckio/utils";',
			'import { RPCError } from "@mrpc/core";',
			'import { ofetch } from "ofetch";',
			`import { ${procedure} } from "${alias}/data/procedures";`,
			`import { env } from "${alias}/lib/env";`,
			"",
			"export const zenRouter = {",
			`	get: ${procedure}.handler(async () => {`,
			"		const [message, error] = await tryCatch(",
			"			ofetch<string>(env.ZEN_URL, { parseResponse: (text) => text }),",
			"		);",
			"",
			"		if (error) {",
			'			throw new RPCError("INTERNAL_SERVER_ERROR", {',
			'				message: "The upstream was unreachable.",',
			"				cause: error,",
			"			});",
			"		}",
			"",
			"		return { message: message.trim(), source: env.ZEN_URL, ok: true };",
			"	}),",
			"};",
		),
		"src/data/routes/index.ts": lines(
			`import { zenRouter } from "${alias}/data/routes/zen.router";`,
			"",
			"export const appRouter = {",
			"	zen: zenRouter,",
			"};",
			"",
			"export type AppRouter = typeof appRouter;",
		),
		"src/data/rpc.server.ts": lines(
			'import type { RouterClient } from "@mrpc/core";',
			'import { createCaller } from "@mrpc/core/server";',
			`import { type AppRouter, appRouter } from "${alias}/data/routes";`,
			...(answers.auth ? [`import { getSession } from "${alias}/lib/session";`] : []),
			"",
			"export const rpc: RouterClient<AppRouter> = createCaller(appRouter, {",
			answers.auth
				? "	context: async () => ({ session: await getSession() }),"
				: "	context: () => ({ session: null }),",
			"});",
		),
		"src/data/rpc.client.ts": lines(
			'import type { RouterClient } from "@mrpc/core";',
			'import { createClient } from "@mrpc/core/client";',
			`import type { AppRouter } from "${alias}/data/routes";`,
			"",
			"export const rpc: RouterClient<AppRouter> = createClient<AppRouter>({",
			'	url: "/api/rpc",',
			"});",
		),
		"src/app/api/rpc/[[...rest]]/route.ts": lines(
			'import { createFetchHandler } from "@mrpc/core/server";',
			`import { appRouter } from "${alias}/data/routes";`,
			...(answers.auth ? [`import { getSession } from "${alias}/lib/session";`] : []),
			"",
			"export const POST = createFetchHandler(appRouter, {",
			'	prefix: "/api/rpc",',
			answers.auth
				? "	context: async () => ({ session: await getSession() }),"
				: "	context: () => ({ session: null }),",
			'	onError: (error) => console.error(JSON.stringify({ scope: "rpc", error: String(error) })),',
			"});",
		),
	};
};

export const nextAppFiles = (answers: NextAnswers, context: Context): FileMap => {
	const alias = context.alias;
	const localized = answers.locales.length > 0;
	const appDir = localized ? "src/app/[locale]" : "src/app";
	const tailwind = answers.styling === "tailwind";

	return {
		"package.json": json(manifest(answers, context)),
		"tsconfig.json": tsconfig(context),
		"next.config.ts": nextConfig(answers, context),
		[`${appDir}/layout.tsx`]: layoutFile(answers, context),
		[`${appDir}/page.tsx`]: pageReexport(context),
		"src/app/globals.css": tailwind ? tailwindCss : plainCss,
		"src/components/pages/home-page.tsx": homePage(answers, context),
		"src/features/zen/api.ts": zenApi(answers, context),
		"src/features/zen/components/zen-card.tsx": zenCard(answers, context),
		"src/features/zen/index.ts": zenBarrel(context),
		"src/lib/env.ts": envFile(),
		"src/lib/seo.ts": seoFile(answers, context),
		...(answers.providers.length > 0 ? { "src/app/providers.tsx": providersFile(answers) } : {}),
		...(answers.auth ? { "src/lib/session.ts": sessionFile() } : {}),
		...(localized ? { "src/i18n/config.ts": i18nConfig(answers) } : {}),
		...(answers.indexable
			? {
					"src/app/sitemap.ts": lines(
						`import { seo } from "${alias}/lib/seo";`,
						"",
						'const sitemap = () => seo.buildSitemap([{ path: "/", priority: 1 }]);',
						"",
						"export default sitemap;",
					),
					"src/app/robots.ts": lines(
						`import { seo } from "${alias}/lib/seo";`,
						"",
						"const robots = () => seo.buildRobots();",
						"",
						"export default robots;",
					),
				}
			: {}),
		...(tailwind
			? {
					"postcss.config.mjs": lines(
						"const config = {",
						"	plugins: {",
						'		"@tailwindcss/postcss": {},',
						"	},",
						"};",
						"",
						"export default config;",
					),
				}
			: {}),
		...(answers.shadcn
			? {
					"components.json": json({
						$schema: "https://ui.shadcn.com/schema.json",
						style: "new-york",
						rsc: true,
						tsx: true,
						tailwind: {
							config: "",
							css: "src/app/globals.css",
							baseColor: "neutral",
							cssVariables: true,
						},
						iconLibrary: "lucide",
						aliases: {
							components: `${alias}/components`,
							ui: `${alias}/components/ui`,
							lib: `${alias}/lib`,
							hooks: `${alias}/hooks`,
							utils: `${alias}/lib/utils`,
						},
					}),
					"src/lib/utils.ts": lines(
						'import { type ClassValue, clsx } from "clsx";',
						'import { twMerge } from "tailwind-merge";',
						"",
						"export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));",
					),
				}
			: {}),
		...(answers.mrpc ? dataFiles(answers, context) : {}),
	};
};
