# Getting started

Install NorthGTM, start its local server, set up a model, set up a Space and
research your first account.

GTM research runs in the desktop app only.

## Before you begin

You need:

- **Node.js** 18 to 22, with `npm`.
- [**uv**](https://docs.astral.sh/uv/), which installs the Python versions
  NorthGTM needs.
- **Docker Desktop**, running.
- **Git**.
- **A model that can call tools**: an API key from a cloud provider you have an
  account with, or a local model served by [Ollama](https://ollama.com), vLLM,
  SGLang, LM Studio or llama.cpp.

## Get the code

```bash
git clone https://github.com/VenkataAnilKumar/NorthGTM.git
cd NorthGTM
```

## Configure the local server

The local server stores your account, model settings, API keys and chat
history in a PostgreSQL database on your machine. Set two secrets before its
first start.

1. Copy the example settings file:

   ```bash
   cd server
   cp .env.example .env
   ```

2. Generate a token-signing secret:

   ```bash
   python -c "import secrets; print(secrets.token_hex(32))"
   ```

   If `python` isn't on your path, `openssl rand -hex 32` works too.

3. In `server/.env`, replace `secret_key=change-me` with
   `secret_key=` followed by the value you generated.
4. Generate a database password the same way, for example with
   `openssl rand -hex 16`.
5. In `server/.env`, replace the line `# POSTGRES_PASSWORD=change-me` with
   `POSTGRES_PASSWORD=` followed by that value.

> **Set the database password before the first start.** PostgreSQL applies
> `POSTGRES_PASSWORD` only when it creates its data volume. If you skip it, the
> database uses the default password `123456`. To change it later, see
> [Security and privacy](security-and-privacy.md#change-the-database-password).

The server signs logins with `secret_key`. While it's empty, shorter than 32
characters or an example value, the server logs an "Insecure configuration"
error at startup. If you start the server with `./start_server.sh` instead of
Docker, the script replaces a weak value with a generated one.

## Start the local server

1. From the `server` folder, start the containers:

   ```bash
   docker compose up --build -d
   cd ..
   ```

2. Open `http://localhost:3001/docs` in your browser. You should see the API
   documentation page.

The server, its database and Redis listen on `127.0.0.1` only, so other
machines on your network can't reach them. Keep it that way: see
[Security and privacy](security-and-privacy.md#why-the-local-server-stays-on-your-machine).

## Install and open the app

1. In the project root, create a file named `.env.development`:

   ```env
   VITE_BASE_URL=/api
   SERVER_URL=http://localhost:3001
   VITE_PROXY_URL=http://localhost:3001
   VITE_SITE_URL=http://localhost:5173
   VITE_USE_LOCAL_PROXY=true
   ```

2. Install dependencies and start the desktop app:

   ```bash
   npm install
   npm run dev
   ```

On first launch, the app installs its agent runtime. This can take several
minutes. Later launches are faster.

## Set up a model

### Use a cloud provider

1. Open **Settings** > **Models**.
2. Select the provider you have a key for.
3. Enter your API key and the model name.
4. Select **Save**. NorthGTM checks that the model answers and can call tools.
   If the check fails, you see "Validate failed".

### Use a local model with Ollama

1. Download a model and start Ollama:

   ```bash
   ollama pull qwen2.5:7b
   ollama serve
   ```

2. Open **Settings** > **Models** and select **Ollama**.
3. Keep the endpoint `http://localhost:11434/v1` unless you changed Ollama's
   port.
4. Enter the model name exactly as Ollama lists it, for example `qwen2.5:7b`.
5. Select **Save**.

GTM runs use the model marked **Set as default**, or the first valid model if
the default isn't valid. Models offered through a NorthGTM account can't be
used for GTM research.

> **Small local models fail more often.** In testing, `qwen2.5:3b` wrote valid
> drafts but cited claims it had no source for, so more drafts failed checks.
> Use the largest model your machine runs well. See
> [model capabilities](../model-capabilities.md).

## Set up a Space for GTM

The app opens on **Home**, which shows the current Space's drafts waiting for
review, research in progress and recent accounts.

1. In the GTM sidebar, select **Sessions**, then **All Spaces**.
2. Open a Space, or create one.
3. Select the **GTM** tab.
4. Enter **Who to write to** and **Offer**.
5. Select **Save GTM settings**.

Research you start while this Space is current uses these settings. See
[Set up a Space for GTM](space-gtm-settings.md) for brand voice and the send
policy.

## Research your first account

1. In the GTM sidebar, select **Home**.
2. Select **Research account**. **Who to write to** and **Offer** come from
   the Space.
3. Enter a **Company website** and **Contact name**.
4. Leave **Seniority** at **Director**. With the default send policy, drafts
   to VP and C-level contacts can't be approved.
5. Select **Start research**.

The account appears on **Home** under **Researching**. A run usually takes one
to a few minutes. When the draft is ready, it shows under **Needs review**.
Select **Open Review** to approve or reject it.

## Next steps

- [Set up a Space for GTM](space-gtm-settings.md)
- [Research an account](researching-accounts.md)
- [Review and approve drafts](reviewing-drafts.md)
- [Outreach compliance](outreach-compliance.md)
- [Troubleshooting](troubleshooting.md)
