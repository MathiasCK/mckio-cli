export type Command = {
	name: string;
	summary: string;
	usage: string[];
	details?: string[];
	run: (argv: string[]) => Promise<void>;
};

const TITLE = "Mathias's command-line chores";

const indentLines = (lines: string[]) => lines.map((line) => (line ? `  ${line}` : ""));

export const renderCommandHelp = (command: Command) =>
	[
		`${command.name} — ${command.summary}`,
		"",
		...indentLines(command.usage),
		...(command.details?.length ? ["", ...indentLines(command.details)] : []),
	].join("\n");

export const renderHelp = (name: string, commands: Command[]) => {
	const longestName = Math.max(...commands.map((command) => command.name.length));

	const listing = commands.map(
		(command) => `  ${command.name.padEnd(longestName)}  ${command.summary}`,
	);

	return [
		`${name} — ${TITLE}`,
		"",
		...indentLines([
			`usage: ${name} <command> [options]`,
			"",
			"commands:",
			...listing,
			"",
			`Run \`${name} <command> --help\` for the options a command takes.`,
		]),
	].join("\n");
};
