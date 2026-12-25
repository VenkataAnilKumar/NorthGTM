# Troubleshooting

Find the message you see, then follow the fix. Messages longer than 300
characters are shortened in the app; when the Brain (NorthGTM's local agent
runtime) gives no readable reason, you see the HTTP status instead, such as
"HTTP 503 Service Unavailable".

## NorthGTM doesn't start

The start-up window names the part that didn't start and why. **Open logs**
opens the folder with the details.

### "The disk is full. Free some space on …, then try again."

**Cause:** the drive with your home folder has no space left. An update also
needs free space of twice your data's size for its backup.

**Fix:** free some space, then select **Try again**.

### "NorthGTM can't write to …"

**Cause:** your user account can't change NorthGTM's data folder.

**Fix:** give your account the right to change that folder, then select **Try
again**.

### "… is missing or was blocked."

**Cause:** antivirus software removed or blocked a file of the app.

**Fix:** install NorthGTM again. Your data is kept.

### "NorthGTM can't read …/data-version.json."

**Cause:** the file was damaged, for example by a power cut.

**Fix:** delete that file, then select **Try again**. Your data is kept.

### "No free port from … to …"

**Cause:** other programs use every port NorthGTM tries.

**Fix:** close another program, then select **Try again**.

### "This data is from a newer version"

**Cause:** a newer NorthGTM last used your data, and this one can't open it.
Nothing was changed.

**Fix:** install the version the window names, or a later one.

### "NorthGTM couldn't update your data"

**Cause:** the new version's change to your data failed. Your data is back as
it was before the update.

**Fix:** select **Try again**. If it fails again, select **Open download page**
and install the version the window names.

### "Port … is in use, so webhook addresses now use port …"

**Cause:** another program took the local server's port, so NorthGTM moved to
another.

**Fix:** copy the new address from each webhook automation to the service that
calls it.

### Windows or macOS won't open NorthGTM

**Cause:** NorthGTM isn't signed yet.

**Fix:** follow the steps for [Windows](getting-started.md#windows) or
[macOS](getting-started.md#macos).

## Research doesn't start

### "Add a model under Settings → Models first"

**Cause:** NorthGTM found no valid model of your own. Models through a
NorthGTM account can't run GTM research.

**Fix:** open **Settings** > **Models**, set up a provider with your own key or
a local model, and select **Save**. See
[Getting started](getting-started.md#set-up-a-model).

### "Validate failed" when you save a model

**Cause:** the model didn't answer, or it can't call tools. The endpoint, key
or model name is wrong, or the local model server isn't running.

**Fix:**

- For Ollama, check that `ollama serve` is running and the model name matches
  `ollama list`. The endpoint is normally `http://localhost:11434/v1`.
- For a cloud provider, check the API key and model name.
- Pick a model that supports tool calling.

### "Couldn’t load your models. Check that NorthGTM is running, then try again."

**Cause:** in **Set up GTM** on Home, the app couldn't read your saved models
from the local server.

**Fix:** check that the local server is running (see
[Connection problems](#connection-problems)), then select **Try again**.

### "Your saved model didn’t pass its check. Set it up again here, or fix it in Settings → Models."

**Cause:** in **Set up GTM** on Home, every model you saved failed its check,
so GTM has no model to use.

**Fix:** select **Set up model** to set one up again, or fix it in
**Settings** > **Models**. See ["Validate failed" when you save a
model](#validate-failed-when-you-save-a-model).

### "Research didn’t start: unknown model_platform …"

**Cause:** the saved model's provider isn't one GTM runs can use.

**Fix:** edit the model under **Settings** > **Models** and save it again, or
mark another model **Set as default**.

### "Research didn’t start: Too much research is running at once"

**Cause:** 2 runs are already researching. That is the most that run at once.

**Fix:** wait for one to finish, or select **Cancel** on its row in
**Accounts**, then start the research again. To change the limit, set
`NORTHGTM_GTM_MAX_CONCURRENT_RUNS` to a whole number above 0 in the
environment you start NorthGTM from, then restart it.

### "Research didn’t start: unknown playbook …" or "playbook … is invalid"

**Cause:** the Brain can't find the playbooks folder, or the playbook file was
edited and no longer validates.

**Fix:** if you edited `content/playbooks/account-outreach.yaml`, undo the
change or fix the error the message names. If the folder isn't found, set
`NORTHGTM_PLAYBOOKS_DIR` to the full path of `content/playbooks`. Then restart
NorthGTM.

## A run failed

A failed run shows "Research didn’t finish", "Stopped at research" or "Stopped
at draft", and one of these reasons.

### "… returned output that is not a valid ResearchBrief" (or Draft)

**Cause:** the model's answer didn't match the required format. Small local
models do this more often. The message names up to 3 wrong fields, for
example `claims.2.quote: Field required`.

**Fix:** start a new run. If it keeps failing, use a larger model.

### "… produced no answer (iteration limit 20 may have been reached …)"

**Cause:** the agent used its 20 model calls for the step without finishing.
This often happens when a model keeps opening pages.

**Fix:** start a new run, or use a more capable model. To raise the cap, set
`NORTHGTM_GTM_MAX_ITERATIONS` to a whole number above 0, such as `40`, in the
environment you start NorthGTM from, then restart it. An invalid value is
ignored and the cap stays at 20.

### "research is about account '…', expected '…'"

**Cause:** the model wrote the brief about a different domain, such as a
parent company or `www.` form of the domain.

**Fix:** start a new run. If it repeats, use a more capable model.

### "Timed out after 600 seconds" or "Timed out after 1800 seconds"

**Cause:** the run took longer than 10 minutes, or 30 minutes with a local
model, usually because of a slow model or slow websites.

**Fix:** start a new run, or use a faster model. To change the limit, set
`NORTHGTM_GTM_RUN_TIMEOUT_SECONDS` to a whole number of seconds above 0 in
the environment you start NorthGTM from, then restart it.

### "interrupted by a Brain restart"

**Cause:** NorthGTM was closed or the Brain restarted while the run was
researching.

**Fix:** start a new run.

### "unexpected error: …"

**Cause:** something outside the run failed, usually the model provider: the
endpoint is unreachable, the key is wrong, or you hit a rate limit.

**Fix:** check the model under **Settings** > **Models** and your provider's
status page, then start a new run.

### "… failed: Could not parse response content as the length limit was reached"

**Cause:** the model kept writing until it reached the 2,048-token answer
limit for local models. Small local models sometimes repeat themselves.
NorthGTM asks once more with the format requested in the prompt only; you see
this message when the second answer also runs long.

**Fix:** start a new run, or use a larger model.

### The brief says pages couldn't be opened

**Cause:** your network reaches the web only through a proxy, and NorthGTM
connects directly unless you set one. The brief has few or no sources.

**Fix:** open **Settings** > **General**, enter the proxy under **Network
Proxy**, such as `http://127.0.0.1:7890`, and select **Save**. Restart
NorthGTM. Research accepts an `http` or `https` proxy, not SOCKS. See
[Security and privacy](security-and-privacy.md#what-websites-see).

### A page was refused because of robots.txt, or a site was skipped

**Cause:** the site's `robots.txt` doesn't allow `NorthGTM` to open that
page, or it couldn't be read (it answered 429 or 5xx, or didn't answer in 10
seconds), so the run opens nothing on that site. The agent sees the reason
and moves on.

**Fix:** nothing to change in NorthGTM; it follows the site's rules. Research
the company from other pages, or start a new run later.

### Search test: "Couldn’t reach …" or "This instance doesn’t allow JSON results"

**Cause:** under **Settings** > **Connectors** > **Web search**, the test
search to your SearXNG address failed. Either nothing answered at that
address, or SearXNG has JSON results turned off.

**Fix:** check that SearXNG is running at that address. In its
`settings.yml`, add `json` under `search.formats` and restart it. See
[Set up search](researching-accounts.md#set-up-search).

### "Research didn't start: playbook … requires search"

**Cause:** the playbook needs a search provider and none is set.

**Fix:** set one in **Settings** > **Connectors** > **Web search**. **Account
outreach** doesn't need search; it uses it when set.

### The run stays on Researching

**Cause:** a slow model, a slow website, or a Brain that stopped. Each page
fetch can take up to 20 seconds.

**Fix:** wait. After 10 minutes the run fails with "Timed out after 600
seconds". To stop it sooner, select **Cancel research** on the account page, or
**Cancel** on its row in **Accounts**.

### "Couldn’t cancel the research: This research already finished"

**Cause:** the run completed or failed before the cancel reached it. Its
result stands.

**Fix:** open the account to see the result.

## Review problems

### Approve is disabled

**Cause:** the card says which.

- "Approval is blocked until these checks pass: …": a check failed. Reject the
  draft and start a new run. See
  [Review and approve drafts](reviewing-drafts.md#fix-a-failing-check).
- "Enter your name to approve or reject.": enter your name in **Reviewing
  as**.

If **Recipient not human-owned** failed, the contact is at or above the
Space's **Write by hand from** seniority (default **VP**). Write to that person
yourself, or set **Write by hand from** to a higher level on the Space's
**GTM** tab; saving checks pending drafts again. Drafts to C-level contacts
always fail.

### A draft I expected doesn't show in Review

**Cause:** Review shows only the current Space's drafts. The draft belongs to
another Space, or to an account under **No Space**.

**Fix:** switch Space with the switcher at the top of the GTM sidebar, or move
the account into the Space from the **No Space** group. See
[Set up a Space for GTM](space-gtm-settings.md#move-older-accounts-into-a-space).

### "Couldn’t record the decision: review item '…' is already approved"

**Cause:** someone decided on the draft first, for example in another window.
Decisions are final.

**Fix:** wait up to 10 seconds for the queue to refresh, or switch the filter
to **Approved** or **Rejected** to see the decision.

### Reject draft is disabled

**Cause:** **Reason for rejecting** or **Reviewing as** is empty, or contains
only spaces.

**Fix:** enter both.

## Mailbox and drafts-folder problems

### "Couldn't connect to {host}:{port}."

**Cause:** the server name or port is wrong, or the server isn't reachable from
this computer.

**Fix:** check **IMAP server** and **Port** against your provider's IMAP
settings. The mailbox connects directly, not through a research proxy.

### "Couldn't start a secure connection."

**Cause:** **Security** doesn't match the port, or the server's certificate
isn't trusted by this computer. NorthGTM never accepts an untrusted
certificate.

**Fix:** use **TLS** for port 993 and **STARTTLS** for port 143, or the pair
your provider gives.

### "The server refused the login. Use an app password. …"

**Cause:** the username or app password is wrong, or the mailbox allows only
OAuth sign-in. Microsoft 365 work accounts, and Gmail without 2-Step
Verification, can't be used yet.

**Fix:** create an app password at your provider and enter it in **App
password**.

### "Couldn't find a drafts folder. Enter its name."

**Cause:** the server doesn't mark a folder as Drafts, or the named folder
doesn't exist.

**Fix:** enter the folder's exact name in **Drafts folder**, as your mail app
shows it.

### "No answer from the server within 20 seconds."

**Cause:** the server is slow or not answering.

**Fix:** try again; nothing was saved by the step that timed out. If a save
timed out after the server stored the draft, saving again can leave two
copies in the folder. Nothing is sent either way.

### "This computer can't encrypt the mailbox password, so a mailbox can't be saved."

**Cause:** the operating system's keychain isn't available. On Linux, this
means no Secret Service, such as GNOME Keyring or KWallet, is running.

**Fix:** start a keychain service and restart NorthGTM.

### "The stored password can't be read. Enter it again."

**Cause:** the keychain no longer has the password, for example after a reset.

**Fix:** select **Change** and enter the app password again.

### "Can't save: {check} fails. …" or "{address} is on the suppression list."

**Cause:** the send policy or suppression list changed after approval, so the
approved item no longer passes.

**Fix:** approved items can't be edited. Change the send policy or the
suppression list if the rule is wrong; otherwise don't write to this person.

## HubSpot problems

### "HubSpot refused this key. It may be wrong, expired or rotated."

**Cause:** HubSpot answered 401 to the test read.

**Fix:** copy the key again from HubSpot under **Development** > **Keys** >
**Service keys**, or rotate it there and paste the new one.

### "This key is missing the scope {scope}."

**Cause:** HubSpot answered 403; the key lacks `crm.objects.companies.read` or
`crm.objects.contacts.read`. The message names the one that failed.

**Fix:** add the scope to the key in HubSpot, then select **Test and save**
again.

### "No answer from HubSpot within 20 seconds."

**Cause:** HubSpot, or the **Network Proxy** if one is set, didn't answer.

**Fix:** check the connection and the proxy setting, then try again. Nothing
was saved.

### "This computer can't encrypt the HubSpot key, so it can't be saved."

**Cause:** the operating system's keychain isn't available. On Linux, this
means no Secret Service, such as GNOME Keyring or KWallet, is running.

**Fix:** start a keychain service and restart NorthGTM.

### "The stored key can't be read. Enter it again."

**Cause:** the keychain no longer has the key, for example after a reset.

**Fix:** select **Change key** and paste the key again.

### "HubSpot refused the key during the import. Connect HubSpot again in Space settings."

**Cause:** the key was rotated, deleted or lost a scope while the import ran.
What the import stored before then stays.

**Fix:** select **Change key** in the Space's settings, paste a working key,
and import again.

### "HubSpot kept refusing requests (429), so the import stopped."

**Cause:** HubSpot answered 429 three times in a row, usually because another
app shares the account's request limit. NorthGTM waits as long as HubSpot
asks, up to 60 seconds, before each retry.

**Fix:** import again later. Accounts and contacts already stored stay.

### "Stopped at the 10,000-company limit." or "Stopped at the 50,000-contact limit."

**Cause:** an import reads at most 10,000 companies and 50,000 contacts.

**Fix:** what the import read stays. To add other companies, import a list
of their domains with **Import CSV**.

### "The import stopped when NorthGTM closed."

**Cause:** NorthGTM quit while the import ran. What it stored stays.

**Fix:** import again.

### "Contacts can't be deleted while a HubSpot import runs in this Space."

**Cause:** the import could store the contacts again right after you delete
them.

**Fix:** wait for the import to end, or cancel it, then select **Delete
contacts** again.

## Campaign problems

### "No account has a matching contact. Try other title words."

**Cause:** no account in the run's scope has a HubSpot contact whose title
contains one of the title words. Accounts imported by CSV have no contacts.

**Fix:** try other words, such as a shorter one (`Ops` matches "RevOps
lead"), or import the accounts' contacts from HubSpot first.

### "A campaign holds at most 1000 accounts. …"

**Cause:** the campaign would pass 1,000 accounts. Nothing was added.

**Fix:** tick fewer accounts, or add them to a new campaign.

### "{name} is already a campaign in this Space."

**Cause:** campaign names are unique in a Space, ignoring case.

**Fix:** choose another name.

### A campaign stays on "Waiting for a free run slot."

**Cause:** all campaigns together start at most one account fewer than the
limit of runs at once (2 by default), and the other slots are taken by
research you started or by another campaign.

**Fix:** wait, or cancel a run. Each account can take up to 30 minutes with
a local model.

### "NorthGTM restarted, so this run is paused."

**Cause:** NorthGTM doesn't store your model's API key, so a campaign run
can't go on after a restart without you.

**Fix:** select **Resume**. The account being researched at the restart
failed with "interrupted by a Brain restart"; to retry it, run the campaign
again with **Only accounts without a draft from this campaign**.

## Deals and digest problems

### "This file has {count} rows. A deals export can have at most 5,000."

**Cause:** the CSV file has more than 5,000 data rows. Nothing was loaded.

**Fix:** export fewer deals, for example one pipeline or only open deals and
those closed this quarter.

### "This file has amounts in {count} currencies: … Export one currency at a time."

**Cause:** the column mapped to **Currency** holds more than one value.
NorthGTM converts no currency.

**Fix:** export one currency's deals at a time.

### "The HubSpot key doesn't have the crm.objects.deals.read scope. …"

**Cause:** the private app's key can read companies and contacts but not
deals.

**Fix:** in HubSpot, add the `crm.objects.deals.read` scope to the private
app, then select **Load from HubSpot** again. If HubSpot gives the app a new
key, connect HubSpot again in the Space's settings.

### "HubSpot has more than 5,000 deals. NorthGTM loads at most 5,000."

**Cause:** NorthGTM stopped reading at 5,000 deals and loaded nothing.

**Fix:** export the deals you need from HubSpot as a CSV file of 5,000 rows
or fewer and select **Load CSV**.

### "HubSpot has deals in {count} currencies: …"

**Cause:** deals in HubSpot use more than one currency. NorthGTM compares one.

**Fix:** export one currency's deals from HubSpot as a CSV file and select
**Load CSV**.

### "The load stopped when NorthGTM restarted. Nothing was loaded."

**Cause:** NorthGTM closed during a HubSpot load.

**Fix:** select **Load from HubSpot** again.

### "The stages changed after you opened them. Reload to see the current marks."

**Cause:** someone saved stage marks, or a load added stages, while the
**Stages** dialog was open. Nothing was saved.

**Fix:** close the dialog, open **Stages** again and mark the stages.

### "{numbers} isn't a figure or a value of the deals sent to the model."

**Cause:** **Figures traced** found numbers in the summary that aren't in
the digest, such as a sum the model worked out itself or a rounded amount.

**Fix:** select **Edit**, replace each number with the figure or deal value
it means, and select **Save edit**. Or reject the digest and run it again.

### The summary contradicts the figures

**Cause:** **Figures traced** checks only that each number is in the digest,
not that the summary uses it for the right thing. Small local models often
mix figures up.

**Fix:** read the summary against the figures before you approve. Edit it,
or reject it and run the digest with a larger model.

### "Load a deals export on Deals first."

**Cause:** the Space has no deal export, so **Pipeline digest** has nothing
to read.

**Fix:** select **Open Deals** and load a CSV file or load from HubSpot.

## Schedule problems

A schedule's failure shows in a notice, "{schedule} didn't run: {reason}",
and in its **Last run**. See [Schedule runs](scheduled-runs.md).
For "No account has a matching contact.", see
[Campaign problems](#campaign-problems); change a schedule's **Title words**
with **Edit**.

### "Add a model under Settings → Models first: …"

**Cause:** no usable model was selected when the schedule ran.

**Fix:** set up a model under **Settings** > **Models**. If the schedule
turned off, select **Resume**.

### "The campaign has no accounts."

**Cause:** every account was removed from the campaign.

**Fix:** add accounts to it on **Accounts**, or delete the schedule.

### "Connect HubSpot in Space settings first."

**Cause:** the Space has no HubSpot key, so a digest schedule can't load
deals.

**Fix:** connect HubSpot in the Space's settings, then select **Resume** if
the schedule turned off. The other HubSpot reasons are under
[Deals and digest problems](#deals-and-digest-problems).

### "The digest failed: …"

**Cause:** the deals loaded, but the digest run failed or timed out.

**Fix:** the reason follows the colon; see [A run failed](#a-run-failed).
To retry now, select **Run digest** on **Deals**.

### "The run couldn't start: …"

**Cause:** NorthGTM couldn't pass the run to the Brain, for example because
the Brain had stopped.

**Fix:** restart NorthGTM. The next time runs as usual.

### "NorthGTM or this computer wasn't running at {time}, so it didn't run."

**Cause:** NorthGTM was closed, or the computer asleep, at the scheduled
time. A missed time doesn't run later and doesn't count as a failure.

**Fix:** keep NorthGTM open at the scheduled times, or start the run by
hand with **Run playbook** or **Run digest**.

### "{campaign} was still running." or "{campaign} was paused."

**Cause:** the campaign's previous run hadn't finished, so the scheduled run
was skipped. A skip doesn't count as a failure.

**Fix:** none needed. To run it now, resume or cancel the campaign's run,
then select **Run playbook**.

### "25 automations are on, the most NorthGTM allows. Pause one first."

**Cause:** 25 schedules and Session automations are on.

**Fix:** pause or delete one, in its **More actions** menu or the Space's
automations list.

## MCP problems

What an agent did, and why a call was refused, is listed under **Settings** >
**MCP server** > **Calls**. A call refused for its token or sign-in isn't
listed.

### "Port {port} is in use by another program. Choose another port."

**Cause:** another program on this computer uses the MCP server's port.

**Fix:** enter another **Port** and select **Save**, then use the new address
in your agent. Or quit the other program; NorthGTM tries the port again within
30 seconds.

### The agent can't connect

**Cause:** NorthGTM is closed, the MCP server is off, or the agent has an old
address.

**Fix:** open NorthGTM, check that **Status** shows "Agents can connect.", and
compare the agent's address with **Address**.

### "Send the token from NorthGTM's MCP server settings." or error 401

**Cause:** the agent sends no token, or one that was replaced.

**Fix:** under **Token**, select **New token**, then **Replace token**, and put
the new token in the agent's settings after `Bearer` and a space.

### "Sign in to NorthGTM on this computer." or error 403

**Cause:** you're signed out, or signed in with an account that has the MCP
server off.

**Fix:** sign in with the account you turned it on for.

### "NorthGTM is still starting. Try again in a minute." or error 503

**Cause:** NorthGTM has just opened and hasn't loaded your Spaces yet.

**Fix:** wait a minute, then ask the agent again. If it goes on, check that the
local server is running.

### "Space not found." or the agent sees no Spaces

**Cause:** the Space isn't ticked. An archived Space is unticked and stays so
when it's unarchived.

**Fix:** tick it under **Spaces agents can use**.

### "No model is selected in NorthGTM. Add one under Settings > Models."

**Cause:** an agent's run uses the model selected in NorthGTM, and none that
GTM can use is selected.

**Fix:** set one up; see
[getting started](getting-started.md).

### "Today's limit of {n} agent runs is reached." or "This campaign run would start {n} runs; {m} are left today."

**Cause:** agents have used the day's runs, or a campaign run needs more than
are left.

**Fix:** raise **Runs per day** under **Daily limit**, or wait until midnight.

### "More accounts match now than a moment ago. Start the run again."

**Cause:** contacts changed, for example through a HubSpot import, while the
agent's campaign run was starting. Nothing started.

**Fix:** ask the agent to start the campaign run again.

## Space and Session problems

### "Couldn’t save GTM settings: …"

**Cause:** the Brain refused or didn't receive the settings, for example more
than 100 banned phrases or a phrase over 200 characters. Your changes stay in
the form.

**Fix:** correct the field and select **Save GTM settings** again.

### "Couldn’t create the Space: …"

**Cause:** in **Set up GTM** on Home, the local server refused or didn't
receive the new Space.

**Fix:** check that the local server is running, then select **Create
Space** again.

### "Choose a more specific name, such as the market you sell to."

**Cause:** names such as "Untitled Space" or "New space" are kept for
Spaces created without a name, and GTM doesn't list those Spaces.

**Fix:** enter another name, such as the market or team you sell to.

### "This Space is read-only, so its GTM settings can’t be changed."

**Cause:** the Space is archived, or is a legacy Space.

**Fix:** set up GTM in an active Space.

### "Couldn’t move: This research already belongs to another Space."

**Cause:** the account's run was moved into another Space, for example from
another window.

**Fix:** switch to that Space to see it.

### "No Space can hold a new session. Create a Space first."

**Cause:** **New session** on an account page needs an active Space to hold
the Session.

**Fix:** create a Space, then try again.

### "The session opened, but it couldn’t be linked to …"

**Cause:** the Session was created, but the Brain didn't save its link to the
account, so its first message wasn't sent. The message waits in the Session's
composer.

**Fix:** check that NorthGTM is running, then start the Session again from the
account page with **New session**.

## Deletion problems

### "Nothing was deleted: …"

**Cause:** the Brain refused or didn't receive the delete, for example
because NorthGTM's Brain stopped.

**Fix:** check that NorthGTM is running, then select **Retry**.

### "The Session … couldn't be deleted, so nothing was deleted."

**Cause:** a Session linked to the account couldn't be stopped or deleted,
so the account and its records were kept. Sessions deleted before it stay
deleted.

**Fix:** check that the local server is running, then select **Retry**.

### "This Space's GTM data couldn't be deleted, so the Space wasn't deleted. Retry to finish deleting."

**Cause:** the Brain didn't receive the delete, or the Space's HubSpot
import, deals load, a run or a save to a drafts folder didn't stop within 30
seconds.

**Fix:** wait for the run or save to end, then select **Retry**.

For the messages a delete shows while a run, save or import goes on, see
[When a delete has to wait](deleting-gtm-data.md#when-a-delete-has-to-wait).

## Connection problems

### "Couldn’t load accounts" or "Couldn’t load review items"

**Cause:** the Brain isn't running, or the local server is down.

**Fix:**

1. Quit and reopen NorthGTM. The app starts the Brain itself.
2. If you run NorthGTM from source, run `docker ps` and check that `northgtm_api` and `northgtm_postgres` are
   running. If not, run `docker compose start` in the `server` folder. GTM
   can't find your model without the local server.

### "Control API authentication is not configured."

**Cause:** the Brain answering on its port wasn't started by the desktop app.
GTM runs only in the desktop app.

**Fix:** open the installed app, or start the source version with
`npm run dev`.

### "The Brain returned an unexpected reply."

**Cause:** the reply wasn't in the format NorthGTM expects, for example
because another program answered on the Brain's port.

**Fix:** quit other programs that use that port, then reopen NorthGTM.

## Common questions

**Does NorthGTM send emails?** No. Copy the approved draft into your own mail
client; see [Outreach compliance](outreach-compliance.md).

**Can I edit a draft or undo a decision?** You can edit a pending item before
you decide; see [Edit before approving](reviewing-drafts.md#edit-before-approving).
A decision can't be undone: reject the item and start a new run.

**How do I see the setup steps again?** On an empty **Home**, select **Set up
this Space**. Whether setup is finished or skipped is kept on each device.

**Where are the Sessions?** In the GTM sidebar, select **Agents**. To come
back to GTM, select **Home** on the app rail.

**Where is my data?** See
[Security and privacy](security-and-privacy.md#what-stays-on-your-machine).
