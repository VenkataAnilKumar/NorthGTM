# Playbooks

Each file here is one GTM playbook, validated by `Playbook` in
`libs/gtm/src/northgtm_gtm/playbooks.py`. The file name must match the
playbook `id`.

A playbook declares:

- `inputs` the person fills in before a run
- `steps`, each run by a named agent and producing declared outputs
- `outputs` and their kinds (`research_brief`, `draft`, `sequence`,
  `battlecard`, `launch_kit`, `pipeline_digest`; `accounts` and `report` are
  declared but no runner writes them)
- `requires`: capabilities the run needs. The Brain checks them against
  what it provides for the run and refuses to start a playbook that needs
  anything missing.
- `uses`: capabilities the run uses when they're provided, and does without
  when they aren't. Values for both:

  | Capability  | Meaning                                                         | Provided to GTM runs          |
  | ----------- | --------------------------------------------------------------- | ----------------------------- |
  | `web_fetch` | Read a public web page by URL with a GET (the `fetch_url` tool) | Always                        |
  | `search`    | Web search (`search_web`); results are not sources              | When a search provider is set |
  | `browser`   | Open a page in a headless browser (`open_in_browser`)           | In the desktop app            |
  | `terminal`  | A terminal                                                      | No                            |
  | `files`     | Local files                                                     | No                            |
  | `crm`       | A CRM connector                                                 | No                            |

  Declare in `requires` only what the playbook can't run without: a playbook
  that requires a capability the host lacks cannot run.

- `send_policy`: always `human_approval`; a playbook cannot skip Review

The Brain lists only valid playbooks. An invalid file is skipped with a
warning in the Brain log, and starting it returns an error naming the problem.

Validate every playbook from `libs/`:

```bash
uv run pytest gtm/tests/test_playbooks.py
```
