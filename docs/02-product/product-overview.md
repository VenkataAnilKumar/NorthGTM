# NorthGTM: GTM agent platform

Status: Current · Updated: 2026-12-06

NorthGTM is a local-first, GTM-first agent platform for revenue, marketing,
sales and RevOps teams. Agents research accounts and draft outreach with a
cited source for every claim; a person approves every draft, and nothing is
sent without that approval.

The app is built GTM-first: it opens on GTM work, a Space is a GTM workspace,
and a Session is work on an account or a campaign. Open-ended Sessions remain
available as a secondary tool.

## Documents

- [Product features and user interface](../05-design/product-features-and-ui.md): what
  is built, partial and planned, with every screen.
- [UI build plan](../05-design/ui-build-plan.md): the order and detail for building the
  GTM-first screens.
- [Product requirements (PRD)](../04-specs/prd.md): goals, personas, requirements and
  milestones.
- [Feature catalog and naming](./product-catalogue.md): features by status and the
  names the UI uses.
- [Terminology contract](../product-terminology.md)
- [Design system guideline](../design-system/design.md)
- [Model capabilities](../model-capabilities.md)

## How the platform maps to GTM work

| Platform layer                    | Code                                                             | GTM role                                                                   | Status  |
| --------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------- | ------- |
| Spaces (`Space → Session → Task`) | `src/store/spaceStore.ts`, `server/app/domains/space`            | A Space is a GTM workspace: ICP, brand voice, send policy, CRM and mailbox | Partial |
| Playbook runner                   | `libs/gtm`, `content/playbooks/`                                 | Runs a playbook step by step and ends with a draft in Review               | Built   |
| Engine boundary                   | `libs/engine` (CAMEL adapter in `camel_adapter.py`)              | GTM code reaches agents only through `AgentRunner`                         | Built   |
| GTM API and store                 | `backend/app/gtm/`                                               | Playbook runs, review items and decisions, stored locally in SQLite        | Built   |
| GTM UI                            | `src/features/gtm/`, route `/gtm`                                | Accounts, account page, research dialog, Review                            | Built   |
| Multi-agent workforce             | `backend/app/agent/`                                             | Researcher, Writer and Analyst as worker presets inside Sessions           | Planned |
| MCP and connectors                | `backend/app/controller/mcp_controller.py`                       | CRM, mailbox and enrichment connections for a Space                        | Planned |
| Triggers and automation           | `src/components/Trigger`, `server/app/domains/trigger`           | Scheduled and signal-driven playbook runs                                  | Planned |
| Memory                            | `backend/app/memory/`, `backend/app/lightweight_memory/`         | Space-scoped GTM context                                                   | Planned |
| Embedded browser and terminal     | `src/components/BrowserAgentWorkspace`, `TerminalAgentWorkspace` | Live web research and RevOps analysis in Sessions                          | Built   |

## Roadmap

1. **GTM core (built, unreleased):** one playbook (account research and
   outreach draft), cited briefs, draft checks, Review with approve and
   reject, Accounts and account page.
2. **GTM-first UI:** Home, Space as a GTM workspace, account and campaign
   Sessions with agent roles, GTM onboarding and empty states. See the
   [UI build plan](../05-design/ui-build-plan.md).
3. **Research depth:** search and browser tools for GTM runs, buying signals,
   account import from CSV or CRM.
4. **More playbooks:** competitive battlecard, outbound sequence, launch kit,
   weekly pipeline digest.
5. **Sending:** send approved drafts through a connected mailbox; never
   without approval.
