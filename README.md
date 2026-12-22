# Web access

A Pi Roam plugin that gives agents [pi-web-access](https://github.com/nicobailon/pi-web-access)'s `web_search`, `fetch_content`, `get_search_content`, and `source_check` tools.

The first call in a session starts pi-web-access's MCP server on the machine the agent works on, as that machine's user. The plugin passes calls through to it.

## Install

The machines your agents work on need Node.js 22.19 or later with `npx`.

On the **Plugins** page, choose **Add plugin** and enter `https://github.com/fu5ha/pi-roam-web-access`.

## Configure

Each machine uses its own [pi-web-access config](https://github.com/nicobailon/pi-web-access#configuration) and defaults. Without a config, searches use Exa and need no API key.

Put `web-search.json` in `$XDG_CONFIG_HOME/pi/` if the machine sets `XDG_CONFIG_HOME`, or in `~/.pi/agent/` if it doesn't. Start a new session to pick up a change.

## Update pi-web-access

A GitHub workflow checks npm every day. When pi-web-access has a new release, the workflow pins it in `upstream.json` with its tool definitions, checks the plugin, and pushes a new patch version to `main`. Pi Roam then offers the update on the **Plugins** page.

To update by hand, run `npm run update`, or `npm run update -- <version>` for a specific version.
