import { execFileSync, spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";

process.chdir(new URL("..", import.meta.url).pathname);
const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));

const wanted = process.argv[2] ?? "latest";
const version: string = JSON.parse(
	execFileSync("npm", ["view", `pi-web-access@${wanted}`, "version", "--json"], { encoding: "utf8" }),
);
if (version === readJson("upstream.json").version) {
	console.log(`Already on pi-web-access ${version}`);
	process.exit();
}

const tools = await listTools(version);
writeFileSync("upstream.json", `${JSON.stringify({ version, tools }, null, "\t")}\n`);

const [major, minor, patch] = readJson("plugin.json").version.split(".").map(Number);
const release = `${major}.${minor}.${patch + 1}`;
for (const path of ["plugin.json", "package.json"]) {
	writeFileSync(path, readFileSync(path, "utf8").replace(/"version": "[^"]+"/, `"version": "${release}"`));
}
const changelog = readFileSync("CHANGELOG.md", "utf8");
const entry = `## [${release}]\n\n- Update pi-web-access to [${version}](https://github.com/nicobailon/pi-web-access/releases/tag/v${version}).\n\n`;
writeFileSync("CHANGELOG.md", changelog.replace("## [", () => `${entry}## [`));
console.log(`${release}: pi-web-access ${version}`);

async function listTools(version: string) {
	const server = spawn("npx", ["-y", `pi-web-access@${version}`], {
		stdio: ["pipe", "pipe", "inherit"],
		env: { ...process.env, PI_CODING_AGENT_DIR: "/nonexistent" },
	});
	const send = (message: object) => server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
	send({
		id: 1,
		method: "initialize",
		params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "update", version: "1" } },
	});
	try {
		for await (const line of createInterface({ input: server.stdout })) {
			const { id, result, error } = JSON.parse(line);
			if (error !== undefined) throw new Error(JSON.stringify(error));
			if (id === 1) {
				send({ method: "notifications/initialized" });
				send({ id: 2, method: "tools/list", params: {} });
			}
			if (id === 2) {
				return result.tools.map(({ name, description, inputSchema }: Record<string, unknown>) => ({
					name,
					description,
					inputSchema,
				}));
			}
		}
	} finally {
		server.kill();
	}
	throw new Error(`pi-web-access ${version} exited before listing its tools`);
}
