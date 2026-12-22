# Set up a Space for GTM

Set who a Space writes to, what it offers, how its drafts sound and the send
policy every draft in it must pass. Research started in the Space uses these
settings, and its accounts and drafts stay apart from other Spaces'.

Desktop app only.

## Open a Space's GTM settings

1. Open **Settings** > **Space GTM settings**.
2. To edit another Space, select the Space switcher at the top and choose the
   Space. It becomes the current Space.

The same settings are on the Space's **GTM** tab: in the GTM sidebar, select
**Agents**, then **All Spaces**, open the Space and select **GTM**.

An active Space with nothing saved shows **Set who you write to** at the top
and the defaults: a **Word limit** of 90, no **Banned phrases**, and **Write
by hand from** set to **VP**. If you set
[GTM defaults for new Spaces](#set-gtm-defaults-for-new-spaces), they fill
**Who to write to** and **Offer**; select **Save GTM settings** to keep
them.

## Set who you write to

Under **Ideal customer profile**:

| Field            | What to enter                                                    | Limit            |
| ---------------- | ---------------------------------------------------------------- | ---------------- |
| Who to write to  | The role you usually reach, such as `Head of Revenue Operations` | 200 characters   |
| Target companies | The kind of company the Space targets                            | 2,000 characters |
| Offer            | What you want to offer                                           | 500 characters   |

**Research account** in this Space opens with **Who to write to** and
**Offer** filled in from here. You can change them for one run.

## Set the brand voice

Under **Brand voice**:

- **Tone**: how drafts should sound, such as "Plain, specific, no hype". Up to
  2,000 characters.
- **Example email**: an email whose style and length drafts follow. Its facts
  are never used. Up to 5,000 characters.

## Set the send policy

Under **Send policy**:

| Field              | What it does                                                                               | Default | Limit                                     |
| ------------------ | ------------------------------------------------------------------------------------------ | ------- | ----------------------------------------- |
| Word limit         | A draft body longer than this fails **Length**                                             | 90      | 10 to 500                                 |
| Banned phrases     | A draft that contains one fails **No banned phrases**. One per line                        | None    | 100 phrases, 200 characters each          |
| Write by hand from | A draft to a contact at this seniority or above fails **Recipient not human-owned**        | **VP**  | **Individual contributor** to **C-level** |
| Unsubscribe line   | Added to the end of every email saved to your drafts folder; not counted in **Word limit** | None    | 10 to 200 characters, one line            |

Banned phrases match anywhere in the subject or body, ignoring capitals.

To let drafts to VP contacts be approved, set **Write by hand from** to
**C-level**. Drafts to C-level contacts always fail **Recipient not
human-owned**.

An email can't be saved to your drafts folder until the Space has an
unsubscribe line. Unsubscribe requests arrive as replies in your mailbox; add
those people to the [suppression list](#keep-a-suppression-list).

## Save your changes

1. Select **Save GTM settings**.

The tab shows "GTM settings saved. Drafts checked again:" with the number of
pending drafts in the Space that were checked against the new send policy. A
pending draft that now breaks a rule can't be approved; one that now passes
can. Approved and rejected drafts keep the checks they were decided on.

**Tone**, **Example email**, **Who to write to**, **Target companies** and
**Offer** apply to research started after you save.

**Discard** puts back the saved settings. If you leave the tab with unsaved
changes, NorthGTM asks first: **Keep editing** or **Discard changes**.

> **An archived Space is read-only.** Its GTM settings show but can't be
> changed.

## Connect a mailbox

A Space can have one mailbox. Approved emails are saved to its drafts folder,
and you send them from your mail app. NorthGTM never sends. The **Mailbox**
section is on the Space's settings tab in the desktop app only.

1. Select **Set up mailbox**.
2. Enter **IMAP server**, **Port**, **Security** (**TLS** on port 993 or
   **STARTTLS** on port 143, or any port your provider gives), **Username**,
   **App password**, **Sender name** and **Sender address**.
3. Leave **Drafts folder** empty to use the folder your mail server marks as
   Drafts, or enter its name.
4. Select **Test and save**.

NorthGTM connects, logs in and finds the drafts folder, and saves the mailbox
only if every step works. Each step has 20 seconds. The section then shows the
sender and server; the password is never shown again.

The password is encrypted with your operating system's keychain and kept on
this computer, not in NorthGTM's database. If the computer can't encrypt it,
the section says "This computer can't encrypt the mailbox password, so a
mailbox can't be saved."

Use an app password from your mail provider. Gmail gives one only with 2-Step
Verification on. Mailboxes that allow only OAuth sign-in, such as Microsoft
365 work accounts, can't be used yet.

**Change** opens the form with the saved values; enter the app password
again. **Remove mailbox** deletes the settings and the stored password;
records of earlier saves stay.

## Keep a suppression list

Drafts to an address or domain on the Space's **Suppression list** fail
**Recipient not suppressed**, so they can't be approved or saved.

- **Add:** enter `name@example.com` or `@example.com` and select **Add**.
- **Import:** a CSV file with an `email` column, up to 1 MB and 10,000 rows.
  The result says how many were added, already on the list and skipped.
- **Remove:** select the remove button on a row and confirm.
- **Find:** the list shows the newest 100 entries and the total; **Find**
  searches all of them.

After each change, pending drafts in the Space are checked again, and the list
says how many.

In **Review**, **Suppress recipient** on a saved item adds its recipient in
one step. See
[Save to drafts](reviewing-drafts.md#save-to-drafts).

## Connect HubSpot

A Space can import companies and their contacts from one HubSpot account.
NorthGTM only reads from HubSpot; it never changes your HubSpot data. The
**HubSpot** section is on the Space's settings tab in the desktop app only.

1. In HubSpot, create a service key under **Development** > **Keys** >
   **Service keys** with the scopes `crm.objects.companies.read` and
   `crm.objects.contacts.read`. A token from an existing private app with the
   same scopes also works.
2. In NorthGTM, select **Connect HubSpot**, paste the key into **Service
   key** and select **Test and save**.

NorthGTM reads one company and one contact to test the key, and saves the
connection only if both reads work. Each request has 20 seconds. The section
then says "Connected." and, once an import has run, when it ran and how it
ended. The key is never shown again.

The key is encrypted with your operating system's keychain and kept on this
computer, not in NorthGTM's database. If the computer can't encrypt it, the
section says "This computer can't encrypt the HubSpot key, so it can't be
saved."

**Change key** keeps the stored key until a new one passes the test.
**Remove connection** deletes the stored key and cancels a running import;
imported accounts and contacts stay.

To import, see
[Import accounts from HubSpot](researching-accounts.md#import-accounts-from-hubspot).

## Set GTM defaults for new Spaces

Give every new Space the same starting **Who to write to** and **Offer**.

1. Open **Settings** > **General**.
2. Under **GTM defaults for new Spaces**, enter **Who to write to** and
   **Offer**.
3. Select **Save defaults**.

A Space whose GTM settings were never saved opens with these filled in. You
still save them in each Space. The defaults are kept on this device.

## Switch between Spaces

The Space switcher at the top of the GTM sidebar shows the current Space.
Select it and choose another Space to see that Space's **Home**,
**Accounts** and **Review**. New research starts in the current Space.

## Move older accounts into a Space

Accounts researched before Spaces had GTM settings, or while no Space existed,
are listed under **No Space** at the top of **Accounts** and **Review**.

1. Find the account under **No Space**.
2. Select **Move to** followed by the Space name, or **Move all to** to move
   every account in the group.

The group lists 100 accounts at a time, with **Show {n} more accounts**;
**Move all to** moves every one, including those not shown.

The account's runs and drafts join the current Space. Its pending drafts are
checked against the Space's send policy and appear in **Review** and on
**Home**.

## Delete old records

A Space can delete runs older than a set number of days, and lists every
deletion under **Deleted records**. See
[Delete GTM data](deleting-gtm-data.md#delete-old-records).

## Next steps

- [Research an account](researching-accounts.md)
- [Review and approve drafts](reviewing-drafts.md)
- [Draft checks and approval](../06-technical/approval-and-send-policy.md)
