export type ParsedArgs = {
	positionals: string[];
	options: Record<string, string>;
	flags: string[];
};

type ParseOptions = {
	expectsValue?: readonly string[];
};

const stripLeadingDashes = (arg: string) => arg.replace(/^-+/, "");

const splitOnFirstEquals = (arg: string) => {
	const [key = "", ...rest] = arg.split("=");

	return { key, inlineValue: rest.length > 0 ? rest.join("=") : undefined };
};

export const parseArgs = (argv: string[], { expectsValue = [] }: ParseOptions = {}): ParsedArgs => {
	const positionals: string[] = [];
	const options: Record<string, string> = {};
	const flags: string[] = [];

	for (let i = 0; i < argv.length; i += 1) {
		const arg = argv[i];

		if (arg === undefined || arg === "--") continue;

		if (!arg.startsWith("-")) {
			positionals.push(arg);
			continue;
		}

		const { key, inlineValue } = splitOnFirstEquals(stripLeadingDashes(arg));

		if (!key) continue;

		if (!expectsValue.includes(key)) {
			flags.push(key);
			continue;
		}

		if (inlineValue === undefined) i += 1;

		const value = inlineValue ?? argv[i];

		if (value !== undefined) options[key] = value;
	}

	return { positionals, options, flags };
};
