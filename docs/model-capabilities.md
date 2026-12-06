# Model effort capabilities

Status: Reference · Updated: 2026-12-06

Each model declares which thinking-effort values it supports. The Brain checks
the requested effort against that declaration before a Session task starts,
and rejects an effort a registered model doesn't support instead of silently
running it at `medium`.

> This applies to Sessions only. GTM playbook runs don't send a thinking
> effort and aren't checked: `build_model()` in `backend/app/gtm/service.py`
> passes only platform, model, key and URL to CAMEL, so the provider default
> applies.

## Where a model's capability comes from

The first source that applies wins:

1. A provider/model-scoped override in `extra_params.model_capability`.
2. An exact provider/model entry in the catalog. Codex subscription
   authentication skips this and keeps its adapter mapping.
3. The Codex subscription adapter, or the legacy OpenAI/Azure prefix rules.
4. Otherwise the model is unknown.

The built-in catalog is `backend/app/workspace_config/model_capabilities.json`
(loaded by `backend/app/workspace_config/capabilities.py`). Set
`NORTHGTM_MODEL_CAPABILITY_CATALOG` to the path of a complete replacement
catalog; it is not merged with the built-in one. Loading a catalog never calls
a provider.

Entries match `model_platform` and `model_type` after trimming and case
normalization. An Azure deployment alias needs its own entry or override.

| Platform          | Model         | Supported efforts                       | Default  | With tools |
| ----------------- | ------------- | --------------------------------------- | -------- | ---------- |
| `openai`, `azure` | `gpt-6-astra` | `low`, `medium`, `high`, `xhigh`, `max` | `medium` | Responses  |
| `openai`, `azure` | `gpt-6-luna`  | `low`, `medium`, `high`, `xhigh`, `max` | `medium` | Responses  |
| `openai`, `azure` | `gpt-6-sol`   | `low`, `medium`, `high`                 | `medium` | Responses  |

Luna enables reasoning by default, so leaving effort out doesn't make Chat
Completions with tools compatible. See the
[Luna API contract](https://developers.openai.com/api/docs/models/gpt-6-luna).

Legacy prefix rules only infer supported efforts. A requested effort outside
them runs at the nearest supported one (for example `xhigh` at `high`), and
both values are recorded. Codex subscriptions map `max` to `xhigh`. The old
alias `ultra` normalizes to `max` and is never sent to a provider.

> Don't bump the catalog's top-level `revision` when you add an entry. It is
> part of every entry's capability digest, so a bump blocks Resume for every
> interrupted attempt on existing entries.

## Declare a model

```json
{
  "schema_version": 1,
  "revision": "example-catalog-v1",
  "models": [
    {
      "schema_version": 1,
      "revision": "example-deployment-v1",
      "model_platform": "azure",
      "model_type": "example-deployment",
      "supported_efforts": ["low", "medium", "high", "xhigh", "max"],
      "default_effort": "medium",
      "provider_mapping": {
        "low": "low",
        "medium": "medium",
        "high": "high",
        "xhigh": "xhigh",
        "max": "max"
      },
      "transport_parameters": {
        "chat_completions": "reasoning_effort",
        "responses": "reasoning.effort"
      },
      "default_transport": "chat_completions",
      "tools_transport": "responses"
    }
  ]
}
```

Replace the supported values with the deployment's real contract. For a
per-request override, put one object from `models` under
`extra_params.model_capability`; it must match the selected provider and model
and is never forwarded to CAMEL or the provider.

Validation rules:

- Unknown fields are rejected in the catalog and in entries.
- `supported_efforts` are unique, `default_effort` is one of them, and
  `provider_mapping` covers all of them.
- Provider values are `low`, `medium`, `high`, `xhigh` or `max`.
- Every declared transport has a valid parameter name.
- Revisions use letters, digits, `.`, `_` and `-` only.
- Don't put credentials, endpoint URLs or local paths in capability metadata.
  Errors don't echo raw values or the catalog path.

## How effort is checked before a task starts

Admission assumes agents use function tools and pins a compatible transport.
The runtime capability manifest records the source, revision, supported
values, mapping, selected transport and any unknown-model diagnostic.

| Model                    | Requested effort not supported                                                      | Invalid metadata                    |
| ------------------------ | ----------------------------------------------------------------------------------- | ----------------------------------- |
| Registered or overridden | HTTP 422 `unsupported_thinking_effort`                                              | HTTP 422 `invalid_model_capability` |
| Unknown                  | Runs at the provider default; effort recorded, not sent; diagnostic `unknown_model` | HTTP 422 `invalid_model_capability` |

For an unknown model, the stored effective effort stays `medium` as a
compatibility value, and `provider_default` with the diagnostic shows that no
effort was sent. This holds for new tasks, follow-ups, Resume and managed
agent configurations, whether the effort came from the input box, a Session or
Space setting, or a Bundle model profile. The 422 responses come from
`backend/app/controller/chat_controller.py`.

## How effort reaches the provider

At model construction (`backend/app/model/effort.py`,
`resolve_model_effort_config()`), a registered model's admitted effort
overrides conflicting effort fields in the provider configuration, including
`extra_body`, and is written to the selected transport:

| Transport        | Request field      |
| ---------------- | ------------------ |
| Chat Completions | `reasoning_effort` |
| Responses        | `reasoning.effort` |

- Responses-only reasoning options, such as a summary, stay in the `reasoning`
  object and are rejected for Chat Completions.
- Responses requests drop `stream_options`.
- An `extra_body.model` override is rejected, as are conflicting unpinned
  effort values and raw provider values outside a registered model's mapping.
- For an unknown model, an effort you wrote into your own provider
  configuration (`reasoning_effort`, `thinking_effort`, `reasoning.effort`, or
  the same in `extra_body`) is sent as written, without a mapping check.
- A custom agent model resolves its own effort and doesn't inherit the task's.
  Changing its provider, model or endpoint drops an inherited override unless
  the agent supplies its own.

## Resume after a capability change

The capability digest covers the source, provider/model, authentication
source, mappings, transport, metadata and catalog revision. If it changes,
Resume is refused; start a new task.

One exception: an attempt admitted for an unknown model, which sent no effort
of its own, can resume after that model gains a catalog entry. Resume keeps
the pinned provider default. It is allowed only when the new capability comes
from the catalog, the transport is unchanged, and resolving with no catalog
entries reproduces the pinned digest.

## Anthropic strict tools

Some Anthropic Messages-compatible routes reject CAMEL's tool-level `strict`
flag. `backend/app/model/anthropic_tools.py` sends the original request
first. Only when an HTTP 400 names `tools.N.custom.strict` or `tools.N.strict`
as an extra input does it retry once without the top-level `strict` fields,
and it remembers that on the model instance after a successful retry. Tool
schemas, messages, thinking parameters and output schemas are unchanged. It
doesn't retry other errors or errors raised while streaming.

## Run the mock tests

From `backend`, with the backend's Python environment:

```sh
python -B tests/run_isolated.py --fast-test-mode \
  tests/app/workspace_config \
  tests/app/model/test_effort.py \
  tests/app/model/test_anthropic_tools.py \
  tests/app/model/test_model_platform.py \
  tests/app/model/test_codex_subscription_runtime.py \
  tests/app/agent/test_agent_model.py \
  tests/app/agent/test_model_effort_pipeline.py \
  tests/app/run_journal/test_model_capture.py \
  tests/app/run_journal/test_model_invocations.py \
  tests/app/controller/test_model_effort_admission.py \
  tests/app/controller/test_chat_controller.py \
  tests/app/controller/test_run_stream_lifecycle.py \
  tests/app/workspace_bundle/test_workspace_bundle_runtime.py \
  tests/app/component/test_model_validation.py \
  tests/app/controller/test_model_controller.py -q -rs
```

The runner points user state at a temporary directory, disables dotenv and
telemetry, and blocks sockets and DNS in-process; it doesn't sandbox
subprocesses. The pipeline tests use the real CAMEL adapter and OpenAI SDK
with `httpx.MockTransport`. They don't prove a live deployment works.
