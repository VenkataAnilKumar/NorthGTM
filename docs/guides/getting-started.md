# Getting started

Status: Draft · Updated: 2026-12-06

This guide takes you from a fresh clone to your first researched account. You
install NorthGTM, run it on your own machine, set up a model, research one
company, and read the brief and draft the agent writes. Nothing is sent to the
company at any point: NorthGTM cannot send messages yet.

## Before you start

You need:

- **Node.js** 18 to 22, with `npm`.
- **Python** 3.11 (for `backend/`) and 3.12 (for `server/`), with
  [`uv`](https://docs.astral.sh/uv/).
- **Docker Desktop**, running. It hosts the local platform server and its
  database.
- **Git**.
- **A model** that can call tools. Either:
  - an API key for a cloud model provider you have an account with, or
  - a local model served by [Ollama](https://ollama.com) or another local
    server (vLLM, LM Studio, llama.cpp, SGLang).

NorthGTM runs locally. There is no hosted version to sign in to.

## 1. Get the code

```bash
git clone https://github.com/VenkataAnilKumar/NorthGTM.git
cd NorthGTM
```

## 2. Start the local platform server

The platform server stores your account, model settings and chat history in a
local PostgreSQL database.

```bash
cd server
cp .env.example .env
docker compose up --build -d
cd ..
```

To check it is up, open `http://localhost:3001/docs` in your browser. You
should see the API documentation page. For more detail, see the
[local deployment guide](../../server/README_EN.md).

## 3. Point the app at the local server

Create a file named `.env.development` in the project root with:

```env
VITE_BASE_URL=/api
SERVER_URL=http://localhost:3001
VITE_PROXY_URL=http://localhost:3001
VITE_SITE_URL=http://localhost:5173
VITE_USE_LOCAL_PROXY=true
```

## 4. Install and run the app

### Desktop app (recommended)

```bash
npm install
npm run dev
```

The desktop app installs the local agent runtime (the "Brain", in `backend/`)
on first start and runs it for you. The first start can take several minutes.

Use the desktop app for GTM work. The GTM screens need the desktop app's
built-in connection to the Brain.

### Web app (Partial)

You can also run the interface in a browser. In this mode you start the Brain
yourself:

```bash
# Terminal 1: the Brain
cd backend
uv run uvicorn main:api --port 5001

# Terminal 2: the web interface
npm run dev:web
```

The web app looks for the Brain at `http://localhost:5001` by default. To use
another address, set `VITE_BRAIN_ENDPOINT` in `.env.development`.

> **Note:** In the web app, the GTM screens can't load data yet. A Brain started
> outside the desktop app refuses GTM requests until Brain authentication is
> configured, and there is no setting for that today. You will see "Couldn’t
> load accounts" with an authentication message. Use the desktop app for GTM.

## 5. Set up a model

GTM research uses a model you have set up under **Settings → Models**.

> **Note:** Cloud and subscription models offered through a NorthGTM account
> are not available for GTM yet. Use your own API key or a local model.

### Option A: a cloud provider with your own API key

1. Open **Settings**, then **Models**.
2. Select the provider you have a key for.
3. Enter your API key and choose the model type.
4. Select **Save**. NorthGTM checks that the model answers and can call tools
   before it saves. If the check fails, you see "Validate failed".

### Option B: a local model with Ollama

1. Install Ollama, then download a model and start the server:

   ```bash
   ollama pull qwen2.5:7b
   ollama serve
   ```

2. In NorthGTM, open **Settings**, then **Models**, and select **Ollama**.
3. Keep the default endpoint, `http://localhost:11434/v1`, unless you changed
   Ollama's port.
4. Enter the model type exactly as Ollama names it, for example `qwen2.5:7b`.
5. Select **Save**.

> **Small local models are less reliable.** In testing, `qwen2.5:3b` produced
> valid drafts but cited claims it had no source for. The draft checks catch
> this and block approval, but you will see more failed checks and failed runs
> than with a larger model. Use the largest model your machine runs well. See
> [model capabilities](../model-capabilities.md) for how thinking
> effort is set for each model.

If you set up more than one model of your own, GTM uses the one marked **Set
as default** when it is valid. Otherwise it uses the first valid one in the
list.

## 6. Open GTM

1. In the Home sidebar, select **GTM**.
2. The GTM area opens on **Accounts**. The sidebar has **Accounts** and
   **Review**, and **Back** returns you to where you were.

If you have not researched anything yet, you see "No accounts yet".

## 7. Research your first account

1. On **Accounts**, select **Research account**.
2. Fill in the required fields:
   - **Company website**, for example `example.com`.
   - **Who to write to**, for example `Head of Revenue Operations`.
   - **Contact name**.
3. Optionally fill in **Offer**, **Contact title** and **Contact email**.
4. Leave **Seniority** at **Director** for your first try. Drafts to a VP or
   C-level contact always fail a check today, so you can't approve them.
5. Select **Start research**.

The dialog closes and the account appears with the status **Researching**. The
list updates on its own every few seconds while the run is researching, and
every 15 seconds otherwise. A run usually takes one to a few
minutes, depending on your model.

For details on every field, see
[Researching accounts](./researching-accounts.md).

## 8. Read the brief

1. When the status changes to **Completed**, select the account.
2. Under **Research brief**, read the **Claims**:
   - **Supported** claims cite at least one page the agent actually opened.
     Each source shows its title, link and when it was retrieved.
   - **No source** claims have nothing behind them. Treat them as unverified.
3. Read **Unknowns**: what the agent looked for and could not establish.

If the status is **Failed**, the page shows "Research didn’t finish" and the
step it stopped at. See [Troubleshooting](./troubleshooting.md).

## 9. Review the draft

1. On the account page, find **Draft**. It shows the channel, subject, body and
   "Claims used".
2. Under **Checks**, see whether each check **Passed** or **Failed**.
3. Select **Open in Review**.
4. In **Reviewing as**, enter your name.
5. Select **Approve** if every check passed and you are happy with the draft.
   Otherwise select **Reject** and enter a reason.

Decisions are final. Approving records your decision only; NorthGTM does not
send the draft. For the full review process, see
[Reviewing drafts](./reviewing-drafts.md).

## Next steps

- [Researching accounts](./researching-accounts.md)
- [Reviewing drafts](./reviewing-drafts.md)
- [Security and privacy](./security-and-privacy.md)
- [Troubleshooting](./troubleshooting.md)
