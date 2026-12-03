# Scripted-model end-to-end tests

These tests start the **real Brain** (`python main.py`, started the way the
desktop app starts it) and drive real sessions over its HTTP and SSE API. Only
the model is scripted: a small OpenAI-compatible server on a localhost socket
replays the answers a test gives it. Nothing needs an API key or the network.

What they cover:

| File                    | Scenarios                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `test_single_agent.py`  | answer a question; write a file only after approval; rejected write; malformed tool call refused before it runs          |
| `test_workforce.py`     | classify, plan, confirm the plan, assign to workers, workers write files, closing report                                |
| `test_run_lifecycle.py` | stop mid-run; replay from the journal; resume of a finished run; history after restart; crash, resume and finish        |

## Run

```bash
cd backend
uv run pytest tests/e2e_scripted -p no:cacheprovider
```

About a minute. Each test file shares one Brain process; the restart and crash
tests start their own.

## How it works

- `fake_openai.py`: the scripted model. Route requests with
  `fake.when(match, [replies])` (ordered replies) or `fake.respond(match, fn)`
  (computed from the request). One run makes requests from several agents at
  once (the agent, a title summariser, a planner, workers), so route by what
  the request looks like (`has_tool("write_to_file")`, `no_tools`,
  `last_user_text`), not by arrival order. `fake.unmatched` lists requests no
  rule claimed.
- `brain.py`: starts the Brain in a throw-away `HOME` with the desktop
  capability header, reads `POST /chat` on a thread (`ChatStream`), and has
  helpers for the same calls the UI makes: `decide` (approval card),
  `confirm_plan` (Start button), `restart(kill=True)` (crash), `replay`.
- The Brain keeps a Session's `POST /chat` stream open after `end` so
  follow-ups can reuse it. Tests wait for `end` with `stream.finish()`, which
  then hangs up.

A failing test prints what the Brain logged; the log is `brain.log` under the
test's temp directory (`brain.log_tail()`).

## Model-facing prompts are part of the contract

The workforce test matches phrases in the planner, coordinator and summariser
prompts (for example `"decompose a complex task"`). If a framework upgrade
rewords them, update the matching phrases in `test_workforce.py`; the test
fails with `fake_model.unmatched` pointing at the new wording.
