// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/**
 * Wire types for the Brain's `/gtm` API. They mirror the JSON schemas in
 * `libs/contracts/schemas` and the run/review views in
 * `backend/app/gtm`; `types.contract.test.ts` fails when a schema gains or
 * loses a property this file does not know about.
 */

export type SourceOrigin = 'web' | 'crm' | 'file' | 'human';
export type Seniority =
  'individual' | 'manager' | 'director' | 'vp' | 'c_level';
export type Channel = 'email' | 'linkedin';
export type ReviewStatus = 'pending' | 'approved' | 'rejected';
/** `cancelled` is terminal, like `completed` and `failed`, and leaves no review item. */
export type RunState = 'running' | 'completed' | 'failed' | 'cancelled';
export type ActionKind =
  'send_email' | 'send_linkedin' | 'crm_write' | 'use_content';

export interface Claim {
  id: string;
  text: string;
  source_ids: string[];
  /** Copied from a cited page; absent on briefs written before quotes. */
  quote?: string | null;
  /** The source the quote was found on. */
  quote_source_id?: string | null;
}

export interface Unknown {
  topic: string;
  note: string;
}

export interface Source {
  id: string;
  title: string;
  origin: SourceOrigin;
  url: string | null;
  retrieved_at: string;
}

export interface Provenance {
  agent: string;
  agent_version: string;
  context_versions: Record<string, string>;
  created_at: string;
}

export type SignalKind =
  'funding' | 'hiring' | 'leadership_change' | 'pricing_change' | 'other';

/** A buying signal from the research step; it cites the pages it rests on. */
export interface Signal {
  id: string;
  kind: SignalKind;
  summary: string;
  /** `YYYY`, `YYYY-MM` or `YYYY-MM-DD`, as precise as the page; null when no page states it. */
  occurred_on: string | null;
  source_ids: string[];
  /** Copied from a cited page; absent on briefs written before quotes. */
  quote?: string | null;
  /** The source the quote was found on. */
  quote_source_id?: string | null;
}

export interface ResearchBrief {
  account_id: string;
  claims: Claim[];
  /** Absent on briefs written before signals were added. */
  signals?: Signal[];
  unknowns: Unknown[];
  sources: Source[];
  produced_by: Provenance;
}

export interface Draft {
  id: string;
  account_id: string;
  contact_id: string;
  channel: Channel;
  subject: string | null;
  body: string;
  claim_ids: string[];
  /** Set by the system for drafts written since provenance was added. */
  produced_by?: Provenance | null;
}

export interface CheckResult {
  name: string;
  passed: boolean;
  detail: string;
  /** The part of a larger output it is about, such as `day_4` or `slides`. */
  part?: string | null;
}

export interface SequenceEmail extends Draft {
  /** The day the email is meant for: 1, 4 or 8. */
  day: number;
}

export interface Sequence {
  id: string;
  account_id: string;
  contact_id: string;
  emails: SequenceEmail[];
  produced_by?: Provenance | null;
}

export interface PositioningPoint {
  text: string;
  claim_ids: string[];
  offer_quote: string;
}

export interface Objection {
  objection: string;
  answer: string;
  claim_ids: string[];
  offer_quote: string;
}

export interface Battlecard {
  id: string;
  account_id: string;
  overview: string[];
  products_and_pricing: string[];
  who_they_sell_to: string[];
  positioning: PositioningPoint[];
  objections: Objection[];
  /** The Space's Offer when it was written; empty when the Space had none. */
  offer: string;
  /** Whether each point's offer_quote is in `offer`, matched as the check does. */
  positioning_in_offer: boolean[];
  objections_in_offer: boolean[];
  produced_by?: Provenance | null;
}

export interface Paragraph {
  text: string;
  claim_ids: string[];
}

export interface LaunchEmail {
  subject: string;
  body: string;
  claim_ids: string[];
}

export interface OnePager {
  title: string;
  paragraphs: Paragraph[];
}

export interface Slide {
  title: string;
  bullets: Paragraph[];
}

export interface LaunchKit {
  id: string;
  account_id: string;
  email: LaunchEmail;
  one_pager: OnePager;
  slides: Slide[];
  produced_by?: Provenance | null;
}

export interface ReviewItem {
  id: string;
  action: ActionKind;
  subject_id: string;
  checks: CheckResult[];
  status: ReviewStatus;
  decided_by: string | null;
  decided_at: string | null;
  reason: string | null;
  /** Raised by every saved or discarded edit; sent back with a decision. */
  revision: number;
}

export interface Contact {
  id: string;
  account_id: string;
  name: string;
  title: string | null;
  seniority: Seniority;
  email: string | null;
}

export interface PlaybookRunResult {
  run_id: string;
  playbook_id: string;
  playbook_version: string;
  status: 'completed' | 'failed';
  failed_step: string | null;
  reason: string | null;
  brief: ResearchBrief | null;
  draft: Draft | null;
  /** Absent on runs stored before Phase 4. */
  sequence?: Sequence | null;
  battlecard?: Battlecard | null;
  launch_kit?: LaunchKit | null;
  checks: CheckResult[];
  review_item: ReviewItem | null;
  /** A person's edit, beside the untouched original; absent before Phase 4.5. */
  edit?: OutputEdit | null;
}

/** One output is set, of the run's kind. */
export interface OutputEdit {
  draft: Draft | null;
  sequence: Sequence | null;
  battlecard: Battlecard | null;
  launch_kit: LaunchKit | null;
  editor: string;
  edited_at: string;
}

export interface ModelSettings {
  model_platform: string;
  model_type: string;
  api_key: string;
  api_url: string;
}

export interface SendPolicy {
  max_words: number;
  banned_phrases: string[];
  /** Recipients at or above this seniority are written by hand. */
  human_owned_from: Seniority;
}

export interface IdealCustomerProfile {
  persona: string;
  target_companies: string;
}

export interface BrandVoice {
  tone: string;
  example_email: string;
}

/** A Space's GTM settings (`libs/contracts/schemas/space-settings`). */
export interface SpaceSettings {
  icp: IdealCustomerProfile;
  offer: string;
  brand_voice: BrandVoice;
  send_policy: SendPolicy;
  /** Ends every email saved to the drafts folder; empty until set. */
  unsubscribe_line: string;
}

/** What the Brain returns for a Space: the defaults at revision 0. */
export interface SpaceSettingsRecord extends SpaceSettings {
  space_id: string;
  revision: number;
  updated_at: string | null;
}

export interface SpaceSettingsSaved extends SpaceSettingsRecord {
  /** Pending drafts in the Space checked again against the new policy. */
  rechecked: number;
}

export interface MoveRunsResult {
  space_id: string;
  moved: number;
  rechecked: number;
}

/** Word limits a Space may set, as `northgtm_gtm.space` enforces them. */
export const MIN_WORD_LIMIT = 10;
export const MAX_WORD_LIMIT = 500;
/** Bounds of a Space's unsubscribe line when it is set. */
export const MIN_UNSUBSCRIBE_CHARS = 10;
export const MAX_UNSUBSCRIBE_CHARS = 200;

export interface StartRunRequest {
  playbook_id: string;
  inputs: Record<string, string>;
  /** For draft and sequence playbooks only; the others take none. */
  contact?: Contact;
  /** The Space whose settings apply; absent for a run in No Space. */
  space_id?: string | null;
  /** Only for runs without a Space; the Brain refuses it with `space_id`. */
  send_policy?: SendPolicy | null;
  model: ModelSettings;
  /** The search provider set on this device; absent when none is. */
  search?: SearchSettings;
}

/** A search provider for GTM runs, from the platform server's `search` configs. */
export type SearchSettings =
  | { provider: 'searxng'; url: string }
  | { provider: 'google'; api_key: string; engine_id: string };

/** An account imported into a Space, before or without any research. */
export interface ImportedAccount {
  id: string;
  space_id: string;
  domain: string;
  import_id: string;
  created_at: string;
  /** How it came in: a CSV file or a HubSpot import. */
  source: 'csv' | 'hubspot';
  /** Campaigns that hold it. */
  campaigns: number;
}

export type SkipReason =
  'empty' | 'not_domain' | 'not_address' | 'ip_or_localhost' | 'repeat';

export interface SkippedRow {
  /** The CSV record number, with the header as row 1. */
  row: number;
  reason: SkipReason;
  value: string | null;
  /** For `repeat`: the row that first had this domain. */
  repeats_row: number | null;
}

export interface ImportResult {
  import_id: string;
  added: number;
  existing: number;
  skipped: SkippedRow[];
}

export interface UndoImportResult {
  removed: number;
  /** Accounts the import added that have research since, so stay. */
  kept: number;
}

export interface RunRecord {
  id: string;
  playbook_id: string;
  /** Null for runs in No Space. */
  space_id: string | null;
  state: RunState;
  request: StartRunRequest;
  result: PlaybookRunResult | null;
  error: string | null;
  created_at: string;
  updated_at: string;
  /** The campaign that started it; null when a person did. */
  campaign_id: string | null;
}

export interface ReviewItemView {
  run_id: string;
  /** Null for items in No Space. */
  space_id: string | null;
  /** The campaign whose run wrote it; null when a person started the run. */
  campaign_id: string | null;
  item: ReviewItem;
  draft: Draft | null;
  brief: ResearchBrief | null;
  sequence: Sequence | null;
  battlecard: Battlecard | null;
  launch_kit: LaunchKit | null;
  created_at: string;
  /** The model's output when a person edited it; the fields above are then the edit. */
  original: OriginalOutput | null;
  edited_by: string | null;
  edited_at: string | null;
  /** Each attempt to save this item to the drafts folder, oldest first. */
  saves: DraftSaveRecord[];
  /** The run's contact address as entered; set in the review list. */
  contact_email: string | null;
  /** Whether the latest save's address is on the suppression list. */
  recipient_suppressed: boolean;
}

export type MailboxSecurity = 'tls' | 'starttls';

/** A Space's IMAP mailbox as the Brain keeps it; never the password. */
export interface MailboxSettings {
  host: string;
  port: number;
  security: MailboxSecurity;
  username: string;
  sender_name: string;
  sender_address: string;
  /** Empty: use the folder the server marks as Drafts. */
  drafts_folder: string;
}

export interface MailboxRecord extends MailboxSettings {
  space_id: string;
  secret_ref: string;
  account_scope_digest: string;
  updated_at: string;
}

/** Whether the desktop secret store still holds the mailbox password. */
export type PasswordState =
  'available' | 'missing' | 'needs_rebind' | 'unknown';

export interface MailboxView {
  mailbox: MailboxRecord | null;
  password_state: PasswordState | null;
}

export interface MailboxSaved {
  mailbox: MailboxRecord;
  drafts_folder: string;
  /** The previous password's reference, for the app to delete. */
  replaced_secret_ref: string | null;
}

export interface SuppressionRecord {
  entry: string;
  added_at: string;
}

export interface SuppressionPage {
  entries: SuppressionRecord[];
  total: number;
}

export interface SuppressionsAdded {
  added: number;
  existing: number;
  rechecked: number;
}

export interface SuppressionsImported extends SuppressionsAdded {
  skipped: SkippedRow[];
}

export interface SuppressionRemoved {
  removed: boolean;
  rechecked: number;
}

/** One email of one attempt to save an item to the drafts folder. */
export interface DraftSaveRecord {
  id: string;
  review_item_id: string;
  space_id: string;
  /** The sequence day; null for a single draft. */
  day: number | null;
  saved_by: string;
  approver: string;
  mailbox_address: string;
  recipient: string;
  folder: string;
  message_id: string | null;
  status: 'saved' | 'failed';
  failed_step: string | null;
  detail: string | null;
  at: string;
}

/** What the Brain accepts as an edit: the editable fields of one kind. */
export interface EditOutput {
  draft?: { subject: string | null; body: string; claim_ids: string[] };
  sequence?: {
    emails: { subject: string | null; body: string; claim_ids: string[] }[];
  };
  battlecard?: Pick<
    Battlecard,
    | 'overview'
    | 'products_and_pricing'
    | 'who_they_sell_to'
    | 'positioning'
    | 'objections'
  >;
  launch_kit?: Pick<LaunchKit, 'email' | 'one_pager' | 'slides'>;
}

export interface OriginalOutput {
  draft: Draft | null;
  sequence: Sequence | null;
  battlecard: Battlecard | null;
  launch_kit: LaunchKit | null;
}

export type PlaybookInputType = 'text' | 'number' | 'choice' | 'list';
export type Capability = 'web_fetch' | 'browser' | 'search';

export interface PlaybookInput {
  name: string;
  label: string;
  type: PlaybookInputType;
  required: boolean;
  options: string[];
}

export interface PlaybookOutput {
  name: string;
  kind: string;
}

/** A playbook as `GET /gtm/playbooks` lists it (`northgtm_gtm.playbooks`). */
export interface Playbook {
  id: string;
  name: string;
  description: string;
  version: number;
  inputs: PlaybookInput[];
  outputs: PlaybookOutput[];
  requires: Capability[];
  uses: Capability[];
}

/**
 * Every run state, as an object the compiler checks for completeness;
 * `types.contract.test.ts` compares it with `RunState` in
 * `backend/app/gtm/store.py`.
 */
const RUN_STATE_MAP: { [K in RunState]: true } = {
  running: true,
  completed: true,
  failed: true,
  cancelled: true,
};
export const RUN_STATES = Object.keys(RUN_STATE_MAP).sort() as RunState[];

export const ACCOUNT_OUTREACH_PLAYBOOK_ID = 'account-outreach';
export const OUTBOUND_SEQUENCE_PLAYBOOK_ID = 'outbound-sequence';

/** Playbooks started from Research account: they write to one contact. */
export const ACCOUNT_PLAYBOOK_IDS = [
  ACCOUNT_OUTREACH_PLAYBOOK_ID,
  OUTBOUND_SEQUENCE_PLAYBOOK_ID,
] as const;
export type AccountPlaybookId = (typeof ACCOUNT_PLAYBOOK_IDS)[number];

/**
 * Every property of each schema-backed type, as an object the compiler
 * checks for completeness; the contract test compares these lists with
 * `libs/contracts/schemas` so wire drift fails a test, not a screen.
 */
type KeyMap<T> = { [K in keyof T]-?: true };
const keysOf = <T>(map: KeyMap<T>): string[] => Object.keys(map).sort();

export const WIRE_KEYS = {
  Claim: keysOf<Claim>({
    id: true,
    text: true,
    source_ids: true,
    quote: true,
    quote_source_id: true,
  }),
  Unknown: keysOf<Unknown>({ topic: true, note: true }),
  Signal: keysOf<Signal>({
    id: true,
    kind: true,
    summary: true,
    occurred_on: true,
    source_ids: true,
    quote: true,
    quote_source_id: true,
  }),
  Source: keysOf<Source>({
    id: true,
    title: true,
    origin: true,
    url: true,
    retrieved_at: true,
  }),
  Provenance: keysOf<Provenance>({
    agent: true,
    agent_version: true,
    context_versions: true,
    created_at: true,
  }),
  ResearchBrief: keysOf<ResearchBrief>({
    account_id: true,
    claims: true,
    signals: true,
    unknowns: true,
    sources: true,
    produced_by: true,
  }),
  Draft: keysOf<Draft>({
    id: true,
    account_id: true,
    contact_id: true,
    channel: true,
    subject: true,
    body: true,
    claim_ids: true,
    produced_by: true,
  }),
  CheckResult: keysOf<CheckResult>({
    name: true,
    passed: true,
    detail: true,
    part: true,
  }),
  Sequence: keysOf<Sequence>({
    id: true,
    account_id: true,
    contact_id: true,
    emails: true,
    produced_by: true,
  }),
  SequenceEmail: keysOf<SequenceEmail>({
    id: true,
    account_id: true,
    contact_id: true,
    channel: true,
    subject: true,
    body: true,
    claim_ids: true,
    produced_by: true,
    day: true,
  }),
  Battlecard: keysOf<Battlecard>({
    id: true,
    account_id: true,
    overview: true,
    products_and_pricing: true,
    who_they_sell_to: true,
    positioning: true,
    objections: true,
    offer: true,
    positioning_in_offer: true,
    objections_in_offer: true,
    produced_by: true,
  }),
  PositioningPoint: keysOf<PositioningPoint>({
    text: true,
    claim_ids: true,
    offer_quote: true,
  }),
  Objection: keysOf<Objection>({
    objection: true,
    answer: true,
    claim_ids: true,
    offer_quote: true,
  }),
  LaunchKit: keysOf<LaunchKit>({
    id: true,
    account_id: true,
    email: true,
    one_pager: true,
    slides: true,
    produced_by: true,
  }),
  LaunchEmail: keysOf<LaunchEmail>({
    subject: true,
    body: true,
    claim_ids: true,
  }),
  OnePager: keysOf<OnePager>({ title: true, paragraphs: true }),
  Slide: keysOf<Slide>({ title: true, bullets: true }),
  Paragraph: keysOf<Paragraph>({ text: true, claim_ids: true }),
  ReviewItem: keysOf<ReviewItem>({
    id: true,
    action: true,
    subject_id: true,
    checks: true,
    status: true,
    decided_by: true,
    decided_at: true,
    reason: true,
    revision: true,
  }),
  Contact: keysOf<Contact>({
    id: true,
    account_id: true,
    name: true,
    title: true,
    seniority: true,
    email: true,
  }),
  PlaybookRunResult: keysOf<PlaybookRunResult>({
    run_id: true,
    playbook_id: true,
    playbook_version: true,
    status: true,
    failed_step: true,
    reason: true,
    brief: true,
    draft: true,
    sequence: true,
    battlecard: true,
    launch_kit: true,
    checks: true,
    review_item: true,
    edit: true,
  }),
  OutputEdit: keysOf<OutputEdit>({
    draft: true,
    sequence: true,
    battlecard: true,
    launch_kit: true,
    editor: true,
    edited_at: true,
  }),
  SpaceSettings: keysOf<SpaceSettings>({
    icp: true,
    offer: true,
    brand_voice: true,
    send_policy: true,
    unsubscribe_line: true,
  }),
  SendPolicy: keysOf<SendPolicy>({
    max_words: true,
    banned_phrases: true,
    human_owned_from: true,
  }),
  IdealCustomerProfile: keysOf<IdealCustomerProfile>({
    persona: true,
    target_companies: true,
  }),
  BrandVoice: keysOf<BrandVoice>({ tone: true, example_email: true }),
} as const;

/** A Space's HubSpot connection as the Brain keeps it; never the key. */
export interface HubSpotConnection {
  space_id: string;
  secret_ref: string;
  account_scope_digest: string;
  updated_at: string;
}

export type HubSpotImportState =
  | 'running'
  | 'finished'
  | 'company_limit'
  | 'contact_limit'
  | 'rate_limited'
  | 'cancelled'
  | 'key_rejected'
  | 'failed'
  | 'interrupted';

export interface HubSpotSkippedCompany {
  hubspot_id: string;
  /** Empty when the company has no name in HubSpot. */
  name: string;
  reason: 'empty' | 'not_domain' | 'ip_or_localhost';
  value: string | null;
}

export interface HubSpotImport {
  id: string;
  space_id: string;
  started_by: string;
  started_at: string;
  ended_at: string | null;
  state: HubSpotImportState;
  companies_read: number;
  added: number;
  existing: number;
  contacts: number;
  skipped: HubSpotSkippedCompany[];
  /** Companies with more than 100 contacts; the first 100 were kept. */
  over_100: number;
  reason: string | null;
}

export interface HubSpotConnectionView {
  connection: HubSpotConnection | null;
  /** Whether the stored key can still be read; null without a connection. */
  key_state: PasswordState | null;
  /** The newest import, running or not. */
  last_import: HubSpotImport | null;
}

export interface HubSpotConnectionSaved {
  connection: HubSpotConnection;
  /** The previous key's reference, for the app to delete. */
  replaced_secret_ref: string | null;
}

/** A HubSpot contact stored for one of a Space's domains. */
export interface StoredContact {
  id: string;
  domain: string;
  hubspot_id: string;
  name: string;
  title: string | null;
  email: string | null;
  import_id: string;
  imported_at: string;
}

// -- Campaigns (ADR 0009) ------------------------------------------------

export type CampaignRunState = 'running' | 'paused' | 'finished' | 'cancelled';

export type CampaignAccountState =
  | 'waiting'
  | 'researching'
  | 'in_review'
  | 'approved'
  | 'rejected'
  | 'failed'
  | 'cancelled'
  | 'no_match'
  | 'not_run';

/** The eight counts of a campaign run. */
export type CampaignCounts = Record<
  Exclude<CampaignAccountState, 'not_run'>,
  number
>;

export interface CampaignRun {
  id: string;
  campaign_id: string;
  campaign_name: string;
  space_id: string;
  playbook_id: string;
  state: CampaignRunState;
  /** Why a paused run is paused. */
  paused_by: 'person' | 'restart' | null;
  model_platform: string;
  model_type: string;
  created_at: string;
  updated_at: string;
  ended_at: string | null;
  counts: CampaignCounts;
  /** Accounts whose run ended. */
  done: number;
  /** Accounts the run started with a matching contact. */
  total: number;
}

export interface Campaign {
  id: string;
  space_id: string;
  name: string;
  created_at: string;
  updated_at: string;
  accounts: number;
  latest_run: CampaignRun | null;
}

export interface CampaignAccount {
  domain: string;
  added_at: string;
  state: CampaignAccountState;
  contact: { name: string; title: string | null } | null;
  run_id: string | null;
  reason: string | null;
}

export interface CampaignAccountPage {
  accounts: CampaignAccount[];
  total: number;
  /** Cursor for the next page; null at the end. */
  next_after: number | null;
}

export type CampaignScope = 'all' | 'without_draft';

export interface CampaignPreview {
  total: number;
  matched: number;
  unmatched: number;
  researched_before: number;
  without_draft: number;
  slots: number;
}

export interface CampaignReviewPage {
  items: ReviewItemView[];
  total: number;
  next_after: string | null;
}
