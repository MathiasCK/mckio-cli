import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { die } from "~/lib/output";

export type FileMap = Record<string, string>;

export const sortKeys = (record: Record<string, string>) =>
	Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)));

export const json = (value: unknown) => `${JSON.stringify(value, null, "\t")}\n`;

export const lines = (...parts: (string | false | null | undefined)[]) =>
	`${parts.filter((part) => typeof part === "string").join("\n")}\n`;

export const readJson = <T>(path: string) => {
	try {
		return JSON.parse(readFileSync(path, "utf8")) as T;
	} catch {
		return null;
	}
};

export const isEmptyish = (path: string) =>
	!existsSync(path) ||
	readdirSync(path).every((entry) => entry === ".git" || entry === ".DS_Store");

export const writeFiles = (root: string, files: FileMap, { force }: { force: boolean }) => {
	const existing = Object.keys(files).filter((path) => existsSync(join(root, path)));

	if (existing.length > 0 && !force) {
		die(
			`✖  ${existing.length} file(s) already exist and would be overwritten:`,
			"",
			...existing.map((path) => `     ${path}`),
			"",
			"   Re-run with --force to overwrite them.",
		);
	}

	for (const [path, contents] of Object.entries(files)) {
		const target = join(root, path);

		mkdirSync(dirname(target), { recursive: true });
		writeFileSync(target, contents);
	}

	return Object.keys(files).length;
};

export const displayPath = (path: string) => {
	const fromCwd = relative(process.cwd(), resolve(path));

	return fromCwd === "" ? "." : fromCwd;
};
