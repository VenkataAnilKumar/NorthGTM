# Troubleshooting

Status: Draft · Updated: 2026-12-06

This guide lists common problems with GTM research and review, what causes
them, and how to fix them. Each entry starts with what you see in the app. A
short FAQ follows. If your problem isn't here, see
[Getting started](./getting-started.md) to check your setup.

## Research doesn't start

### "Set up a model under Settings → Models first"

**What you see:** the Research account dialog shows "Set up a model under
Settings → Models first. Cloud and subscription models aren’t available for GTM
yet."

**Cause:** GTM found no valid model of your own. Models offered through a
NorthGTM account (cloud credits or subscriptions) don't count for GTM.

**Fix:**

1. Open **Settings**, then **Models**.
2. Set up a provider with your own API key, or a local model such as Ollama.
   See [Getting started](./getting-started.md#5-set-up-a-model).
3. Select **Save** and make sure it saves without "Validate failed".
4. Start the research again.

### "Validate failed" when saving a model

**Cause:** NorthGTM checks that the model answers and can call tools before it
saves. The endpoint is wrong, the server is not running, the key is wrong, or
the model doesn't support tool calls.

**Fix:**

- For Ollama, check that `ollama serve` is running and that the model type
  matches a name from `ollama list`. The endpoint is normally
  `http://localhost:11434/v1`.
- For a cloud provider, check the API key and model type.
- Try a model that supports tool calling.

### "Research didn’t start" with a reason

**Cause:** the Brain refused the request. Common reasons are a missing required
input, an unknown model platform, or the playbook not being found.

The reason is the Brain's own message, shortened, for example
"inputs.company_domain: Field required". If the Brain sent no readable message,
you see the HTTP status, for example "HTTP 503 Service Unavailable".

**Fix:** read the reason. For "unknown playbook", see
[Playbooks folder not found](#playbooks-folder-not-found). For a model
platform error, edit the model under **Settings → Models** and save it again.

## Runs fail or get stuck

### Local model returns invalid output

**What you see:** the run is **Failed**, "Stopped at research" or "Stopped at
draft", with a reason such as "returned output that is not a valid
ResearchBrief: 3 error(s)".

**Cause:** the model's answer didn't match the format NorthGTM requires. Small
local models do this more often.

**Fix:**

- Use a larger or more capable model. Small models (tested with `qwen2.5:3b`)
  can finish runs but are less reliable.
- Start the research again. Model output varies, so a second run may succeed.
- See [model capabilities](../model-capabilities.md) for how thinking
  effort is set for each model.

### "Produced no answer (iteration limit … may have been reached)"

**Cause:** the agent made its maximum number of model calls in one step without
returning an answer. For GTM research and draft steps the limit is 20 by
default.

**Fix:** start the research again, or use a more capable model. A model that
keeps fetching pages without concluding often hits this limit. To allow more
model calls per GTM step, set `NORTHGTM_GTM_MAX_ITERATIONS` to a positive
whole number in the Brain's environment and restart the Brain:

```bash
export NORTHGTM_GTM_MAX_ITERATIONS=40
```

A value that is not a positive whole number is ignored: the Brain logs a
warning and uses 20.

`NORTHGTM_AGENT_MAX_ITERATIONS` doesn't change this limit. It sets the cap for
agents in Sessions (200 model calls per step by default).

### Run stays on Researching

**Cause:** a slow model, a slow website, or a Brain that stopped.

**Fix:**

1. Wait a few minutes. Large models and local models can be slow, and each page
   fetch can take up to 20 seconds.
2. Check that the Brain is running. See [Backend not running](#backend-not-running).
3. If the Brain was restarted, the run is marked **Failed** with "interrupted
   by a Brain restart" the next time it starts. Start the research again.

There is no button to cancel a GTM run yet.

### "Research is about account …, expected …"

**Cause:** the model wrote its brief about a different domain than the one you
entered, for example `www.example.com` instead of `example.com`, or a parent
company.

**Fix:** start the research again. If it repeats, use a more capable model.

### "Unexpected error: …"

**Cause:** something outside the run failed, most often the model provider:
the endpoint is unreachable, the key is wrong, or you hit a rate limit.

**Fix:** check the model under **Settings → Models**, check the provider's
status, and try again.

## Review problems

### Approve is disabled

**Cause:** one of two things. The card tells you which.

- "Approval is blocked until these checks pass" followed by check names: at
  least one check failed. You can't approve a draft with a failed check, and
  there is no override.
- "Enter your name to approve or reject.": **Reviewing as** is empty.

**Fix:**

- For a failed check, reject the draft with a reason and research again. See
  [Draft checks](./reviewing-drafts.md#draft-checks) for what each check needs.
- If **Recipient not human-owned** failed, the contact is VP or C-level. This
  check always fails for them today. Write to that person yourself.
- For a missing name, enter it in **Reviewing as** at the top of Review.

### "Couldn’t record the decision" (409 error)

**Cause:** the Brain refused the decision with a conflict (HTTP 409). Either:

- the draft was already approved or rejected, for example from another window;
  or
- a check failed, so the draft can't be approved.

**Fix:** wait for the queue to refresh (up to 10 seconds) or switch filters to
see the draft's current state. Decisions are final, so a decided draft can't be
decided again.

### Reject draft is disabled

**Cause:** **Reason for rejecting** or **Reviewing as** is empty.

**Fix:** enter both.

## Connection problems

### Backend not running

**What you see:** "Couldn’t load accounts" or "Couldn’t load review items" with
a network error, or the GTM screens stay empty.

**Cause:** the Brain (`backend/`) or the local platform server (`server/`) is
not running.

**Fix:**

- **Desktop app:** the app starts the Brain itself. Quit and reopen NorthGTM.
  The first start after install can take several minutes.
- **Web app:** start the Brain yourself:

  ```bash
  cd backend
  uv run uvicorn main:api --port 5001
  ```

  If `uv run` hangs, see the [backend README](../../backend/README.md).

- **Platform server:** check it is running with `docker ps`. You should see
  `northgtm_api` and `northgtm_postgres`. Start them with
  `docker compose start` in `server/`. Model settings come from this server,
  so GTM can't find your model without it.

### GTM doesn't load in the web app

**What you see:** "Couldn’t load accounts" with a message that includes
"Control API authentication is not configured".

**Cause:** the Brain only accepts GTM requests from the desktop app or from an
authenticated user. A Brain started on its own, for the web app, has no
authentication set up, and there is no setting for it yet.

**Fix:** use the desktop app (`npm run dev`) for GTM work.

### Playbooks folder not found

**What you see:** "Research didn’t start" with a message that includes
`unknown playbook 'account-outreach'`.

**Cause:** the Brain loads playbooks from `content/playbooks/` in the
repository. It can't find the folder, for example because it runs from a
different location.

**Fix:** set `NORTHGTM_PLAYBOOKS_DIR` to the full path of the folder, then
restart the Brain:

```bash
export NORTHGTM_PLAYBOOKS_DIR=/path/to/NorthGTM/content/playbooks
```

If you edited `account-outreach.yaml`, check it is still valid. An invalid
playbook file is left out of the list (the Brain log shows
`skipping invalid GTM playbook` with the reason), and starting it returns
`playbook '<id>' is invalid: …`. From `libs/`, run:

```bash
uv run pytest gtm/tests/test_playbooks.py
```

## FAQ

### Does NorthGTM send emails?

No. Approving a draft records your decision only. Sending through a connected
mailbox is **Planned**, and even then nothing will be sent without approval.

### Can I edit a draft before approving it?

Not yet. Editing is **Planned**. Reject the draft and research again, or copy
it and edit it in your own mail client.

### Can I undo a decision?

No. Decisions are final.

### Why can't I approve drafts to VPs or executives?

By default, contacts at VP and above are reserved for human-written mail, so
the **Recipient not human-owned** check fails. Changing this per Space is
**Planned**.

### Why are my accounts and drafts the same in every Space?

GTM runs, accounts and review items are not tied to a Space yet. Scoping them
to the active Space is **Planned**.

### Can the agent search the web or use my CRM?

Not yet. The agent can open web pages by address only. Search, the browser
tool and CRM connections are **Planned**.

### Where is my data?

GTM runs and decisions are in `~/.northgtm/gtm.sqlite3`. See
[Security and privacy](./security-and-privacy.md).

### Which model should I use?

Any model you can set up under **Settings → Models** with your own key, or a
local model, that supports tool calls. GTM uses the model marked **Set as
default** when it is valid, otherwise the first valid model in the list. Larger models produce fewer failed runs
and fewer unsourced claims.
