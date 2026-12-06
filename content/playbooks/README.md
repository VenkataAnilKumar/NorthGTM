# Playbooks

Each file here is one GTM playbook, validated by `Playbook` in
`libs/gtm/src/northgtm_gtm/playbooks.py`. The file name must match the
playbook `id`.

A playbook declares:

- `inputs` the person fills in before a run
- `steps`, each run by a named agent and producing declared outputs
- `outputs` and their kinds (`accounts`, `research_brief`, `draft`, `report`)
- `requires`: capabilities the run needs. The runner checks them against
  what the host really provides and refuses to start a playbook that needs
  anything missing. Values:

  | Capability  | Meaning                                                         | Provided to GTM runs today |
  | ----------- | --------------------------------------------------------------- | -------------------------- |
  | `web_fetch` | Read a public web page by URL with a GET (the `fetch_url` tool) | Yes                        |
  | `browser`   | An interactive browser                                          | No                         |
  | `search`    | A web search tool                                               | No                         |
  | `terminal`  | A terminal                                                      | No                         |
  | `files`     | Local files                                                     | No                         |
  | `crm`       | A CRM connector                                                 | No                         |

  Declare only what the playbook really uses: a playbook that lists a
  capability the host lacks cannot run.

- `send_policy`: always `human_approval`; a playbook cannot skip Review

The Brain lists only valid playbooks. An invalid file is skipped with a
warning in the Brain log, and starting it returns an error naming the problem.

Validate every playbook from `libs/`:

```bash
uv run pytest gtm/tests/test_playbooks.py
```
