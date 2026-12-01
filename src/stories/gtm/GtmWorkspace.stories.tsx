// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

/**
 * Concept only: the proposed GTM Agent Workspace, composed from existing
 * shared primitives and semantic tokens. Copy is inline sample data for
 * review; a shipped version moves every string into i18n keys.
 */

import ContentHeader from '@/components/Layout/ContentHeader';
import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tag } from '@/components/ui/tag';
import { Textarea } from '@/components/ui/textarea';
import '@/i18n';
import {
  applyThemeContractV2,
  createDefaultThemeContractV2,
} from '@/lib/themeTokens';
import { cn } from '@/lib/utils';
import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  ArrowUp,
  BarChart3,
  BookOpen,
  Building2,
  Check,
  Compass,
  Download,
  FileText,
  Folder,
  Home,
  Inbox,
  Layers,
  type LucideIcon,
  Mail,
  Megaphone,
  Plus,
  Rocket,
  Search,
  Send,
  Settings,
  Shield,
  Swords,
  Target,
  Upload,
  Users,
  Zap,
} from 'lucide-react';
import { useEffect } from 'react';

function applyTheme(mode: 'light' | 'dark') {
  document.documentElement.setAttribute('data-theme', mode);
  applyThemeContractV2(
    createDefaultThemeContractV2(mode, { themeId: 'northgtm' }),
    document.documentElement
  );
}

const CARD =
  'rounded-ds-card border-x border-y border border-ds-hairline-subtle-default bg-ds-neutral-subtle-default p-ds-card-inset';

/* ---------------------------------------------------------------- data */

const SQUAD: { name: string; role: string; icon: LucideIcon }[] = [
  { name: 'Scout', role: 'Account research', icon: Compass },
  { name: 'Outreach', role: 'Sequences', icon: Mail },
  { name: 'Briefing', role: 'Collateral', icon: FileText },
  { name: 'Telemetry', role: 'RevOps analytics', icon: BarChart3 },
  { name: 'Amplify', role: 'Social', icon: Megaphone },
];

const VAULT: { file: string; label: string; ready: boolean }[] = [
  { file: 'icp.md', label: 'ICP', ready: true },
  { file: 'positioning.md', label: 'Positioning', ready: true },
  { file: 'brand-voice.md', label: 'Brand voice', ready: true },
  { file: 'competitors.md', label: 'Competitors', ready: true },
  { file: 'personas.md', label: 'Personas', ready: false },
];

const PLAYBOOKS: {
  title: string;
  description: string;
  icon: LucideIcon;
  agents: string;
  output: string;
}[] = [
  {
    title: 'ICP account research',
    description: 'Find and enrich target accounts with live buying signals.',
    icon: Target,
    agents: 'Scout',
    output: 'accounts.csv',
  },
  {
    title: 'Competitive battlecard',
    description: 'Strengths, gaps, pricing signals and objection handling.',
    icon: Swords,
    agents: 'Scout · Briefing',
    output: 'battlecard.md',
  },
  {
    title: 'Outbound sequence',
    description: '4-touch email and LinkedIn sequence per persona.',
    icon: Send,
    agents: 'Outreach',
    output: 'sequence.md',
  },
  {
    title: 'Launch kit',
    description: 'Positioning brief, blog draft, social posts and FAQ.',
    icon: Rocket,
    agents: 'Briefing · Amplify',
    output: 'launch-kit/',
  },
  {
    title: 'Weekly pipeline digest',
    description: 'Stage conversion, velocity and at-risk deals from CRM.',
    icon: BarChart3,
    agents: 'Telemetry',
    output: 'pipeline-digest.md',
  },
];

const ACCOUNTS = [
  {
    name: 'Ledgerline',
    industry: 'Payments',
    size: '420',
    signal: 'Hiring 6 SDRs',
    fit: 92,
    contact: 'VP Sales',
  },
  {
    name: 'Northwind Pay',
    industry: 'Banking infra',
    size: '1,150',
    signal: 'Series C, Oct',
    fit: 88,
    contact: 'CRO',
  },
  {
    name: 'Clearbook',
    industry: 'Accounting',
    size: '260',
    signal: 'New EU entity',
    fit: 81,
    contact: 'Head of RevOps',
  },
  {
    name: 'Tallyforge',
    industry: 'Spend mgmt',
    size: '780',
    signal: 'Switched CRM',
    fit: 76,
    contact: 'VP Marketing',
  },
  {
    name: 'Fernvault',
    industry: 'Wealth tech',
    size: '340',
    signal: 'Pricing page change',
    fit: 64,
    contact: 'Founder',
  },
];

/* --------------------------------------------------------------- shell */

function Rail() {
  return (
    <nav
      aria-label="Spaces"
      className="flex w-12 shrink-0 flex-col items-center gap-ds-8 border-y-0 border-r border-l-0 border-ds-hairline-subtle-default py-ds-12"
    >
      <Button
        variant="ghost"
        size="md"
        buttonContent="icon-only"
        buttonRadius="shell"
        aria-label="Home"
      >
        <DsIcon icon={Home} />
      </Button>
      <Button
        variant="secondary"
        size="md"
        buttonContent="icon-only"
        buttonRadius="shell"
        aria-label="Q1 FinTech outbound"
      >
        <DsIcon icon={Target} />
      </Button>
      <Button
        variant="ghost"
        size="md"
        buttonContent="icon-only"
        buttonRadius="shell"
        aria-label="Acme account"
      >
        <DsIcon icon={Building2} />
      </Button>
      <Button
        variant="ghost"
        size="md"
        buttonContent="icon-only"
        buttonRadius="shell"
        aria-label="New Space"
      >
        <DsIcon icon={Plus} />
      </Button>
      <div className="flex-1" />
      <Button
        variant="ghost"
        size="md"
        buttonContent="icon-only"
        buttonRadius="shell"
        aria-label="Settings"
      >
        <DsIcon icon={Settings} />
      </Button>
    </nav>
  );
}

function NavRow({
  icon,
  label,
  selected,
  meta,
}: {
  icon: LucideIcon;
  label: string;
  selected?: boolean;
  meta?: string;
}) {
  return (
    <Button
      variant={selected ? 'secondary' : 'ghost'}
      size="md"
      className="w-full justify-start"
      aria-current={selected ? 'page' : undefined}
    >
      <DsIcon icon={icon} />
      <span className="flex-1 text-left">{label}</span>
      {meta ? (
        <Tag
          size="xs"
          variant="primary"
          emphasis="default"
          text={meta}
          aria-hidden
        />
      ) : null}
    </Button>
  );
}

function SpaceSidebar({ active }: { active: 'home' | 'session' }) {
  return (
    <aside className="flex w-60 shrink-0 flex-col gap-ds-4 border-y-0 border-r border-l-0 border-ds-hairline-subtle-default px-ds-8 py-ds-12">
      <div className="flex items-center gap-ds-8 px-ds-8 pb-ds-8">
        <DsText as="span" role="base" weight="semibold" className="flex-1">
          Q1 FinTech outbound
        </DsText>
        <Tag
          size="xs"
          variant="primary"
          emphasis="default"
          tone="information"
          text="Campaign"
        />
      </div>
      <NavRow icon={Plus} label="New session" />
      <NavRow icon={Layers} label="Playbooks" selected={active === 'home'} />
      <NavRow icon={Shield} label="ICP Vault" meta="4/5" />
      <NavRow icon={Users} label="Accounts" meta="38" />
      <NavRow icon={Folder} label="Files" />
      <NavRow icon={Zap} label="Signal triggers" meta="2" />
      <NavRow icon={Inbox} label="Approvals" meta="3" />
      <div className="mt-ds-12 px-ds-8 pb-ds-4">
        <DsText as="span" role="meta" className="text-ds-ink-muted-default">
          Sessions
        </DsText>
      </div>
      <NavRow
        icon={Target}
        label="Fintech accounts — wave 1"
        selected={active === 'session'}
      />
      <NavRow icon={Swords} label="Battlecard: Brex vs us" />
      <NavRow icon={Send} label="VP Sales sequence" />
    </aside>
  );
}

function SquadStrip() {
  return (
    <div
      className="flex flex-wrap items-center gap-ds-6"
      aria-label="GTM Squad"
    >
      {SQUAD.map((agent) => (
        <Tag
          key={agent.name}
          size="sm"
          variant="primary"
          emphasis="default"
          icon={<DsIcon icon={agent.icon} recipe="main-compact" />}
          text={agent.name}
        />
      ))}
    </div>
  );
}

/* --------------------------------------------------------- space home */

function GtmSpaceHome() {
  return (
    <main className="flex min-w-0 flex-1 flex-col">
      <ContentHeader
        title="Q1 FinTech outbound"
        actions={
          <>
            <Button variant="ghost" size="sm">
              <DsIcon icon={Upload} />
              Import CRM list
            </Button>
            <Button variant="primary" size="sm">
              <DsIcon icon={Plus} />
              New session
            </Button>
          </>
        }
      />
      <div className="scrollbar-always-visible flex flex-1 flex-col gap-ds-24 overflow-y-auto px-ds-32 py-ds-24">
        {/* ICP Vault */}
        <section aria-labelledby="vault-h" className={CARD}>
          <div className="flex items-center gap-ds-8 pb-ds-12">
            <DsIcon icon={Shield} />
            <DsText
              as="h2"
              id="vault-h"
              role="body-large"
              weight="semibold"
              className="flex-1"
            >
              ICP Vault
            </DsText>
            <DsText as="span" role="meta" className="text-ds-ink-muted-default">
              Every agent reads this before it writes
            </DsText>
          </div>
          <ul className="m-0 flex list-none flex-wrap gap-ds-8 p-0">
            {VAULT.map((item) => (
              <li key={item.file}>
                <Tag
                  variant="primary"
                  emphasis="default"
                  tone={item.ready ? 'success' : 'warning'}
                  icon={
                    <DsIcon
                      icon={item.ready ? Check : Plus}
                      recipe="main-compact"
                    />
                  }
                  text={item.ready ? item.label : `${item.label} — add`}
                />
              </li>
            ))}
          </ul>
        </section>

        {/* Composer */}
        <section
          aria-label="Start a GTM session"
          className={cn(CARD, 'flex flex-col gap-ds-12')}
        >
          <Textarea
            variant="plain"
            aria-label="Describe a GTM goal"
            placeholder="Describe a GTM goal — e.g. “Find 30 Series B FinTechs hiring SDRs and draft a VP Sales sequence”"
          />
          <div className="flex items-center gap-ds-8">
            <SquadStrip />
            <div className="flex-1" />
            <Button variant="ghost" size="sm">
              <DsIcon icon={Shield} />
              Ask before sending
            </Button>
            <Button
              variant="primary"
              size="md"
              buttonContent="icon-only"
              aria-label="Start session"
            >
              <DsIcon icon={ArrowUp} />
            </Button>
          </div>
        </section>

        {/* Playbooks */}
        <section
          aria-labelledby="playbooks-h"
          className="flex flex-col gap-ds-12"
        >
          <div className="flex items-center">
            <DsText
              as="h2"
              id="playbooks-h"
              role="body-large"
              weight="semibold"
              className="flex-1"
            >
              Playbooks
            </DsText>
            <Button variant="text" size="sm">
              <DsIcon icon={BookOpen} />
              Browse library
            </Button>
          </div>
          <ul className="m-0 grid list-none grid-cols-3 gap-ds-12 p-0">
            {PLAYBOOKS.map((pb) => (
              <li key={pb.title} className={cn(CARD, 'flex flex-col gap-ds-8')}>
                <div className="flex items-center gap-ds-8">
                  <DsIcon icon={pb.icon} />
                  <DsText as="h3" role="base" weight="semibold">
                    {pb.title}
                  </DsText>
                </div>
                <DsText
                  as="p"
                  role="base"
                  className="text-ds-ink-muted-default"
                >
                  {pb.description}
                </DsText>
                <div className="mt-auto flex items-center gap-ds-6 pt-ds-8">
                  <Tag
                    size="xs"
                    variant="primary"
                    emphasis="default"
                    text={pb.agents}
                  />
                  <Tag
                    size="xs"
                    variant="outline"
                    icon={<DsIcon icon={FileText} recipe="main-compact" />}
                    text={pb.output}
                  />
                  <div className="flex-1" />
                  <Button variant="secondary" size="sm">
                    Run
                  </Button>
                </div>
              </li>
            ))}
            <li
              className={cn(
                CARD,
                'flex flex-col items-start justify-center gap-ds-8'
              )}
            >
              <DsText as="h3" role="base" weight="semibold">
                Your own playbook
              </DsText>
              <DsText as="p" role="base" className="text-ds-ink-muted-default">
                Turn any finished session into a reusable playbook.
              </DsText>
              <Button variant="outline" size="sm">
                <DsIcon icon={Plus} />
                Create playbook
              </Button>
            </li>
          </ul>
        </section>

        {/* Deliverables */}
        <section
          aria-labelledby="deliverables-h"
          className="flex flex-col gap-ds-12"
        >
          <DsText
            as="h2"
            id="deliverables-h"
            role="body-large"
            weight="semibold"
          >
            Recent deliverables
          </DsText>
          <ul className={cn(CARD, 'flex list-none flex-col gap-ds-4 p-ds-8')}>
            {[
              {
                icon: Target,
                name: 'accounts-wave-1.csv',
                meta: '38 accounts · Scout',
                status: 'Ready',
                tone: 'success' as const,
              },
              {
                icon: Send,
                name: 'vp-sales-sequence.md',
                meta: '4 touches · Outreach',
                status: 'Needs approval',
                tone: 'warning' as const,
              },
              {
                icon: Swords,
                name: 'battlecard-brex.md',
                meta: 'Updated 2h ago · Briefing',
                status: 'Ready',
                tone: 'success' as const,
              },
            ].map((d) => (
              <li
                key={d.name}
                className="flex items-center gap-ds-12 rounded-ds-field px-ds-8 py-ds-8"
              >
                <DsIcon icon={d.icon} />
                <DsText
                  as="span"
                  role="base"
                  weight="medium"
                  className="flex-1"
                >
                  {d.name}
                </DsText>
                <DsText
                  as="span"
                  role="meta"
                  className="text-ds-ink-muted-default"
                >
                  {d.meta}
                </DsText>
                <Tag
                  size="xs"
                  variant="primary"
                  emphasis="default"
                  tone={d.tone}
                  text={d.status}
                />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}

/* ------------------------------------------------------ playbook run */

function SquadProgress() {
  const steps = [
    {
      agent: 'Scout',
      task: 'Search FinTech Series B–C, 200–1,500 staff',
      state: 'Done',
      tone: 'success' as const,
    },
    {
      agent: 'Scout',
      task: 'Enrich 38 accounts with hiring + funding signals',
      state: 'Done',
      tone: 'success' as const,
    },
    {
      agent: 'Telemetry',
      task: 'Score fit against icp.md',
      state: 'Done',
      tone: 'success' as const,
    },
    {
      agent: 'Outreach',
      task: 'Draft VP Sales sequence for top 10',
      state: 'Running',
      tone: 'information' as const,
    },
    {
      agent: 'Outreach',
      task: 'Push contacts to HubSpot',
      state: 'Waiting for approval',
      tone: 'warning' as const,
    },
  ];
  return (
    <ol
      className="m-0 flex list-none flex-col gap-ds-4 p-0"
      aria-label="Squad progress"
    >
      {steps.map((s, i) => (
        <li
          key={i}
          className="flex items-start gap-ds-8 rounded-ds-field px-ds-8 py-ds-6"
        >
          <Tag size="xs" variant="primary" emphasis="default" text={s.agent} />
          <DsText as="span" role="base" className="flex-1">
            {s.task}
          </DsText>
          <Tag
            size="xs"
            variant="primary"
            emphasis="default"
            tone={s.tone}
            text={s.state}
          />
        </li>
      ))}
    </ol>
  );
}

function GtmPlaybookSession() {
  return (
    <main className="flex min-w-0 flex-1">
      {/* Conversation */}
      <section
        aria-label="Session"
        className="flex w-[26rem] shrink-0 flex-col border-y-0 border-r border-l-0 border-ds-hairline-subtle-default"
      >
        <ContentHeader title="Fintech accounts — wave 1" />
        <div className="scrollbar-always-visible flex flex-1 flex-col gap-ds-16 overflow-y-auto px-ds-16 py-ds-16">
          <div className="self-end rounded-ds-card bg-ds-neutral-default-default px-ds-12 py-ds-8">
            <DsText as="p" role="base">
              Run ICP account research: Series B–C FinTech, US + UK, hiring
              sales. Then draft a VP Sales sequence for the top 10.
            </DsText>
          </div>
          <div className="flex flex-col gap-ds-8">
            <div className="flex items-center gap-ds-8">
              <DsIcon icon={Layers} />
              <DsText as="span" role="base" weight="semibold">
                Playbook · ICP account research → Outbound sequence
              </DsText>
            </div>
            <DsText as="p" role="base" className="text-ds-ink-muted-default">
              Using icp.md, positioning.md and brand-voice.md from this Space.
            </DsText>
          </div>
          <SquadProgress />
          <div className={cn(CARD, 'flex flex-col gap-ds-8')}>
            <div className="flex items-center gap-ds-8">
              <DsIcon icon={Shield} />
              <DsText
                as="span"
                role="base"
                weight="semibold"
                className="flex-1"
              >
                Approval needed
              </DsText>
              <Tag
                size="xs"
                variant="primary"
                emphasis="default"
                tone="warning"
                text="CRM write"
              />
            </div>
            <DsText as="p" role="base">
              Outreach wants to create 10 contacts and 1 sequence in HubSpot.
              Nothing is sent to prospects.
            </DsText>
            <div className="flex gap-ds-8">
              <Button variant="primary" size="sm">
                Approve
              </Button>
              <Button variant="secondary" size="sm">
                Review first
              </Button>
            </div>
          </div>
        </div>
        <div className="border-x-0 border-t border-b-0 border-ds-hairline-subtle-default p-ds-12">
          <Textarea
            variant="outlined"
            size="sm"
            aria-label="Message the squad"
            placeholder="Ask the squad to refine, filter or continue…"
          />
        </div>
      </section>

      {/* Deliverable viewer */}
      <section
        aria-label="Deliverable"
        className="flex min-w-0 flex-1 flex-col"
      >
        <ContentHeader
          title="accounts-wave-1.csv"
          actions={
            <>
              <Button variant="ghost" size="sm">
                <DsIcon icon={Download} />
                Export CSV
              </Button>
              <Button variant="secondary" size="sm">
                <DsIcon icon={Upload} />
                Push to HubSpot
              </Button>
            </>
          }
        />
        <div className="flex items-center gap-ds-8 px-ds-16 py-ds-12">
          <Tag variant="primary" emphasis="default" text="38 accounts" />
          <Tag
            variant="primary"
            emphasis="default"
            tone="success"
            text="24 strong fit"
          />
          <Tag variant="primary" emphasis="default" text="Sorted by fit" />
          <div className="flex-1" />
          <Button variant="ghost" size="sm">
            <DsIcon icon={Search} />
            Filter
          </Button>
        </div>
        <div className="scrollbar-always-visible flex-1 overflow-auto px-ds-16">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead>Industry</TableHead>
                <TableHead>Employees</TableHead>
                <TableHead>Buying signal</TableHead>
                <TableHead>Fit</TableHead>
                <TableHead>Best contact</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ACCOUNTS.map((a) => (
                <TableRow key={a.name}>
                  <TableCell>
                    <DsText as="span" role="base" weight="medium">
                      {a.name}
                    </DsText>
                  </TableCell>
                  <TableCell>{a.industry}</TableCell>
                  <TableCell>{a.size}</TableCell>
                  <TableCell>
                    <Tag
                      size="xs"
                      variant="primary"
                      emphasis="default"
                      tone="information"
                      icon={<DsIcon icon={Zap} recipe="main-compact" />}
                      text={a.signal}
                    />
                  </TableCell>
                  <TableCell>
                    <Tag
                      size="xs"
                      variant="primary"
                      emphasis="default"
                      tone={
                        a.fit >= 80
                          ? 'success'
                          : a.fit >= 70
                            ? 'neutral'
                            : 'warning'
                      }
                      text={`${a.fit}`}
                    />
                  </TableCell>
                  <TableCell>{a.contact}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className={cn(CARD, 'my-ds-16 flex flex-col gap-ds-8')}>
            <div className="flex items-center gap-ds-8">
              <DsIcon icon={Mail} />
              <DsText
                as="span"
                role="base"
                weight="semibold"
                className="flex-1"
              >
                Sequence preview · Ledgerline · VP Sales
              </DsText>
              <Tag
                size="xs"
                variant="primary"
                emphasis="default"
                tone="information"
                text="Drafting"
              />
            </div>
            <ol className="m-0 flex list-none gap-ds-8 p-0">
              {[
                'Day 1 · Email',
                'Day 3 · LinkedIn',
                'Day 6 · Email',
                'Day 10 · Break-up',
              ].map((step) => (
                <li key={step}>
                  <Tag size="xs" variant="outline" text={step} />
                </li>
              ))}
            </ol>
            <DsText as="p" role="base" className="text-ds-ink-muted-default">
              “Saw Ledgerline is hiring six SDRs this quarter — teams scaling
              that fast usually hit a research bottleneck before they hit a
              headcount one…”
            </DsText>
          </div>
        </div>
      </section>
    </main>
  );
}

/* ---------------------------------------------------------------- frame */

function Frame({
  mode,
  view,
}: {
  mode: 'light' | 'dark';
  view: 'home' | 'session';
}) {
  useEffect(() => applyTheme(mode), [mode]);
  return (
    <div
      data-theme={mode}
      className="fixed inset-0 flex overflow-hidden bg-ds-neutral-muted-default text-ds-ink-default-default"
    >
      <Rail />
      <SpaceSidebar active={view} />
      <div className="flex min-w-0 flex-1 bg-ds-neutral-subtle-default">
        {view === 'home' ? <GtmSpaceHome /> : <GtmPlaybookSession />}
      </div>
    </div>
  );
}

const meta: Meta<typeof Frame> = {
  title: 'Concepts/GTM Agent Workspace',
  component: Frame,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
};
export default meta;
type Story = StoryObj<typeof Frame>;

export const SpaceHome: Story = { args: { mode: 'light', view: 'home' } };
export const PlaybookSession: Story = {
  args: { mode: 'light', view: 'session' },
};
export const SpaceHomeDark: Story = { args: { mode: 'dark', view: 'home' } };
export const PlaybookSessionDark: Story = {
  args: { mode: 'dark', view: 'session' },
};
