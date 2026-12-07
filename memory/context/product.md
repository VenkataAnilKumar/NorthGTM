# Product context

## What it is

For founders and small B2B sales teams who research and write their own
outreach, NorthGTM is a local-first GTM agent platform that researches an
account, cites a source for every claim, and blocks any draft a person hasn't
approved. Unlike AI SDRs and data platforms, it enforces evidence and human
approval and keeps data on your machine.

The edge is enforcement, not citing: research-mode chat assistants cite too.
NorthGTM limits claims to pages the agent opened, blocks approval when a check
fails, and keeps an audit record.

## How a GTM run works

1. **Research an account** (company website, who to write to, optional Offer).
2. The Researcher fetches pages and writes a brief; claims without an opened
   source are dropped or become unknowns.
3. The Writer drafts an email from cited claims only, connecting the Offer.
4. Five draft checks run; any failure blocks **Approve**.
5. A person approves or rejects with a typed name. Nothing is sent; the user
   copies the approved draft into their own mail client.

## Models

Your own API key for one of the cloud providers in **Settings** > **Models**,
or a local model (Ollama, vLLM, SGLang, LM Studio, llama.cpp). Models through a
NorthGTM account can't run GTM. GTM uses the model marked default, else the
first valid one.

## Limits (as of 2026-12-07)

- GTM runs only in the desktop app; the web build hides it.
- 20 agent turns per step (`NORTHGTM_GTM_MAX_ITERATIONS`), 600 s per run,
  2 runs at once (429 for a third).
- Accounts and Review show the newest 200 items.
- One playbook (`account-outreach` v2), fixed research → draft shape; new
  shapes need a general step runner (Phase 4).
- "Supported" means the page was opened, not that it says the claim.
- Reviewer is a typed name, not an authenticated user.
- Brain validation errors return HTTP 200 with `{code: 100}` app-wide.

## Architecture

Electron desktop + React renderer (`src/`), the Brain (`backend/`, CAMEL-AI),
GTM libraries (`libs/gtm`, `libs/engine`, `libs/contracts`), and the platform
server (`server/`). Layering and boundaries:
[ADR 0001](../../docs/architecture/0001-repository-structure.md).
