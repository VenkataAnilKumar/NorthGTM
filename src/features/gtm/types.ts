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
export type ActionKind = 'send_email' | 'send_linkedin' | 'crm_write';

export interface Claim {
  id: string;
  text: string;
  source_ids: string[];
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

export interface ResearchBrief {
  account_id: string;
  claims: Claim[];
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
  checks: CheckResult[];
  review_item: ReviewItem | null;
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

export interface StartRunRequest {
  playbook_id: string;
  inputs: Record<string, string>;
  contact: Contact;
  /** The Space whose settings apply; absent for a run in No Space. */
  space_id?: string | null;
  /** Only for runs without a Space; the Brain refuses it with `space_id`. */
  send_policy?: SendPolicy | null;
  model: ModelSettings;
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
}

export interface ReviewItemView {
  run_id: string;
  /** Null for items in No Space. */
  space_id: string | null;
  item: ReviewItem;
  draft: Draft | null;
  brief: ResearchBrief | null;
  created_at: string;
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

/** The only playbook the screens start today. */
export const ACCOUNT_OUTREACH_PLAYBOOK_ID = 'account-outreach';

/**
 * Every property of each schema-backed type, as an object the compiler
 * checks for completeness; the contract test compares these lists with
 * `libs/contracts/schemas` so wire drift fails a test, not a screen.
 */
type KeyMap<T> = { [K in keyof T]-?: true };
const keysOf = <T>(map: KeyMap<T>): string[] => Object.keys(map).sort();

export const WIRE_KEYS = {
  Claim: keysOf<Claim>({ id: true, text: true, source_ids: true }),
  Unknown: keysOf<Unknown>({ topic: true, note: true }),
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
  CheckResult: keysOf<CheckResult>({ name: true, passed: true, detail: true }),
  ReviewItem: keysOf<ReviewItem>({
    id: true,
    action: true,
    subject_id: true,
    checks: true,
    status: true,
    decided_by: true,
    decided_at: true,
    reason: true,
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
    checks: true,
    review_item: true,
  }),
  SpaceSettings: keysOf<SpaceSettings>({
    icp: true,
    offer: true,
    brand_voice: true,
    send_policy: true,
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
