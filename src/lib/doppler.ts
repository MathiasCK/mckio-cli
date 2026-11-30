import { exec } from "~/lib/exec";
import { die, indent, info, success } from "~/lib/output";

export const DEFAULT_CONFIG = "prd";

const DOPPLER_METADATA_PREFIX = "DOPPLER_";

const isAuthenticated = async () => (await exec("doppler", ["me", "--json"])).exitCode === 0;

const dieMissingCli = () =>
	die(
		"✖  doppler CLI not found.",
		"",
		"   brew install dopplerhq/cli/doppler",
		"   https://docs.doppler.com/docs/install-cli",
	);

const dieNeedsServiceToken = (commandExample: string) =>
	die(
		"✖  Not logged in to Doppler, and this isn't an interactive terminal.",
		"",
		"   Set a service token instead:",
		`     DOPPLER_TOKEN=dp.st.xxxx ${commandExample}`,
	);

export const ensureAuthenticated = async (commandExample: string) => {
	const installed = await exec("doppler", ["me", "--json"]);

	if (installed.missing) dieMissingCli();

	if (installed.exitCode === 0) return;

	if (!process.stdin.isTTY) dieNeedsServiceToken(commandExample);

	info("Not logged in to Doppler. Launching `doppler login`…\n");

	if ((await exec("doppler", ["login"], { interactive: true })).exitCode !== 0) {
		die("✖  `doppler login` failed or was cancelled.");
	}

	if (!(await isAuthenticated())) {
		die("✖  Still not authenticated after login.");
	}

	success("Logged in.\n");
};

type DownloadOptions = {
	project: string;
	config: string;
	leftUnchanged: string;
};

export const download = async ({ project, config, leftUnchanged }: DownloadOptions) => {
	const secrets = await exec("doppler", [
		"secrets",
		"download",
		"--project",
		project,
		"--config",
		config,
		"--no-file",
		"--format",
		"env",
	]);

	if (secrets.exitCode !== 0) {
		die(`✖  Could not read ${project}/${config} — ${leftUnchanged}.`, "", indent(secrets.stderr));
	}

	if (secrets.stdout.trim() === "") {
		die(`✖  ${project}/${config} returned no secrets — ${leftUnchanged}.`);
	}

	return withoutDopplerMetadataLines(secrets.stdout);
};

const withoutDopplerMetadataLines = (envFile: string) =>
	envFile
		.split("\n")
		.filter((line) => !line.startsWith(DOPPLER_METADATA_PREFIX))
		.join("\n");
