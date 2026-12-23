# Phase 12: MCP server

An outside agent on the same computer (Claude Desktop, Claude Code, Cursor)
reads a Space's GTM records and starts runs in NorthGTM over MCP. Plan:
[phase-12.md](../../docs/07-implementation/phases/phase-12.md).

- Picked by the owner 2026-12-22 over cost per run, enrichment providers and
  reviewer from sign-in.
- Owner answers 2026-12-22: read + start runs (no approve, reject, edit,
  delete, save to drafts); local Streamable HTTP URL on 127.0.0.1 with a
  token, Settings section off by default; only ticked Spaces; contacts in
  full, emails included; model selected in the app when the run starts;
  daily run limit (default 20, 1 to 500); runs marked "Started by an MCP
  agent"; call log of the newest 500 calls, no returned data.
- `mcp` 1.27.0 (MIT) is already in backend/uv.lock through camel-ai,
  mcp-server-fetch and mcp-simple-arxiv; FastMCP has streamable_http_app.
- Requirements X-1 to X-13 written and reviewed 2026-12-22: fixed MCP port
  (Brain port moves 5001-5050), Host/Origin check, model and search from the
  app (Brain has no channel to ask it yet), settings per signed-in account.
  Waiting for owner approval.
- Requirements approved by the owner 2026-12-22.
- Design written and reviewed 2026-12-22: Settings > GTM > MCP server page
  (switch, address and port, token, Spaces, daily limit, call log); "Started
  by an MCP agent." meta line; 14 tools (9 read, 5 start) with word-for-word
  errors. Waiting for owner approval.
- Design approved by the owner 2026-12-22.
- Architecture: ADR 0014 written 2026-12-22. MCP on a second uvicorn server
  in the Brain (port 5100 default; capture_signals no-op), bearer token
  SHA-256, app pushes runtime (account digest, active Spaces, model, search)
  every 30 s, lapses at 90 s. Spike in scratchpad mcp-spike/spike.py passed.
  Waiting for owner approval.
- Architecture approved by the owner 2026-12-22.
- Built 2026-12-22. Brain: mcp_store.py, mcp_server.py, gtm_mcp_controller.py,
  gtm_mcp_tools.py (tools call the /gtm handlers); test_mcp.py 21 tests.
  App (subagent): GtmMcpSettings, GtmMcpRuntime, StartedByAgentLine, 46
  strings. Call log has campaign_id. Signed out: server keeps answering 403.
  Next: test stage (real app with the mcp client, themes, zoom, keyboard, de).
- Tested 2026-12-22 in the real app with the mcp client: connect, 14 tools,
  brief, research to Review (8 min, qwen2.5 3B), limit, port, restart 503.
  Fixes: invalid input logged and short; call log fits at 200%; focus to
  Copy after Create token. Owner check 10: Claude Code connects. Next: review.
- Reviewed 2026-12-22: 9 findings, 8 fixed with tests, 1 needed no change
  (phase plan section 6). A campaign start that matches more accounts than
  counted is refused; only refused starts are given back to the daily limit.
  Fixes not checked in the running app.
- Accepted by the owner 2026-12-22.
- Docs step 2026-12-23: guide connecting-agents.md, mcp-server-reference.md,
  API reference, troubleshooting MCP problems, security, release notes,
  catalogue, PRD FR-19, US-39. Claude Desktop needs `mcp-remote` (its
  connectors open from Anthropic's servers). Cursor's config wasn't checked,
  so the guide gives generic settings.
