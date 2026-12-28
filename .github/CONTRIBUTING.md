# Contributing

Bug reports, questions and pull requests are welcome. NorthGTM is maintained
by a small team, so open an issue before you write code: it saves you from
building something that can't be merged.

## Report a bug or ask a question

Open a [GitHub issue](https://github.com/VenkataAnilKumar/NorthGTM/issues/new/choose)
with the version, your operating system, what you did and what happened.
Remove API keys, contact details and prospect data from logs and screenshots.

Report security problems privately, as [SECURITY.md](./SECURITY.md) describes.

## Set up

Follow [run from source](../docs/guides/getting-started.md#run-from-source): it covers the
local server, `.env.development` and the desktop app.

## Make a change

1. Link the pull request to the issue where the change was agreed.
2. Read [AGENTS.md](../AGENTS.md) before changing anything a user sees; it
   names the design and wording rules. For docs, read the
   [writing rules](../docs/writing-rules.md).
3. Add or update a test that fails without your change.
4. Run the checks for the parts you touched:

   | Part    | Commands                                                                                                               |
   | ------- | ---------------------------------------------------------------------------------------------------------------------- |
   | App     | `npm run type-check`, `npm run lint`, `npm run check:i18n`, `npm run check:boundaries`, `npm test`                     |
   | Brain   | in `backend/`: `uv run pytest`, `uv run ruff check`, `uv run lint-imports`                                             |
   | Library | in `libs/`: `uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .`, `uv run lint-imports`              |
   | Server  | in `server/`: `uv sync --extra dev`, `uv run pytest`                                                                   |
   | Docs    | `npx prettier --check "docs/**/*.md"`, `npx --yes markdownlint-cli2 --config config/.markdownlint.json "docs/**/*.md"` |

5. In the pull request, say what you ran and what you didn't. For a visible
   change, add a screenshot.

After changing a `pyproject.toml`, run `uv lock` in that folder. After
changing `package.json`, commit `package-lock.json` too.

## What won't be merged

- Anything that sends messages without a person approving them.
- A new paid or closed-source dependency.
- Generated code or text nobody has read, run and tested.

Contributions are licensed under the [Apache License 2.0](../LICENSE).
