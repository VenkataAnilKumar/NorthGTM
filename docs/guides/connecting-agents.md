# Connect an agent over MCP

Let an agent on your computer, such as Claude Code or Claude Desktop, read
your GTM records and start runs. NorthGTM runs an MCP server for it. The
drafts it asks for go to **Review**, where a person decides.

Desktop app only. The server answers only while NorthGTM is open and you're
signed in, and only to programs on this computer. It's off by default.

## What an agent can do

| It can                                                                                            | It can't                                                                     |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| List accounts, read briefs, runs, drafts, checks, campaigns and deal exports, and search a Space  | Approve, reject or edit a draft, save it to a drafts folder or send anything |
| Read contacts imported from HubSpot, with their names, titles and emails                          | Import or delete records, or change settings                                 |
| Start account research, a sequence, a battlecard, a launch kit, a pipeline digest, a campaign run | Cancel or pause a run, make a campaign or load deals                         |

> What the agent reads goes to the agent's own model provider. That includes
> contact emails, which NorthGTM's research never sends to a model. Tick only
> the Spaces you're willing to share.

## Turn on the MCP server

1. Open **Settings** and, under **GTM**, select **MCP server**.
2. Turn on **Turn on MCP server**. **Status** shows "Agents can connect."
3. Under **Token**, select **Create token**, then **Copy**. NorthGTM shows a
   token once; if you lose it, select **New token**.
4. Under **Spaces agents can use**, tick the Spaces the agent may use. None is
   ticked at first.

The address is `http://127.0.0.1:5100/mcp`. If another program uses port 5100,
enter another **Port**, from 1024 to 65535, and select **Save**. Use the new
address in your agent too.

These settings belong to the account you're signed in with.

## Connect Claude Code

In a terminal, run this with your token in place of `TOKEN`:

```bash
claude mcp add --scope user --transport http northgtm http://127.0.0.1:5100/mcp --header "Authorization: Bearer TOKEN"
```

`--scope user` makes NorthGTM available in every folder. To check it, run
`claude mcp list`; it shows `northgtm` as **Connected**.

## Connect Claude Desktop

Claude Desktop's custom connectors are opened from Anthropic's servers, which
can't reach your computer. Use the open-source `mcp-remote` program, which
runs on your computer and passes calls on. It needs
[Node.js](https://nodejs.org).

1. Open Claude Desktop's configuration file:
   - macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - Windows: `%APPDATA%\Claude\claude_desktop_config.json`
   - Linux: `~/.config/Claude/claude_desktop_config.json`
2. Add NorthGTM, with your token in place of `TOKEN`:

   ```json
   {
     "mcpServers": {
       "northgtm": {
         "command": "npx",
         "args": [
           "-y",
           "mcp-remote",
           "http://127.0.0.1:5100/mcp",
           "--header",
           "Authorization:${AUTH_HEADER}"
         ],
         "env": { "AUTH_HEADER": "Bearer TOKEN" }
       }
     }
   }
   ```

3. Quit and reopen Claude Desktop.

## Connect another agent

Add an MCP server that uses Streamable HTTP, with the address
`http://127.0.0.1:5100/mcp` and the header `Authorization: Bearer TOKEN`. For
an agent that can only start a command, use `mcp-remote` as for Claude
Desktop.

## Ask for research

Ask in your own words, for example: "In my Fintech EU Space, research
acme.example with NorthGTM for a RevOps lead and tell me when the draft is in
Review."

- A run uses the model and search selected in NorthGTM when it starts. With
  no model, nothing starts.
- The limits in NorthGTM apply: at most 2 runs research at once, and a
  campaign run leaves one of them free.
- Runs, and their drafts in **Review**, say "Started by an MCP agent."

Check these drafts as you check any other: see
[Review and approve drafts](reviewing-drafts.md).

## Set a daily limit

Under **Daily limit**, set **Runs per day** from 1 to 500 and select **Save**.
It starts at 20. A campaign run counts each account it starts, and one that
needs more runs than are left today doesn't start. The count goes back to 0 at
midnight on this computer.

## See what an agent did

**Calls** lists the newest 500 calls: when, which tool, which Space and the
result. A refused call shows the reason the agent was given. **Open run** opens
the run a call started. What the agent read isn't kept.

## Stop an agent

- To stop every agent, turn off **Turn on MCP server**. Your token, port,
  Spaces and limit are kept.
- To stop agents that use the current token, select **New token**, then
  **Replace token**. Give the new token to the agents you keep.
- To take a Space away, untick it.

Runs already started go on. Cancel them in NorthGTM.

If an agent can't connect, see
[MCP problems](troubleshooting.md#mcp-problems). For every tool and its
inputs, see the [MCP server reference](../06-technical/mcp-server-reference.md).
