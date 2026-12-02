# Playbooks

Each file here is one GTM playbook, validated by `Playbook` in
`libs/gtm/src/northgtm_gtm/playbooks.py`. The file name must match the
playbook `id`.

A playbook declares:

- `inputs` the person fills in before a run
- `steps`, each run by a named agent and producing declared outputs
- `outputs` and their kinds (`accounts`, `research_brief`, `draft`, `report`)
- `requires`: capabilities the run needs (`browser`, `search`, `terminal`,
  `files`, `crm`)
- `send_policy`: always `human_approval`; a playbook cannot skip Review

Validate every playbook from `libs/`:

```bash
uv run pytest gtm/tests/test_playbooks.py
```
