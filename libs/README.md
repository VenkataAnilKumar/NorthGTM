# Shared libraries

Python libraries shared by NorthGTM's services, as described in
[ADR 0001](../docs/architecture/0001-repository-structure.md). They are a
[uv workspace](https://docs.astral.sh/uv/concepts/projects/workspaces/) and
support Python 3.11 and later, so both the local runtime (3.11) and the
platform server (3.12) can use them.

| Package      | Import name          | Purpose                                                                                                                                                                          |
| ------------ | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gtm/`       | `northgtm_gtm`       | GTM domain: accounts, signals, cited evidence, drafts and their checks, the review queue, playbooks                                                                              |
| `engine/`    | `northgtm_engine`    | Agent engine boundary: `AgentRunner`, `AgentSpec`, typed results, `ScriptedRunner` for tests, and `CamelRunner` (extra `camel`). Only this package may import an agent framework |
| `contracts/` | `northgtm_contracts` | JSON Schema for models shared across boundaries, committed in `contracts/schemas/`                                                                                               |

Rules:

- GTM code depends on `northgtm_engine`, never on CAMEL directly.
- Nothing in `northgtm_gtm` sends or writes anywhere: it decides whether a
  draft may go to review, and records review decisions.
- After changing a model in `CONTRACTS`, regenerate and commit the schemas.

## Working on the libraries

```bash
cd libs
uv sync --python 3.11 --extra camel   # --extra camel adds the CAMEL adapter and its tests
uv run pytest
uv run ruff check . && uv run ruff format --check .
uv run northgtm-contracts           # regenerate schemas after a model change
uv run northgtm-contracts --check   # what CI runs
```

`CamelRunner(model_factory, tools)` is the CAMEL adapter: callers inject how
models are built and which tools exist, so the local runtime can pass its own
model configuration. `northgtm_gtm.run_playbook(playbook, inputs, runner, policy=, contact=, now=, icp=, brand_voice=)`
runs the `account-outreach` shape (a research step, then a draft step) through
any `AgentRunner`, checks the draft and returns a `PlaybookRun`. A completed run
holds a _pending_ `ReviewItem`, which may carry failing checks and then cannot
be approved. An engine failure returns a failed run with the failing step and
no review item. The runner never approves or sends. It owns the provenance and
the draft id, so it overwrites what the model wrote there. An opt-in test
(`NORTHGTM_E2E_OLLAMA_URL`) runs the draft step on a local Ollama model.

`backend/` (the local Brain) uses all three libraries through `app/gtm/` (see
the backend README); `server/` does not use them yet. `libs/` and
`content/playbooks` are now listed in `electron-builder.json` `extraResources`
(next to `backend/`, so the `../libs` path sources resolve in the packaged
app), but a desktop build with them has not been tested yet.
