export const VERSIONS = {
	bun: "1.2.16",
	pnpm: "12.30.1",
	biome: "2.6.11",
	turbo: "^2.11.17",
	typescript: "^5.9.3",
	node: ">=20",

	next: "^16.5.3",
	react: "^19.3.1",
	reactDom: "^19.3.1",
	typesReact: "^19.3.4",
	typesReactDom: "^19.3.0",
	typesNode: "^26.6.12",

	tailwind: "^4.3.5",
	tailwindPostcss: "^4.3.5",
	twAnimate: "^1.4.0",

	hono: "^5.0.3",
	wrangler: "^4.176.0",
	ofetch: "^1.5.1",
	zod: "^4.6.7",
	envCore: "^0.13.11",

	tanstackQuery: "^5.108.8",
	jotai: "^3.1.0",
	nextThemes: "^0.4.6",
	sonner: "^2.0.8",

	mrpc: "^0.5.0",
	mckioUtils: "^0.4.0",
	mckioNext: "^0.2.0",
	mckioCli: "^0.1.0",
} as const;

export const BIOME_SCHEMA = `https://biomejs.dev/schemas/${VERSIONS.biome}/schema.json`;
