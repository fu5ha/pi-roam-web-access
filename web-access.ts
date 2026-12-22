import type { Context } from "@earendil-works/pi-roam/v1";
import { type ExecutionEnv, McpClient, PipeTransport } from "@earendil-works/pi-roam/v1/worker";
import type { MachineProcessStarter } from "@earendil-works/pi-roam/v1/worker/environments";
import manifest from "./plugin.json" with { type: "json" };
import upstream from "./upstream.json" with { type: "json" };

// SSH sessions on atomic Fedora don't get Homebrew's PATH.
const LAUNCH = 'PATH="$PATH:/home/linuxbrew/.linuxbrew/bin" exec npx -y "pi-web-access@$1"';
const ARGV = ["sh", "-c", LAUNCH, "web-access", upstream.version];

/** One pi-web-access server per machine: `get_search_content` reads results the same server fetched earlier. */
export class WebAccess {
	readonly #starter: () => MachineProcessStarter;
	readonly #clients = new Map<string, Promise<McpClient>>();

	constructor(starter: () => MachineProcessStarter) {
		this.#starter = starter;
	}

	async call(tool: string, args: Record<string, unknown>, env: ExecutionEnv, context: Context) {
		const client = await this.#client(env, context);
		const signal = context.abortSignal;
		return client.callTool(tool, args, { timeoutMs: 180_000, ...(signal === undefined ? {} : { signal }) });
	}

	async close(): Promise<void> {
		const clients = [...this.#clients.values()];
		this.#clients.clear();
		await Promise.allSettled(clients.map(async (client) => (await client).close()));
	}

	#client(env: ExecutionEnv, context: Context): Promise<McpClient> {
		const running = this.#clients.get(env.id);
		if (running !== undefined) return running;
		const forget = () => {
			if (this.#clients.get(env.id) === starting) this.#clients.delete(env.id);
		};
		const starting = this.#start(env, context, forget);
		this.#clients.set(env.id, starting);
		starting.catch(forget);
		return starting;
	}

	async #start(env: ExecutionEnv, context: Context, closed: () => void): Promise<McpClient> {
		const transport = new PipeTransport({
			open: (handlers) => this.#starter().start(env, { argv: ARGV, ...handlers }, context),
		});
		const client = new McpClient({ name: "pi-roam-web-access", version: manifest.version, connectTimeoutMs: 120_000 });
		client.onClose(closed);
		try {
			await client.connect(transport);
		} catch (error) {
			await client.close();
			throw new Error(`pi-web-access didn't start on this machine: ${transport.stderr.trim() || String(error)}`);
		}
		return client;
	}
}
