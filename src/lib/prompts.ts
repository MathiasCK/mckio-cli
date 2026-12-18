import type { Option } from "@clack/prompts";
import * as clack from "@clack/prompts";

export const intro = clack.intro;
export const outro = clack.outro;
export const note = clack.note;
export const log = clack.log;
export const spinner = clack.spinner;

/** Ctrl-C at any prompt leaves nothing behind, so it exits rather than unwinding. */
const settled = <T>(value: T | symbol) => {
	if (clack.isCancel(value)) {
		clack.cancel("Cancelled — nothing was written.");
		process.exit(130);
	}

	return value as T;
};

export type Choice<T extends string> = Option<T>;

export type Ask = {
	text: (options: {
		message: string;
		placeholder?: string;
		defaultValue: string;
		validate?: (value: string) => string | undefined;
	}) => Promise<string>;
	confirm: (options: { message: string; defaultValue: boolean }) => Promise<boolean>;
	select: <T extends string>(options: {
		message: string;
		choices: Choice<T>[];
		defaultValue: T;
	}) => Promise<T>;
	multiselect: <T extends string>(options: {
		message: string;
		choices: Choice<T>[];
		defaultValues: T[];
		required?: boolean;
	}) => Promise<T[]>;
};

export const createAsk = ({ yes }: { yes: boolean }): Ask => ({
	text: async ({ message, placeholder, defaultValue, validate }) => {
		if (yes) return defaultValue;

		const answer = settled<string>(
			await clack.text({
				message,
				placeholder: placeholder ?? defaultValue,
				defaultValue,
				validate: validate
					? (input) => validate(input?.trim() ? input.trim() : defaultValue)
					: undefined,
			}),
		);

		return answer.trim() === "" ? defaultValue : answer.trim();
	},

	confirm: async ({ message, defaultValue }) =>
		yes
			? defaultValue
			: settled<boolean>(await clack.confirm({ message, initialValue: defaultValue })),

	select: async ({ message, choices, defaultValue }) =>
		yes
			? defaultValue
			: settled<typeof defaultValue>(
					await clack.select({ message, options: choices, initialValue: defaultValue }),
				),

	multiselect: async ({ message, choices, defaultValues, required = false }) =>
		yes
			? defaultValues
			: settled<typeof defaultValues>(
					await clack.multiselect({
						message,
						options: choices,
						initialValues: defaultValues,
						required,
					}),
				),
});
