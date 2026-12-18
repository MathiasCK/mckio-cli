#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { envPullCommand } from "~/commands/env-pull";
import { newCommand } from "~/commands/new";
import type { Command } from "~/lib/command";
import { renderCommandHelp, renderHelp } from "~/lib/command";
import { die } from "~/lib/output";

const NAME = "mckio";

const HELP_FLAGS = ["--help", "-h"];
const HELP_COMMANDS = ["help", ...HELP_FLAGS];
const VERSION_FLAGS = ["--version", "-v"];

const commands: Command[] = [newCommand, envPullCommand];

/** Read at runtime so the printed version cannot drift from the manifest. */
const readVersion = () => {
	const packageRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
	const manifest = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8")) as {
		version?: string;
	};

	return manifest.version ?? "unknown";
};

const main = async () => {
	const [name, ...rest] = process.argv.slice(2);

	if (name === undefined || HELP_COMMANDS.includes(name)) {
		console.log(renderHelp(NAME, commands));
		return;
	}

	if (VERSION_FLAGS.includes(name)) {
		console.log(readVersion());
		return;
	}

	const command = commands.find((candidate) => candidate.name === name);

	if (!command) {
		die(`✖  Unknown command "${name}".`, "", renderHelp(NAME, commands));
	}

	if (rest.some((arg) => HELP_FLAGS.includes(arg))) {
		console.log(renderCommandHelp(command));
		return;
	}

	await command.run(rest);
};

await main();
