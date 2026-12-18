import { spawn } from "node:child_process";

const COMMAND_NOT_FOUND = 127;

export type ExecResult = {
	exitCode: number;
	stdout: string;
	stderr: string;
	/** The executable itself was not found, as opposed to running and failing. */
	missing: boolean;
};

type ExecOptions = {
	interactive?: boolean;
	/** Sent over stdin rather than argv, which `ps` exposes to every process. */
	stdin?: string;
	cwd?: string;
};

export const exec = (
	command: string,
	args: string[],
	{ interactive = false, stdin, cwd }: ExecOptions = {},
) =>
	new Promise<ExecResult>((resolve) => {
		const child = spawn(command, args, {
			cwd,
			stdio: interactive ? "inherit" : [stdin === undefined ? "ignore" : "pipe", "pipe", "pipe"],
		});

		if (stdin !== undefined) {
			const ignoreBrokenPipe = () => {};

			child.stdin?.on("error", ignoreBrokenPipe);
			child.stdin?.end(stdin);
		}

		let stdout = "";
		let stderr = "";

		child.stdout?.setEncoding("utf8");
		child.stderr?.setEncoding("utf8");

		child.stdout?.on("data", (chunk: string) => {
			stdout += chunk;
		});

		child.stderr?.on("data", (chunk: string) => {
			stderr += chunk;
		});

		// A missing binary emits `error` and never `close`.
		child.on("error", (error: NodeJS.ErrnoException) => {
			resolve({
				exitCode: COMMAND_NOT_FOUND,
				stdout,
				stderr,
				missing: error.code === "ENOENT",
			});
		});

		child.on("close", (code) => {
			resolve({ exitCode: code ?? 1, stdout, stderr, missing: false });
		});
	});
