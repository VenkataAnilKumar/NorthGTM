# NorthGTM guides

Status: Draft · Updated: 2026-12-06

These guides show you how to install NorthGTM on your own machine, research an
account, review the draft it writes, and fix common problems. They describe what
the app does today. Where a feature is not built yet, the guide says so.

## Guides

| Guide                                             | Read it when you want to                                                  |
| ------------------------------------------------- | ------------------------------------------------------------------------- |
| [Getting started](./getting-started.md)           | Install and run NorthGTM, set up a model, and research your first account |
| [Researching accounts](./researching-accounts.md) | Fill in the Research account dialog and read the Account page             |
| [Reviewing drafts](./reviewing-drafts.md)         | Approve or reject drafts in Review and understand each check              |
| [Security and privacy](./security-and-privacy.md) | Know what stays on your machine, what leaves it, and the current limits   |
| [Troubleshooting](./troubleshooting.md)           | Fix a failed run, a disabled Approve button, or a backend that is down    |

## Status labels

The guides use the same status labels as the
[feature catalog](../02-product/product-catalogue.md).

| Status      | Meaning                                     |
| ----------- | ------------------------------------------- |
| **Built**   | Works in the app today.                     |
| **Partial** | Some of it works; the guide states the gap. |
| **Planned** | Designed, not built. Not available yet.     |

## Words used in these guides

- **Space → Session → Task** is how the app organizes general agent work. The
  GTM screens (Accounts and Review) are not tied to a Space yet.
- **Account:** a company you have researched, shown once per website domain.
- **Run:** one execution of a playbook, for example one research of one
  account. A run is not a Session.
- **Research brief:** what the agent found, with a source for each claim and a
  list of unknowns.
- **Draft:** the outreach message the agent wrote from the brief. A draft is
  never sent by NorthGTM today.

## Related documents

- [Product features and user interface](../05-design/product-features-and-ui.md)
- [Terminology contract](../product-terminology.md)
- [Model capabilities](../model-capabilities.md)
- [Security policy](../../SECURITY.md)
