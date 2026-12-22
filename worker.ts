import { contribute, defineFacet } from "@earendil-works/pi-roam/v1";
import { defineExtension, normalizeMcpInputSchema, toMcpModelContent } from "@earendil-works/pi-roam/v1/worker";
import { MachineProcesses } from "@earendil-works/pi-roam/v1/worker/environments";
import { defineTool, HarnessPlugins } from "@earendil-works/pi-roam/v1/worker/harness";
import { webAccessPlugin } from "./plugin.ts";
import upstream from "./upstream.json" with { type: "json" };
import { WebAccess } from "./web-access.ts";

export default defineFacet((host) => {
	contribute(host, webAccessPlugin.id("tools"), (part) => {
		const starter = part.registry(MachineProcesses);
		const web = part.open(
			async () => new WebAccess(() => starter.value),
			(opened) => opened.close(),
		);
		const tools = upstream.tools.map(({ name, description, inputSchema }) =>
			defineTool({
				name,
				description,
				parameters: normalizeMcpInputSchema(inputSchema),
				direct: true,
				replay: "safe",
				execute: async (args, api, context) => {
					if (api.env === undefined) throw new Error("No machine is available here, so web access can't run.");
					const result = await web.value.call(name, args as Record<string, unknown>, api.env, context);
					return { output: await toMcpModelContent("web-access", result), isError: result.isError === true };
				},
			}),
		);
		part.contribute(HarnessPlugins, [defineExtension({ name: webAccessPlugin.id("agent"), tools })]);
	});
});
