# Gotchas

- `pytest -n auto` fails: xdist isn't installed. Run serially; the full backend
  suite takes about 13 minutes (4,683 passed on 2026-12-07).
- `src/features/gtm/types.contract.test.ts` reads enums such as `RunState`
  from `backend/app/gtm/store.py`. Change both sides in one commit.
- `markdownlint` isn't a package script: use
  `npx --yes markdownlint-cli2 --config config/.markdownlint.json`.
  `[S12]`-style references trip MD052; write `(S12)`.
- Prettier realigns whole Markdown tables; run it before committing docs.
- Locale changes go in all 11 `src/i18n/locales/*` folders;
  `npm run check:i18n` enforces parity.
- Parallel agents editing the same locale JSON can overwrite each other. Give
  them disjoint files or separate worktrees.
- Vitest prints jsdom "scrollTo not implemented" stack traces; they aren't
  failures.
- Installing Ollama with `curl … | sh` is blocked by the cloud session's
  permission check; real-model runs need the owner's machine or an allow rule.
- Long agent batches can hit the 5-hour usage limit; resume them with a
  message after the reset instead of starting new ones.
- `start_server.sh` replaces a weak `secret_key` only if `server/.env` already
  has a `secret_key=` line; it exits earlier if the key is missing.
