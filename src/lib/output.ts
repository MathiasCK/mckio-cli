export const info = (message: string) => {
	console.log(`→  ${message}`);
};

export const success = (message: string) => {
	console.log(`✓  ${message}`);
};

/** The `never` annotation is what makes TypeScript narrow after `if (!x) die(…)`. */
export const die: (...lines: string[]) => never = (...lines) => {
	console.error(`\n${lines.join("\n")}\n`);
	process.exit(1);
};

export const indent = (block: string) =>
	block
		.trim()
		.split("\n")
		.map((line) => `   ${line}`)
		.join("\n");
