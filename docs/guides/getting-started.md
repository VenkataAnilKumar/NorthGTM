# Getting started

Install NorthGTM, then follow the setup on **Home**: choose a model, create a
GTM Space and research your first account.

GTM research runs in the desktop app only.

## Install the app

Releases after 1.0.0 have an installer with everything NorthGTM needs except a
model. Release 1.0.0 [runs from source](#run-from-source).

Your computer needs 2.4 GB of free disk space, plus room for your data.

1. Open [Releases](https://github.com/VenkataAnilKumar/NorthGTM/releases) and
   download the file for your system:

   | System                       | File ends in       |
   | ---------------------------- | ------------------ |
   | Windows 11 (x64)             | `-windows-x64.exe` |
   | macOS 15+, Apple silicon     | `-mac-arm64.dmg`   |
   | macOS 15+, Intel             | `-mac-x64.dmg`     |
   | Ubuntu 22.04 and 24.04 (x64) | `-ubuntu-x64.deb`  |

2. Install and open it with the steps for your system below.

The first launch takes up to 2 minutes and needs no internet. The app then
opens on **Home**; go on with [Set up GTM on Home](#set-up-gtm-on-home).

### Windows

1. Open the file. NorthGTM isn't signed yet, so Windows warns about it.
2. In **Windows protected your PC**, select **More info**, then **Run
   anyway**.
3. Follow the setup program. It needs no administrator password.

If **Smart App Control** blocks the file, this installer can't be used on that
computer: Windows has no way to allow one app.

### macOS

1. Open the file and drag NorthGTM to **Applications**.
2. Open NorthGTM. It isn't signed yet, so macOS blocks it. Close the message.
3. Within an hour, go to **System Settings** > **Privacy & Security**, scroll
   to **Security** and select **Open Anyway**, then enter your login password.

Do steps 2 and 3 again after each update.

### Ubuntu

Open the file with **App Center** and select **Install**. Or run this in the
folder you downloaded it to:

```bash
sudo apt install ./NorthGTM-*-ubuntu-x64.deb
```

### Check a download

Each release has a `SHA256SUMS.txt`. To compare a file with it, print the
file's SHA-256:

- Windows (PowerShell): `Get-FileHash NorthGTM-*-windows-x64.exe`
- macOS: `shasum -a 256 NorthGTM-*.dmg`
- Ubuntu: `sha256sum NorthGTM-*-ubuntu-x64.deb`

### Update

NorthGTM checks GitHub for a newer version when it starts and every 24 hours
while it's open. When there is one, **Update** shows in the top bar and under
**Settings** > **General**.

- **Windows and Ubuntu:** select **Update** to download it, then **Restart to
  update**. Ubuntu asks for your password.
- **macOS:** **Update** opens the download page. Install the new version over
  the old one.

NorthGTM backs up your data before the new version changes it, and puts the
backup back if that fails. An older version can't open data from a newer one.

### Uninstall

- **Windows:** **Settings** > **Apps** > **Installed apps**.
- **macOS:** drag NorthGTM from **Applications** to the Trash.
- **Ubuntu:** **App Center**, or `sudo apt remove northgtm`.

Your data stays on the computer, contacts included. To delete it, see
[Delete your data](security-and-privacy.md#delete-your-data).

## Run from source

Use this to change NorthGTM's code, or to run release 1.0.0. The source version
and the installed app keep separate data and can be open at the same time. If
you installed the app, skip to [Set up GTM on Home](#set-up-gtm-on-home).

You need:

- **Node.js** 22.12 or later in the 22 series, with `npm`.
- [**uv**](https://docs.astral.sh/uv/), which installs the Python versions
  NorthGTM needs.
- **Docker Desktop**, running.
- **Git**.
- **A model that can call tools**: an API key from a cloud provider you have an
  account with, or a local model served by [Ollama](https://ollama.com), vLLM,
  SGLang, LM Studio or llama.cpp.

### Get the code

```bash
git clone --branch v1.0.0 https://github.com/VenkataAnilKumar/NorthGTM.git
cd NorthGTM
```

This gets release 1.0.0. Leave out `--branch v1.0.0` for the current
development version.

### Configure the local server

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

### Start the local server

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

### Start the app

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

## Set up GTM on Home

The app opens on **Home**. Language and appearance are under **Settings** >
**General**. If you have no GTM research yet, in any Space, Home shows **Set up
GTM**: three steps to your first researched account. "Step 1 of 3" names the first step not done yet.

Each step checks what is already set up, so a model you saved earlier, or a
current Space already saved with **Who to write to**, counts as done. If you leave Home, restart the app or visit
**Settings**, setup continues where you left off.

### Step 1: Choose a model

Under **1. Choose a model**, pick a **Model provider**. The list shows local
model servers and cloud providers that take your own API key.

**Ollama (local)** is selected first, and the step checks for it on this
computer:

- **Not running:** open Ollama, or select **Download Ollama**, install it and
  open it. The step notices by itself.
- **No model yet:** get `qwen2.5:7b`, a 4.7 GB download, as the step shows. On
  Windows and macOS you can do it in the Ollama app; on Ubuntu, run
  `ollama pull qwen2.5:7b` in a terminal.
- **Running:** choose a **Model** and select **Use this model**. The first
  check can take a few minutes.

For any other provider:

1. Select **Set up model**.
2. Enter the provider's details, as in [Set up a model](#set-up-a-model).
3. Select **Save**.

The step then names the model, such as "Using Ollama · qwen2.5:7b." To set
up the model in
Settings instead, select **Open Settings → Models**.

### Step 2: Create your GTM Space

If no Space is open in GTM:

1. Under **2. Create your GTM Space**, enter a **Space name**, such as the
   market or team you sell to. Names such as "Untitled Space" or "New space"
   aren't accepted.
2. Select **Create Space**. The Space becomes the current one.

Then, with the Space current:

1. Enter **Who to write to**, for example `Head of Revenue Operations`.
2. Optionally enter **Target companies** and **Offer**.
3. Select **Save GTM settings**.

The step is done once the Space is saved with **Who to write to**. Brand
voice and the send policy keep their defaults; see
[Set up a Space for GTM](space-gtm-settings.md) to change them.

### Step 3: Research your first account

1. Under **3. Research your first account**, select **Research account**. It
   stays disabled until step 1 is done.
2. Enter a **Company website** and **Contact name**. **Who to write to** and
   **Offer** come from the Space.
3. Leave **Seniority** at **Director**. With the default send policy, drafts
   to VP and C-level contacts can't be approved.
4. Select **Start research**.

The step shows the company as **Researching**. A run usually takes one to a
few minutes, and you can leave Home while it runs. When it completes, select
**Open Review** to approve or reject the draft, or **Open brief** to read the
research. Either one finishes setup. If the run fails, the step shows why;
select **Research again** to retry.

## Skip setup and come back

Select **Skip for now** to go straight to Home. With no research in the
Space, Home shows **Research your first account** with **Research account**
and **Set up this Space**, which opens the setup steps again.

Whether setup is finished or skipped is kept on this device only. Once
setup is finished, Home shows **Needs review**, **Researching** and **Recent
accounts** for the current Space.

## Set up a model

Use these steps from **Set up model** in step 1, or from **Settings** >
**Models** at any time.

### Use a cloud provider

1. Open **Settings** > **Models**.
2. Select the provider you have a key for.
3. Enter your API key and the model name.
4. Select **Save**. NorthGTM checks that the model answers and can call tools.
   If the check fails, you see "Validate failed".

### Use a local model with Ollama

1. Open Ollama and download a model. In a terminal, that's:

   ```bash
   ollama pull qwen2.5:7b
   ```

2. Open **Settings** > **Models** and select **Ollama**.
3. Keep the endpoint `http://localhost:11434/v1` unless you changed Ollama's
   port.
4. Enter the model name exactly as Ollama lists it, for example `qwen2.5:7b`.
5. Select **Save**.

GTM runs use the model marked **Set as default**, or the first valid model if
the default isn't valid. Models offered through a NorthGTM account can't be
used for GTM research.

> **Small local models make more mistakes.** In testing, `qwen2.5:3b`
> finished a run in about 3 minutes on a 4-core CPU without a GPU, but
> sometimes described the prospect's products as yours. Use the largest model
> your machine runs well and read each draft. See
> [model capabilities](../model-capabilities.md).

With a local model, a run may take up to 30 minutes.

### Give Ollama a larger context

With less than 24 GB of graphics memory, Ollama's
[default context](https://docs.ollama.com/context-length) is 4,096 tokens, and
it cuts longer prompts without warning. Set at least 8,192:

- **Ollama app (Windows and macOS):** open its settings and move the context
  length slider.
- **Ubuntu, where Ollama runs as a service:**

  1. Run `sudo systemctl edit ollama.service` and add:

     ```ini
     [Service]
     Environment="OLLAMA_CONTEXT_LENGTH=8192"
     ```

  2. Restart Ollama:

     ```bash
     sudo systemctl daemon-reload && sudo systemctl restart ollama
     ```

- **Started from a terminal:** `OLLAMA_CONTEXT_LENGTH=8192 ollama serve`.

While a model is loaded, `ollama ps` shows its context.

## Next steps

- [Set up search](researching-accounts.md#set-up-search) (optional): with a
  SearXNG instance you run, research can find pages beyond the company's
  site.

- [Set up a Space for GTM](space-gtm-settings.md)
- [Research an account](researching-accounts.md)
- [Review and approve drafts](reviewing-drafts.md)
- [Outreach compliance](outreach-compliance.md)
- [Troubleshooting](troubleshooting.md)
