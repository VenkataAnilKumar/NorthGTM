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
 * Concept v2 — GTM Agent Workspace (outbound motion).
 *
 * Information architecture: Context → Signals → Accounts → Plays → Review.
 * The account table is home; agents are columns inside it; every claim
 * carries a dated source; nothing reaches a prospect or the CRM without a
 * person approving it in Review. Chat is a side panel, not the home.
 *
 * Concept only: composed from shared primitives and semantic tokens. Copy
 * and data are inline samples; a shipped version moves strings to i18n.
 */

import ContentHeader from '@/components/Layout/ContentHeader';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
  AlertTriangle,
  Bot,
  Building2,
  Check,
  ChevronDown,
  Clock,
  Database,
  ExternalLink,
  FileText,
  Filter,
  FlaskConical,
  History,
  Inbox,
  Link2,
  Mail,
  MessageSquare,
  Pencil,
  Play,
  Plus,
  Radio,
  Settings,
  Shield,
  Sparkles,
  Upload,
  User,
  Workflow,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

function applyTheme(mode: 'light' | 'dark') {
  document.documentElement.setAttribute('data-theme', mode);
  applyThemeContractV2(
    createDefaultThemeContractV2(mode, { themeId: 'northgtm' }),
    document.documentElement
  );
}

type Tone = 'neutral' | 'success' | 'warning' | 'error' | 'information';

const CARD =
  'rounded-ds-card border-x border-y border-ds-hairline-subtle-default bg-ds-neutral-subtle-default p-ds-card-inset';
const DIVIDER_R =
  'border-y-0 border-r border-l-0 border-ds-hairline-subtle-default';
const DIVIDER_L =
  'border-y-0 border-r-0 border-l border-ds-hairline-subtle-default';
const DIVIDER_T =
  'border-x-0 border-t border-b-0 border-ds-hairline-subtle-default';
const LIST = 'm-0 list-none p-0';

function Pill({
  text,
  tone = 'neutral',
  icon,
  outline,
}: {
  text: string;
  tone?: Tone;
  icon?: LucideIcon;
  outline?: boolean;
}) {
  return (
    <Tag
      size="xs"
      variant={outline ? 'outline' : 'primary'}
      emphasis="default"
      tone={tone}
      text={text}
      icon={icon ? <DsIcon icon={icon} recipe="main-compact" /> : undefined}
    />
  );
}

function Muted({ children }: { children: ReactNode }) {
  return (
    <DsText as="span" role="meta" className="text-ds-ink-muted-default">
      {children}
    </DsText>
  );
}

/* ================================================================ shell */

const NAV: {
  id: string;
  label: string;
  icon: LucideIcon;
  count?: string;
  tone?: Tone;
}[] = [
  { id: 'accounts', label: 'Accounts', icon: Building2, count: '142' },
  { id: 'signals', label: 'Signals', icon: Radio, count: '12' },
  { id: 'plays', label: 'Plays', icon: Workflow, count: '3' },
  { id: 'review', label: 'Review', icon: Inbox, count: '7', tone: 'warning' },
  { id: 'context', label: 'Context', icon: Shield },
  { id: 'agents', label: 'Agents', icon: Bot },
  { id: 'runs', label: 'Runs', icon: History },
  { id: 'files', label: 'Files', icon: FileText },
];

function Rail() {
  const items: { icon: LucideIcon; label: string; selected?: boolean }[] = [
    { icon: Zap, label: 'FinTech Series B outbound', selected: true },
    { icon: Building2, label: 'Strategic accounts' },
    { icon: Plus, label: 'New Space' },
  ];
  return (
    <nav
      aria-label="Spaces"
      className={cn(
        'flex w-12 shrink-0 flex-col items-center gap-ds-8 py-ds-12',
        DIVIDER_R
      )}
    >
      {items.map((i) => (
        <Button
          key={i.label}
          variant={i.selected ? 'secondary' : 'ghost'}
          size="md"
          buttonContent="icon-only"
          buttonRadius="shell"
          aria-label={i.label}
          aria-current={i.selected ? 'true' : undefined}
        >
          <DsIcon icon={i.icon} />
        </Button>
      ))}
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

function Sidebar({ active }: { active: string }) {
  return (
    <aside
      className={cn(
        'flex w-56 shrink-0 flex-col gap-ds-2 px-ds-8 py-ds-12',
        DIVIDER_R
      )}
    >
      <Button
        variant="ghost"
        size="md"
        className="mb-ds-8 w-full justify-start"
      >
        <span className="flex-1 truncate text-left font-semibold">
          FinTech Series B outbound
        </span>
        <DsIcon icon={ChevronDown} />
      </Button>
      {NAV.map((n) => (
        <Button
          key={n.id}
          variant={active === n.id ? 'secondary' : 'ghost'}
          size="md"
          className="w-full justify-start"
          aria-current={active === n.id ? 'page' : undefined}
        >
          <DsIcon icon={n.icon} />
          <span className="flex-1 text-left">{n.label}</span>
          {n.count ? <Pill text={n.count} tone={n.tone} /> : null}
        </Button>
      ))}
      <div className="flex-1" />
      <div className={cn(CARD, 'flex flex-col gap-ds-6')}>
        <div className="flex items-center gap-ds-6">
          <DsIcon icon={Shield} />
          <DsText as="span" role="base" weight="semibold">
            Send policy
          </DsText>
        </div>
        <DsText as="p" role="meta" className="text-ds-ink-muted-default">
          Every email and CRM write waits for a person. VP+ is always
          human-written.
        </DsText>
      </div>
    </aside>
  );
}

function AssistantRail() {
  return (
    <aside
      aria-label="Assistant"
      className={cn('flex w-72 shrink-0 flex-col', DIVIDER_L)}
    >
      <ContentHeader
        title="Assistant"
        actions={
          <Button
            variant="ghost"
            size="sm"
            buttonContent="icon-only"
            aria-label="Close assistant"
          >
            <DsIcon icon={X} />
          </Button>
        }
      />
      <div className="scrollbar-always-visible flex flex-1 flex-col gap-ds-12 overflow-y-auto p-ds-12">
        <div className="self-end rounded-ds-card bg-ds-neutral-default-default px-ds-12 py-ds-8">
          <DsText as="p" role="base">
            Add a column: does the company sell to mid-market banks?
          </DsText>
        </div>
        <div className="flex flex-col gap-ds-8">
          <DsText as="p" role="base">
            I drafted an agent column <b>Sells to banks</b> (yes / no / unknown,
            with a source). Test it on 5 rows before running all 142?
          </DsText>
          <div className={cn(CARD, 'flex flex-col gap-ds-6')}>
            <div className="flex items-center gap-ds-6">
              <DsIcon icon={Bot} />
              <DsText
                as="span"
                role="base"
                weight="semibold"
                className="flex-1"
              >
                Sells to banks
              </DsText>
              <Pill text="draft" />
            </div>
            <Muted>Reads: website, case studies · Output: enum + source</Muted>
            <div className="flex gap-ds-6 pt-ds-4">
              <Button variant="primary" size="xs">
                <DsIcon icon={FlaskConical} recipe="main-compact" />
                Test on 5 rows
              </Button>
              <Button variant="ghost" size="xs">
                Edit prompt
              </Button>
            </div>
          </div>
        </div>
      </div>
      <div className={cn('p-ds-12', DIVIDER_T)}>
        <Textarea
          variant="outlined"
          size="sm"
          aria-label="Ask the assistant"
          placeholder="Ask about these accounts, or describe a column or play…"
        />
      </div>
    </aside>
  );
}

/* ============================================================ accounts */

type AgentCell =
  | { state: 'done'; text: string; sources: number }
  | { state: 'running' }
  | { state: 'blocked'; reason: string };

const ROWS: {
  name: string;
  domain: string;
  fit: number;
  fitWhy: string;
  signal: string;
  signalAge: string;
  research: AgentCell;
  firstLine: AgentCell;
  stage: { text: string; tone: Tone };
}[] = [
  {
    name: 'Ledgerline',
    domain: 'ledgerline.io',
    fit: 92,
    fitWhy: 'Segment A · 420 staff',
    signal: 'Hiring 6 SDRs',
    signalAge: '2d',
    research: {
      state: 'done',
      text: 'Scaling outbound after Series B; new VP Sales from Brex.',
      sources: 4,
    },
    firstLine: {
      state: 'done',
      text: 'Six SDR reqs in one quarter usually means research becomes the bottleneck…',
      sources: 2,
    },
    stage: { text: 'In review', tone: 'warning' },
  },
  {
    name: 'Northwind Pay',
    domain: 'northwindpay.com',
    fit: 88,
    fitWhy: 'Segment A · 1,150 staff',
    signal: 'Series C announced',
    signalAge: '5d',
    research: {
      state: 'done',
      text: '$80M Series C; expanding into the UK; RevOps team of 3.',
      sources: 3,
    },
    firstLine: { state: 'running' },
    stage: { text: 'Researching', tone: 'information' },
  },
  {
    name: 'Clearbook',
    domain: 'clearbook.co',
    fit: 81,
    fitWhy: 'Segment B · 260 staff',
    signal: 'Pricing page changed',
    signalAge: '1d',
    research: {
      state: 'done',
      text: 'Moved to usage pricing; added an enterprise tier.',
      sources: 2,
    },
    firstLine: {
      state: 'done',
      text: 'Noticed the new enterprise tier — usually the moment sales needs…',
      sources: 1,
    },
    stage: { text: 'Ready', tone: 'success' },
  },
  {
    name: 'Tallyforge',
    domain: 'tallyforge.com',
    fit: 74,
    fitWhy: 'Segment B · CRM unknown',
    signal: 'Champion changed jobs',
    signalAge: '9d',
    research: { state: 'blocked', reason: 'No source for CRM' },
    firstLine: { state: 'blocked', reason: 'Waiting on research' },
    stage: { text: 'Needs data', tone: 'error' },
  },
  {
    name: 'Fernvault',
    domain: 'fernvault.com',
    fit: 63,
    fitWhy: 'Below play threshold (70)',
    signal: 'Webinar attendee',
    signalAge: '3w',
    research: {
      state: 'done',
      text: 'Wealth-tech; 340 staff; no outbound team yet.',
      sources: 2,
    },
    firstLine: { state: 'blocked', reason: 'Fit below threshold' },
    stage: { text: 'Skipped', tone: 'neutral' },
  },
];

function AgentCellView({ cell }: { cell: AgentCell }) {
  if (cell.state === 'running') {
    return <Pill text="Running…" tone="information" icon={Clock} />;
  }
  if (cell.state === 'blocked') {
    return <Pill text={cell.reason} tone="warning" icon={AlertTriangle} />;
  }
  return (
    <div className="flex min-w-0 flex-col gap-ds-2">
      <DsText as="span" role="base" className="line-clamp-2">
        {cell.text}
      </DsText>
      <Muted>
        {cell.sources} source{cell.sources === 1 ? '' : 's'}
      </Muted>
    </div>
  );
}

function AgentColumnHead({ name, version }: { name: string; version: string }) {
  return (
    <span className="inline-flex items-center gap-ds-6">
      <DsIcon icon={Bot} />
      {name}
      <Pill text={version} outline />
    </span>
  );
}

function AccountsView() {
  return (
    <main className="flex min-w-0 flex-1 flex-col">
      <ContentHeader
        title="Accounts"
        actions={
          <>
            <Button variant="ghost" size="sm">
              <DsIcon icon={Upload} />
              Import
            </Button>
            <Button variant="ghost" size="sm">
              <DsIcon icon={Plus} />
              Agent column
            </Button>
            <Button variant="primary" size="sm">
              <DsIcon icon={Play} />
              Run play
            </Button>
          </>
        }
      />
      <div className="flex flex-wrap items-center gap-ds-8 px-ds-16 py-ds-12">
        <Button variant="outline" size="xs">
          <DsIcon icon={Filter} recipe="main-compact" />
          Segment A + B
        </Button>
        <Button variant="outline" size="xs">
          Fit ≥ 70
        </Button>
        <Button variant="outline" size="xs">
          Signal in last 14 days
        </Button>
        <div className="flex-1" />
        <Muted>142 accounts · 38 match · HubSpot synced 4 min ago</Muted>
      </div>

      <div
        className={cn('mx-ds-16 mb-ds-12 flex items-center gap-ds-12', CARD)}
      >
        <DsIcon icon={FlaskConical} />
        <div className="flex min-w-0 flex-1 flex-col">
          <DsText as="span" role="base" weight="semibold">
            First line v3 tested on 5 rows — 4 passed checks, 1 blocked
          </DsText>
          <Muted>
            Next: the other 33 matching rows · 33 runs on your local model, no
            credits
          </Muted>
        </div>
        <Button variant="ghost" size="sm">
          View results
        </Button>
        <Button variant="secondary" size="sm">
          Run on 33
        </Button>
      </div>

      <div className="scrollbar-always-visible min-h-0 flex-1 overflow-auto px-ds-16">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8">
                <Checkbox aria-label="Select all" />
              </TableHead>
              <TableHead>Account</TableHead>
              <TableHead>Fit</TableHead>
              <TableHead>Latest signal</TableHead>
              <TableHead className="w-60">
                <AgentColumnHead name="Research" version="v5" />
              </TableHead>
              <TableHead className="w-64">
                <AgentColumnHead name="First line" version="v3" />
              </TableHead>
              <TableHead>Stage</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ROWS.map((r) => (
              <TableRow key={r.name} className="align-top">
                <TableCell>
                  <Checkbox aria-label={`Select ${r.name}`} />
                </TableCell>
                <TableCell>
                  <div className="flex flex-col gap-ds-2">
                    <DsText as="span" role="base" weight="semibold">
                      {r.name}
                    </DsText>
                    <Muted>{r.domain}</Muted>
                  </div>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <div className="flex flex-col items-start gap-ds-2">
                    <Pill
                      text={`${r.fit}`}
                      tone={
                        r.fit >= 85
                          ? 'success'
                          : r.fit >= 70
                            ? 'neutral'
                            : 'warning'
                      }
                    />
                    <Muted>{r.fitWhy}</Muted>
                  </div>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <div className="flex flex-col items-start gap-ds-2">
                    <Pill text={r.signal} tone="information" icon={Radio} />
                    <Muted>{r.signalAge} ago</Muted>
                  </div>
                </TableCell>
                <TableCell>
                  <AgentCellView cell={r.research} />
                </TableCell>
                <TableCell>
                  <AgentCellView cell={r.firstLine} />
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <Pill text={r.stage.text} tone={r.stage.tone} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </main>
  );
}

/* ======================================================= account page */

function Cite({ n }: { n: number }) {
  return (
    <sup>
      <a
        href={`#src-${n}`}
        className="text-ds-ink-muted-default no-underline hover:text-ds-ink-default-default"
        aria-label={`Source ${n}`}
      >
        [{n}]
      </a>
    </sup>
  );
}

const SOURCES = [
  {
    n: 1,
    title: 'Careers — 6 open SDR roles',
    host: 'ledgerline.io/careers',
    age: 'Fetched 2d ago',
  },
  {
    n: 2,
    title: 'Ledgerline raises $42M Series B',
    host: 'techcrunch.com',
    age: 'Published Sep 18',
  },
  {
    n: 3,
    title: 'Maya Chen — VP Sales (ex-Brex)',
    host: 'linkedin.com',
    age: 'Fetched 2d ago',
  },
  {
    n: 4,
    title: 'HubSpot account record',
    host: 'CRM',
    age: 'Synced 4 min ago',
  },
];

const TIMELINE: { icon: LucideIcon; text: string; age: string }[] = [
  { icon: Radio, text: 'Signal: 6 SDR roles posted', age: '2d' },
  { icon: Bot, text: 'Research v5 ran · 4 sources', age: '2d' },
  { icon: Mail, text: 'Draft for Dev Patel sent to Review', age: '2d' },
  { icon: User, text: 'New VP Sales: Maya Chen', age: '3w' },
  { icon: Radio, text: 'Signal: Series B announced', age: '10w' },
];

const PEOPLE: { name: string; title: string; note: string; tone: Tone }[] = [
  {
    name: 'Maya Chen',
    title: 'VP Sales',
    note: 'Human-owned (VP+)',
    tone: 'warning',
  },
  {
    name: 'Dev Patel',
    title: 'Head of RevOps',
    note: 'Draft in Review',
    tone: 'information',
  },
  {
    name: 'Sara Ortiz',
    title: 'SDR Manager',
    note: 'Not contacted',
    tone: 'neutral',
  },
];

function AccountView() {
  return (
    <main className="flex min-w-0 flex-1 flex-col">
      <ContentHeader
        title="Ledgerline"
        actions={
          <>
            <Button variant="ghost" size="sm">
              <DsIcon icon={ExternalLink} />
              Open in HubSpot
            </Button>
            <Button variant="secondary" size="sm">
              <DsIcon icon={Play} />
              Run play
            </Button>
          </>
        }
      />
      <div className="flex flex-wrap items-center gap-ds-8 px-ds-16 py-ds-12">
        <Pill text="Fit 92" tone="success" />
        <Pill text="Segment A — Series B FinTech" />
        <Pill text="420 staff" />
        <div className="flex-1" />
        <Muted>Context used: ICP v4 · Voice v2 · Competitors v7</Muted>
      </div>
      <div className="scrollbar-always-visible grid min-h-0 flex-1 grid-cols-[1.3fr_1fr] gap-ds-16 overflow-y-auto px-ds-16 pb-ds-16">
        <div className="flex flex-col gap-ds-16">
          <section
            aria-labelledby="brief-h"
            className={cn(CARD, 'flex flex-col gap-ds-12')}
          >
            <div className="flex items-center gap-ds-8">
              <DsIcon icon={Sparkles} />
              <DsText
                as="h2"
                id="brief-h"
                role="body-large"
                weight="semibold"
                className="flex-1"
              >
                Research brief
              </DsText>
              <Muted>Research v5 · 2d ago</Muted>
              <Button variant="ghost" size="xs">
                Refresh
              </Button>
            </div>
            <ul className={cn(LIST, 'flex flex-col gap-ds-8')}>
              <li>
                <DsText as="p" role="base">
                  <b>Why now:</b> six SDR roles opened this quarter
                  <Cite n={1} />, four months after a $42M Series B
                  <Cite n={2} />.
                </DsText>
              </li>
              <li>
                <DsText as="p" role="base">
                  <b>Who:</b> Maya Chen joined as VP Sales from Brex three weeks
                  ago <Cite n={3} />.
                </DsText>
              </li>
              <li>
                <DsText as="p" role="base">
                  <b>Fit:</b> matches Segment A — Series B–C, 200–1,500 staff,
                  sells to SMB finance teams <Cite n={4} />.
                </DsText>
              </li>
              <li>
                <DsText
                  as="p"
                  role="base"
                  className="text-ds-ink-muted-default"
                >
                  <b>Unknown:</b> current sales-engagement tool. Not stated in
                  any source we checked, so it is left blank rather than
                  guessed.
                </DsText>
              </li>
            </ul>
            <ol
              className={cn(LIST, 'flex flex-col gap-ds-4 pt-ds-4')}
              aria-label="Sources"
            >
              {SOURCES.map((s) => (
                <li
                  key={s.n}
                  id={`src-${s.n}`}
                  className="flex items-center gap-ds-8"
                >
                  <Muted>[{s.n}]</Muted>
                  <DsIcon
                    icon={s.host === 'CRM' ? Database : Link2}
                    recipe="main-compact"
                  />
                  <DsText as="span" role="base" className="flex-1 truncate">
                    {s.title}
                  </DsText>
                  <Muted>
                    {s.host} · {s.age}
                  </Muted>
                </li>
              ))}
            </ol>
          </section>

          <section
            aria-labelledby="people-h"
            className={cn(CARD, 'flex flex-col gap-ds-8')}
          >
            <DsText as="h2" id="people-h" role="body-large" weight="semibold">
              People
            </DsText>
            <ul className={cn(LIST, 'flex flex-col gap-ds-4')}>
              {PEOPLE.map((p) => (
                <li
                  key={p.name}
                  className="flex items-center gap-ds-8 px-ds-4 py-ds-4"
                >
                  <DsIcon icon={User} />
                  <DsText as="span" role="base" weight="medium">
                    {p.name}
                  </DsText>
                  <Muted>{p.title}</Muted>
                  <div className="flex-1" />
                  <Pill text={p.note} tone={p.tone} />
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section
          aria-labelledby="timeline-h"
          className={cn(CARD, 'flex flex-col gap-ds-8 self-start')}
        >
          <DsText as="h2" id="timeline-h" role="body-large" weight="semibold">
            Timeline
          </DsText>
          <ol className={cn(LIST, 'flex flex-col gap-ds-4')}>
            {TIMELINE.map((t) => (
              <li key={t.text} className="flex items-start gap-ds-8 py-ds-4">
                <DsIcon icon={t.icon} />
                <DsText as="span" role="base" className="flex-1">
                  {t.text}
                </DsText>
                <Muted>{t.age}</Muted>
              </li>
            ))}
          </ol>
          <div
            className={cn('mt-ds-8 flex flex-col gap-ds-6 pt-ds-12', DIVIDER_T)}
          >
            <DsText as="span" role="base" weight="semibold">
              Account memory
            </DsText>
            <Muted>
              “Keep emails short — Maya replied to a 3-line note in 2024.” ·
              added by Dev, Oct 2
            </Muted>
            <Muted>
              “Don’t compare us with Brex — her former employer.” · added by
              you, Nov 20
            </Muted>
          </div>
        </section>
      </div>
    </main>
  );
}

/* ============================================================== review */

const QUEUE: {
  who: string;
  account: string;
  kind: string;
  icon: LucideIcon;
  checks: Tone;
  selected?: boolean;
}[] = [
  {
    who: 'Dev Patel',
    account: 'Ledgerline',
    kind: 'Email · step 1',
    icon: Mail,
    checks: 'success',
    selected: true,
  },
  {
    who: 'Ledgerline',
    account: 'HubSpot',
    kind: 'CRM update · 3 fields',
    icon: Database,
    checks: 'success',
  },
  {
    who: 'Priya Rao',
    account: 'Clearbook',
    kind: 'Email · step 1',
    icon: Mail,
    checks: 'warning',
  },
  {
    who: 'Tom Hale',
    account: 'Clearbook',
    kind: 'LinkedIn note',
    icon: MessageSquare,
    checks: 'success',
  },
  {
    who: 'Ana Silva',
    account: 'Northwind Pay',
    kind: 'Email · step 2',
    icon: Mail,
    checks: 'error',
  },
];

const CHECKS: { label: string; detail: string }[] = [
  { label: 'Every claim has a source', detail: '2 of 2 cited' },
  { label: 'No banned phrases (Voice v2)', detail: '0 matches' },
  { label: 'All merge fields filled', detail: 'first_name, company' },
  { label: 'Recipient below VP', detail: 'Head of RevOps' },
  { label: 'Length ≤ 90 words', detail: '71 words' },
];

const QUEUE_STATUS: Record<string, string> = {
  success: 'Checks pass',
  warning: '1 warning',
  error: 'Blocked',
};

function ReviewView() {
  return (
    <main className="flex min-w-0 flex-1">
      <section
        aria-label="Review queue"
        className={cn('flex w-80 shrink-0 flex-col', DIVIDER_R)}
      >
        <ContentHeader
          title="Review"
          actions={
            <Button variant="ghost" size="sm">
              <DsIcon icon={Filter} />
              All plays
            </Button>
          }
        />
        <ul
          className={cn(
            LIST,
            'scrollbar-always-visible flex flex-1 flex-col gap-ds-2 overflow-y-auto p-ds-8'
          )}
        >
          {QUEUE.map((q) => (
            <li key={q.who + q.kind}>
              <Button
                variant={q.selected ? 'secondary' : 'ghost'}
                size="lg"
                className="h-auto w-full justify-start py-ds-8"
                aria-current={q.selected ? 'true' : undefined}
              >
                <DsIcon icon={q.icon} />
                <span className="flex min-w-0 flex-1 flex-col items-start">
                  <span className="truncate">
                    {q.who} · {q.account}
                  </span>
                  <Muted>{q.kind}</Muted>
                </span>
                <Pill text={QUEUE_STATUS[q.checks]} tone={q.checks} />
              </Button>
            </li>
          ))}
        </ul>
        <div className={cn('flex items-center gap-ds-8 p-ds-12', DIVIDER_T)}>
          <Muted>3 pass every check</Muted>
          <div className="flex-1" />
          <Button variant="outline" size="sm">
            Approve 3
          </Button>
        </div>
      </section>

      <section aria-label="Draft" className="flex min-w-0 flex-1 flex-col">
        <ContentHeader
          title="Dev Patel · Ledgerline"
          actions={
            <>
              <Button variant="ghost" size="sm" tone="error">
                <DsIcon icon={X} />
                Reject
              </Button>
              <Button variant="secondary" size="sm">
                <DsIcon icon={Pencil} />
                Edit
              </Button>
              <Button variant="primary" size="sm">
                <DsIcon icon={Check} />
                Approve and queue
              </Button>
            </>
          }
        />
        <div className="scrollbar-always-visible grid min-h-0 flex-1 grid-cols-[1.4fr_1fr] gap-ds-16 overflow-y-auto p-ds-16">
          <div className="flex flex-col gap-ds-12">
            <div className="flex flex-wrap items-center gap-ds-8">
              <Pill text="Play: New sales leader + hiring" icon={Workflow} />
              <Pill text="First line v3 · Sequence v2" icon={Bot} />
            </div>
            <div className={cn(CARD, 'flex flex-col gap-ds-12')}>
              <div className="flex flex-col gap-ds-4">
                <Muted>
                  To: Dev Patel · Head of RevOps · dev@ledgerline.io
                </Muted>
                <DsText as="p" role="base" weight="semibold">
                  Subject: research before the six new SDRs start
                </DsText>
              </div>
              <DsText as="div" role="base" className="flex flex-col gap-ds-8">
                <p className="m-0">Hi Dev,</p>
                <p className="m-0">
                  Saw Ledgerline has six SDR roles open
                  <Cite n={1} />. With Maya joining from Brex
                  <Cite n={3} />, I’d guess RevOps is about to own a lot of new
                  territory and list building.
                </p>
                <p className="m-0">
                  Teams at that stage usually find research, not headcount, is
                  the bottleneck. We keep account research and first drafts on
                  your own machine, with every claim sourced.
                </p>
                <p className="m-0">
                  Worth a 15-minute look before the new reps start?
                </p>
              </DsText>
            </div>
            <div className={cn(CARD, 'flex flex-col gap-ds-6')}>
              <div className="flex items-center gap-ds-6">
                <DsIcon icon={Pencil} />
                <DsText as="span" role="base" weight="semibold">
                  Your edits improve the play
                </DsText>
              </div>
              <Muted>
                Last 20 reviews: 14 approved as written, 5 edited (mostly a
                shorter second paragraph), 1 rejected (“wrong persona”). A First
                line v4 based on your edits is ready to test.
              </Muted>
            </div>
          </div>

          <div className="flex flex-col gap-ds-12">
            <section
              aria-labelledby="checks-h"
              className={cn(CARD, 'flex flex-col gap-ds-8')}
            >
              <DsText as="h2" id="checks-h" role="body-large" weight="semibold">
                Checks
              </DsText>
              <ul className={cn(LIST, 'flex flex-col gap-ds-6')}>
                {CHECKS.map((c) => (
                  <li key={c.label} className="flex items-center gap-ds-8">
                    <Pill text="Pass" tone="success" icon={Check} />
                    <DsText as="span" role="base" className="flex-1">
                      {c.label}
                    </DsText>
                    <Muted>{c.detail}</Muted>
                  </li>
                ))}
              </ul>
            </section>
            <section
              aria-labelledby="evidence-h"
              className={cn(CARD, 'flex flex-col gap-ds-8')}
            >
              <DsText
                as="h2"
                id="evidence-h"
                role="body-large"
                weight="semibold"
              >
                Evidence
              </DsText>
              <ol className={cn(LIST, 'flex flex-col gap-ds-6')}>
                {[SOURCES[0], SOURCES[2]].map((s) => (
                  <li key={s.n} className="flex items-center gap-ds-8">
                    <Muted>[{s.n}]</Muted>
                    <DsText as="span" role="base" className="flex-1 truncate">
                      {s.title}
                    </DsText>
                    <Muted>{s.age}</Muted>
                  </li>
                ))}
              </ol>
            </section>
            <section
              aria-labelledby="after-h"
              className={cn(CARD, 'flex flex-col gap-ds-8')}
            >
              <DsText as="h2" id="after-h" role="body-large" weight="semibold">
                When you approve
              </DsText>
              <ul className={cn(LIST, 'flex flex-col gap-ds-6')}>
                {[
                  {
                    icon: Mail,
                    text: 'Queue in Gmail for Tue 9:10, recipient’s time',
                  },
                  {
                    icon: Database,
                    text: 'HubSpot: log email, set lifecycle to Lead',
                  },
                  {
                    icon: Clock,
                    text: 'Draft step 2 only if no reply in 4 days',
                  },
                ].map((a) => (
                  <li key={a.text} className="flex items-center gap-ds-8">
                    <DsIcon icon={a.icon} />
                    <DsText as="span" role="base">
                      {a.text}
                    </DsText>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </section>
    </main>
  );
}

/* =============================================================== frame */

type View = 'accounts' | 'account' | 'review';

function Frame({ mode, view }: { mode: 'light' | 'dark'; view: View }) {
  useEffect(() => applyTheme(mode), [mode]);
  return (
    <div
      data-theme={mode}
      className="fixed inset-0 flex overflow-hidden bg-ds-neutral-muted-default text-ds-ink-default-default"
    >
      <Rail />
      <Sidebar active={view === 'review' ? 'review' : 'accounts'} />
      <div className="flex min-w-0 flex-1 bg-ds-neutral-subtle-default">
        {view === 'accounts' ? <AccountsView /> : null}
        {view === 'account' ? <AccountView /> : null}
        {view === 'review' ? <ReviewView /> : null}
        {view === 'accounts' ? <AssistantRail /> : null}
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

export const Accounts: Story = { args: { mode: 'light', view: 'accounts' } };
export const AccountPage: Story = { args: { mode: 'light', view: 'account' } };
export const Review: Story = { args: { mode: 'light', view: 'review' } };
export const AccountsDark: Story = { args: { mode: 'dark', view: 'accounts' } };
export const ReviewDark: Story = { args: { mode: 'dark', view: 'review' } };
