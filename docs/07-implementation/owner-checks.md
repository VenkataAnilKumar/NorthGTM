# Owner checks on a real machine

Status: Open · Updated: 2026-12-25

Phases 2, 3, 6, 8, 9, 12 and 13 each have exit criteria that need a local model
of 7B or larger running at normal speed, a real HubSpot account, a desktop
agent, a real Windows computer or Mac, or a mix. They can't be run in a container. This list covers all of them in one sitting,
in an order where each step sets up the next. Fill in the results table at the
end and send it back; each item is then closed or opened as an issue in its
phase plan.

## What you need

- A computer that runs a 7B model in Ollama in under a minute per answer.
  A GPU or Apple silicon with 16 GB of memory is enough.
- NorthGTM from `main`, set up with
  [run from source](../guides/getting-started.md#run-from-source) up to **Start
  the app**. Stop there: step 1 below times the rest.
- `ollama pull qwen2.5:7b` done before step 1, so the download isn't timed.
- Optional, for check 3: SearXNG running with `json` in `search.formats`
  ([set up search](../guides/researching-accounts.md#set-up-search)).
- A HubSpot account with at least 5 companies that have contacts with job
  titles, and at least 5 deals in one or more pipelines. A free HubSpot
  account works.
- In HubSpot, a service key (or private app token) with the scopes
  `crm.objects.companies.read`, `crm.objects.contacts.read` and
  `crm.objects.deals.read`. Don't add other scopes: check 6 finds out
  whether these are enough.
- For check 10: Claude Code installed on the same computer.
- For checks 11 and 12: a Windows 11 computer and a Mac with macOS 15 or later.
  They don't need the source version or checks 1 to 10.

## Checks

### 1. First launch to a draft in under 15 minutes (Phase 2)

1. Start a timer and run `ollama serve`.
2. Open NorthGTM. It should open on **Home**.
3. Follow **Set up GTM on Home**: choose **Ollama (local)** with
   `qwen2.5:7b`, create a Space, enter **Who to write to**, then
   **Research account** with a real company website and contact name.
4. Wait for the draft to reach **Review**. Stop the timer.

**Passes when:** the draft is in **Review** in under 15 minutes, and you
never left onboarding or **Home**. Record the time and whether all draft
checks show **Passed**.

### 2. The draft's claims are real (Phase 2)

1. In **Review**, open **Evidence**.
2. For each claim the draft uses, open its source and find the quote.

**Passes when:** every quote is on its page and the claim says what the page
says. Record how many claims there were and how many were wrong. Note any
claim that mixes up the prospect and your offer (issue 63).

### 3. A page found by search is cited (Phase 3)

Needs SearXNG. Skip and record "skipped" without it.

1. Connect SearXNG under **Settings** > **Connectors** > **Web search**.
2. Research a second company whose own site says little, such as a small
   startup.
3. Open the account page's sources.

**Passes when:** at least one source is a page found by search, not the
company's own site, and every cited page is one the agent opened. Record the
source count and whether any came from search.

### 4. Import from HubSpot (Phase 6)

1. Open **Settings** > **Space GTM settings** > **Connect HubSpot**, paste
   the key and select **Test and save**.
2. On **Accounts**, select **Import from HubSpot**, then **Import**.

**Passes when:** the section says "Connected.", the import ends, and the
imported accounts match your HubSpot companies, with their contacts and
titles. Record the company count in HubSpot and in NorthGTM, and any error
text exactly.

### 5. Wrong key shows a recovery step (Phase 6)

1. Select **Change key**, enter a key with one character changed, and select
   **Test and save**.

**Passes when:** the message says what to fix, and the stored key still
works (run **Import from HubSpot** again). Record the message.

### 6. Load deals and run a digest (Phase 8)

1. On **Deals**, select **Load from HubSpot**, then **Load**.
2. Mark won and lost stages if asked.
3. Select **Run digest** on the export's row, then **Start**.
4. When it's in **Review**, open three figures and their rows.

**Passes when:** the load ends without a scope error, each pipeline is
listed, the digest reaches **Review**, and each opened figure's rows add up
to it. Also check:

- Currency: amounts show your HubSpot account's currency.
- Close dates: a deal whose close date you picked in HubSpot shows the same
  date on **Deals**, not the day before or after.

Record any scope error exactly, the currency shown, and one deal's close date
in HubSpot and in NorthGTM.

### 7. A scheduled digest fires (Phase 9)

1. On **Deals**, select **Schedule digest**. Choose **One Time**, 3 minutes
   from now, and select **Save**.
2. Keep NorthGTM open and the computer awake until that time.

**Passes when:** a new HubSpot export appears on **Deals**, a new digest
reaches **Review**, and **Schedules** on **Deals** shows **Last run**
**Started** with "Digest in Review.". Record the scheduled time and when the
digest reached **Review**.

### 8. A scheduled campaign run fires (Phase 9)

1. On **Accounts**, tick 2 HubSpot accounts, select **Add to campaign** >
   **New campaign**, enter a name and select **Add**.
2. On the campaign's page, select **Schedule**. Fill in **Title words** that
   match those contacts' titles, choose **One Time**, 3 minutes from now, and
   select **Save**.
3. Keep NorthGTM open.

**Passes when:** **Last run** shows **Started** with "2 accounts queued.",
and the drafts reach **Review**. Record how many drafts reached **Review**.

### 9. A missed time is recorded, not run late (Phase 9)

1. Schedule another **One Time** digest 3 minutes from now.
2. Quit NorthGTM before that time. Reopen it 5 minutes after.

**Passes when:** **Last run** shows **Missed** and no digest started after
you reopened. Record the detail it shows.

### 10. An outside agent connects (Phase 12)

1. Open **Settings** > **MCP server**. Turn it on, select **Create token**,
   copy the token and tick the Space from checks 1 to 9.
2. In a terminal, replacing `TOKEN` with the copied token:

   ```bash
   claude mcp add --scope user --transport http northgtm http://127.0.0.1:5100/mcp --header "Authorization: Bearer TOKEN"
   ```

3. Start `claude` and ask it to list the accounts in that Space, then to
   research one more account and tell you when the draft is in Review.

**Passes when:** Claude lists the accounts; the draft reaches **Review**
marked "Started by an MCP agent."; and **Calls** in the MCP server settings
lists each call. Record anything Claude says it couldn't do.

### 11. Install on Windows 11 (Phase 13)

1. Signed in to GitHub, open
   [this build](https://github.com/VenkataAnilKumar/NorthGTM/actions/runs/51790715785)
   and download `installer-windows` under **Artifacts** (kept until 2027-01-01).
   Unzip it.
2. Install and open NorthGTM with the
   [Windows steps](../guides/getting-started.md#windows). Time the first launch,
   from opening it to **Home**.
3. Follow **Set up GTM**, with Ollama's own app or a cloud key, and research one
   account.
4. Go to **Settings** > **Cookies** and select **Open Browser**.
5. Quit NorthGTM and open it again.

**Passes when:** each warning matches the guide, **Home** shows within 2
minutes, the draft reaches **Review**, a browser window opens, and the draft is
still there after reopening. Record any step where the screen didn't match the
guide, and how you downloaded a model in Ollama's app.

### 12. Install on a Mac (Phase 13)

Do check 11 with `installer-mac-arm64` (Apple silicon) or `installer-mac-x64`
(Intel) and the [macOS steps](../guides/getting-started.md#macos). It passes on
the same terms.

## Results

| #   | Check                   | Result | Notes |
| --- | ----------------------- | ------ | ----- |
| 1   | First launch to a draft |        |       |
| 2   | Claims are real         |        |       |
| 3   | Search page cited       |        |       |
| 4   | Import from HubSpot     |        |       |
| 5   | Wrong key recovery step |        |       |
| 6   | Deals load and digest   |        |       |
| 7   | Scheduled digest fires  |        |       |
| 8   | Scheduled campaign run  |        |       |
| 9   | Missed time recorded    |        |       |
| 10  | Outside agent connects  |        |       |
| 11  | Install on Windows 11   |        |       |
| 12  | Install on a Mac        |        |       |

Also note the computer (CPU, memory, GPU), the operating system, and the
NorthGTM commit (`git log --oneline -1`).
