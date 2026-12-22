// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  fetchDelete,
  fetchGet,
  fetchGetBlob,
  fetchPatch,
  fetchPost,
  fetchPut,
} from '@/api/http';
import type { SessionLink } from '@/store/sessionLinkStore';
import type { GtmScheduleSpec } from '@/types';
import i18next from 'i18next';
import type {
  AccountRowsPage,
  Campaign,
  CampaignAccountPage,
  CampaignPreview,
  CampaignReviewPage,
  CampaignRun,
  CampaignScope,
  CheckResult,
  DealCsvHeader,
  DealCsvLoaded,
  DealExportPage,
  DealLoad,
  DealMapping,
  DealStage,
  DealStages,
  DeletionCounts,
  DeletionPage,
  DeletionPreview,
  DeletionTarget,
  DraftSaveRecord,
  EditOutput,
  FigureDealPage,
  GtmSearchResults,
  HubSpotConnectionSaved,
  HubSpotConnectionView,
  HubSpotImport,
  ImportedAccount,
  ImportResult,
  MailboxSaved,
  MailboxSettings,
  MailboxView,
  ModelSettings,
  MoveRunsResult,
  Playbook,
  RetentionDeleted,
  ReviewItem,
  ReviewItemView,
  ReviewStatus,
  RunRecord,
  RunsPage,
  ScheduleFiring,
  SearchSettings,
  Seniority,
  SpaceGtmDeleted,
  SpaceSettings,
  SpaceSettingsRecord,
  SpaceSettingsSaved,
  StartRunRequest,
  StoredContact,
  SuppressionPage,
  SuppressionRemoved,
  SuppressionsAdded,
  SuppressionsImported,
  UndoImportResult,
} from './types';

export type GtmErrorKind = 'validation' | 'conflict' | 'request' | 'shape';

/** A failed GTM call, with the checks that blocked an approval when known. */
export class GtmApiError extends Error {
  readonly kind: GtmErrorKind;
  readonly status: number | null;
  readonly failedChecks: CheckResult[];
  /** The Brain's `detail.code`, for errors the screens explain themselves. */
  readonly code: string | null;
  /** The edit field the Brain refused (`detail.field`), such as `body`. */
  readonly field: string | null;
  /** The mailbox step that failed (`detail.step`), such as `login`. */
  readonly step: string | null;
  /** Emails a failed save to drafts recorded (`detail.saves`). */
  readonly saves: DraftSaveRecord[];
  /** The scope a HubSpot key is missing (`detail.scope`). */
  readonly scope: string | null;
  /** A full campaign's accounts and the new ones refused (`campaign_full`). */
  readonly full: { current: number; adding: number } | null;
  /** A deals file's data rows (`deal_csv_too_many_rows`). */
  readonly rows: number | null;
  /** The currencies of a refused deals load (`mixed_currency`). */
  readonly currencies: string[];

  constructor(
    kind: GtmErrorKind,
    message: string,
    options: {
      status?: number | null;
      failedChecks?: CheckResult[];
      code?: string | null;
      field?: string | null;
      step?: string | null;
      saves?: DraftSaveRecord[];
      scope?: string | null;
      full?: { current: number; adding: number } | null;
      rows?: number | null;
      currencies?: string[];
    } = {}
  ) {
    super(message);
    this.name = 'GtmApiError';
    this.kind = kind;
    this.status = options.status ?? null;
    this.failedChecks = options.failedChecks ?? [];
    this.code = options.code ?? null;
    this.field = options.field ?? null;
    this.step = options.step ?? null;
    this.saves = options.saves ?? [];
    this.scope = options.scope ?? null;
    this.full = options.full ?? null;
    this.rows = options.rows ?? null;
    this.currencies = options.currencies ?? [];
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const FALLBACK_MESSAGE = 'The request failed.';
const MAX_MESSAGE_LENGTH = 300;
const MAX_ISSUES_SHOWN = 3;

/** Reason phrases for when a reply carries neither a message nor one. */
const STATUS_TEXT: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  408: 'Request Timeout',
  409: 'Conflict',
  413: 'Content Too Large',
  422: 'Unprocessable Content',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
  504: 'Gateway Timeout',
};

function shorten(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > MAX_MESSAGE_LENGTH
    ? `${flat.slice(0, MAX_MESSAGE_LENGTH - 1).trimEnd()}…`
    : flat;
}

/** One FastAPI / pydantic validation issue: `inputs.company_domain: Field required`. */
function describeIssue(issue: unknown): string | null {
  if (typeof issue === 'string') return textMessage(issue, 0);
  if (!isRecord(issue)) return null;
  const msg =
    typeof issue.msg === 'string'
      ? issue.msg
      : typeof issue.message === 'string'
        ? issue.message
        : null;
  if (!msg) return null;
  const loc = Array.isArray(issue.loc)
    ? issue.loc
        // `body`, `query` and `path` say where FastAPI looked, not what is wrong.
        .filter(
          (part, index) =>
            !(index === 0 && ['body', 'query', 'path'].includes(String(part)))
        )
        .map(String)
        .join('.')
    : '';
  return loc ? `${loc}: ${msg}` : msg;
}

/** Text that is itself a JSON body is read as one; markup is never shown. */
function textMessage(text: string, depth: number): string | null {
  const trimmed = text.trim();
  if (!trimmed || trimmed === '[object Object]') return null;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return bodyMessage(JSON.parse(trimmed), depth + 1);
    } catch {
      return null;
    }
  }
  if (/<\/?[a-z][^>]*>/i.test(trimmed)) return null;
  return trimmed;
}

/**
 * A readable message from a Brain error body: `detail`, `message`, `text` or
 * `error`, including FastAPI validation lists and the HTTP 200
 * `{ code: 100, error: [...] }` envelope. Null when the body carries none.
 */
function bodyMessage(body: unknown, depth = 0): string | null {
  if (depth > 4) return null;
  if (typeof body === 'string') return textMessage(body, depth);
  if (Array.isArray(body)) {
    const issues = body
      .map(describeIssue)
      .filter((issue): issue is string => Boolean(issue));
    return issues.length ? issues.slice(0, MAX_ISSUES_SHOWN).join('; ') : null;
  }
  if (!isRecord(body)) return null;
  for (const key of ['detail', 'message', 'text', 'error', 'msg']) {
    const found = bodyMessage(body[key], depth + 1);
    if (found) return found;
  }
  return null;
}

function statusOf(error: unknown): number | null {
  if (!isRecord(error)) return null;
  if (typeof error.status === 'number') return error.status;
  const response = error.response;
  return isRecord(response) && typeof response.status === 'number'
    ? response.status
    : null;
}

/** The Brain's 409 detail when a run to move is already in another Space. */
const RUN_IN_OTHER_SPACE_DETAIL = 'Run belongs to another Space';

/**
 * Replies whose meaning the UI knows better than the Brain's English detail:
 * too many runs at once (429), and cancelling a run that already ended (409
 * with a plain-text detail; approval conflicts carry an object detail).
 */
function knownStatusMessage(error: unknown): string | null {
  const status = statusOf(error);
  if (status === 429) return i18next.t('layout.gtm-error-too-many-runs');
  if (status === 409) {
    const response = isRecord(error) ? error.response : null;
    const data = isRecord(response) ? response.data : null;
    if (isRecord(data) && data.detail === RUN_IN_OTHER_SPACE_DETAIL) {
      return i18next.t('layout.gtm-error-run-in-other-space');
    }
    if (isRecord(data) && typeof data.detail === 'string') {
      return i18next.t('layout.gtm-error-run-not-running');
    }
  }
  return null;
}

/**
 * A short, readable message for any failed GTM call. Never raw JSON or
 * markup: falls back to the HTTP status and its reason phrase.
 */
export function gtmErrorMessage(error: unknown): string {
  const known = knownStatusMessage(error);
  if (known) return known;
  const response = isRecord(error) ? error.response : null;
  const fromBody = isRecord(response) ? bodyMessage(response.data) : null;
  if (fromBody) return shorten(fromBody);

  // The HTTP client puts a non-JSON body, or its own summary, in the message.
  const message =
    error instanceof Error
      ? textMessage(error.message, 0)
      : typeof error === 'string'
        ? textMessage(error, 0)
        : null;
  if (message && !/^HTTP \d{3}$/.test(message)) return shorten(message);

  const status = statusOf(error);
  if (status !== null) {
    const statusText =
      isRecord(response) &&
      typeof response.statusText === 'string' &&
      response.statusText
        ? response.statusText
        : (STATUS_TEXT[status] ?? '');
    return `HTTP ${status} ${statusText}`.trim();
  }
  return FALLBACK_MESSAGE;
}

/**
 * The Brain's request validation answers HTTP 200 with `{ code: 100, ... }`
 * rather than an error status. A real GTM payload is an array or an object
 * without a numeric `code`, so any such envelope is an error.
 */
function rejectEnvelope(data: unknown): void {
  if (isRecord(data) && typeof data.code === 'number' && data.code !== 0) {
    throw new GtmApiError(
      data.code === 100 ? 'validation' : 'request',
      shorten(bodyMessage(data) ?? 'The request was rejected.')
    );
  }
}

function toApiError(error: unknown): GtmApiError {
  if (error instanceof GtmApiError) return error;
  const status = statusOf(error);
  const response = isRecord(error) ? error.response : null;
  const data = isRecord(response) ? response.data : null;
  const detail = isRecord(data) ? data.detail : null;
  const code =
    isRecord(detail) && typeof detail.code === 'string' ? detail.code : null;
  if (status === 409 && isRecord(detail)) {
    return new GtmApiError('conflict', gtmErrorMessage(error), {
      status,
      code,
      failedChecks: Array.isArray(detail.failed_checks)
        ? (detail.failed_checks as CheckResult[])
        : [],
      full:
        typeof detail.current === 'number' && typeof detail.adding === 'number'
          ? { current: detail.current, adding: detail.adding }
          : null,
    });
  }
  const field =
    isRecord(detail) && typeof detail.field === 'string' ? detail.field : null;
  return new GtmApiError('request', gtmErrorMessage(error), {
    status,
    code,
    field,
    step:
      isRecord(detail) && typeof detail.step === 'string' ? detail.step : null,
    saves:
      isRecord(detail) && Array.isArray(detail.saves)
        ? (detail.saves as DraftSaveRecord[])
        : [],
    scope:
      isRecord(detail) && typeof detail.scope === 'string'
        ? detail.scope
        : null,
    rows:
      isRecord(detail) && typeof detail.rows === 'number' ? detail.rows : null,
    currencies:
      isRecord(detail) && Array.isArray(detail.currencies)
        ? detail.currencies.map(String)
        : [],
  });
}

export async function call<T>(
  request: () => Promise<unknown>,
  accept: (data: unknown) => data is T
): Promise<T> {
  let data: unknown;
  try {
    data = await request();
  } catch (error) {
    throw toApiError(error);
  }
  rejectEnvelope(data);
  if (!accept(data)) {
    throw new GtmApiError('shape', 'The Brain returned an unexpected reply.');
  }
  return data;
}

// The Brain validates its own responses; these only reject non-JSON shapes.
const asList =
  <T>() =>
  (data: unknown): data is T[] =>
    Array.isArray(data);
export const asObject =
  <T>() =>
  (data: unknown): data is T =>
    isRecord(data);

/**
 * Which runs and review items a list returns. With a Space: that Space's
 * items and the ones in No Space (`space_id` null), which the screens show
 * as their own group. Without one (no Space exists yet): every item.
 */
/**
 * Which items a list returns: one Space (optionally with No Space), only
 * No Space (`spaceId: null, noSpaceOnly: true`), or everything.
 */
export interface GtmScope {
  spaceId: string | null;
  /** With a Space, also list items in No Space. Default true. */
  includeNoSpace?: boolean;
  /** Without a Space, list only items in No Space. */
  noSpaceOnly?: boolean;
}

function scopeParams(scope?: GtmScope): Record<string, string | boolean> {
  if (!scope?.spaceId) return scope?.noSpaceOnly ? { no_space: true } : {};
  return scope.includeNoSpace === false
    ? { space_id: scope.spaceId }
    : { space_id: scope.spaceId, no_space: true };
}

export async function listRuns(
  limit = 200,
  scope?: GtmScope,
  playbookId?: string
): Promise<RunRecord[]> {
  return call(
    () =>
      fetchGet('/gtm/playbook-runs', {
        limit,
        ...scopeParams(scope),
        ...(playbookId ? { playbook_id: playbookId } : {}),
      }),
    asList<RunRecord>()
  );
}

export async function listPlaybooks(): Promise<Playbook[]> {
  return call(() => fetchGet('/gtm/playbooks'), asList<Playbook>());
}

export type ExportFormat = 'md' | 'pptx';

/**
 * An approved battlecard as Markdown or launch kit as slides. The Brain
 * names the file; 409 when the item is not approved or has no such output.
 */
export async function exportReviewItem(
  id: string,
  format: ExportFormat
): Promise<Blob> {
  try {
    return await fetchGetBlob(
      `/gtm/review-items/${encodeURIComponent(id)}/export`,
      { format }
    );
  } catch (error) {
    throw toApiError(error);
  }
}

export async function startRun(body: StartRunRequest): Promise<RunRecord> {
  return call(
    () => fetchPost('/gtm/playbook-runs', body),
    asObject<RunRecord>()
  );
}

/** One run by id, in any Space. 404 when there is none. */
export async function getRun(runId: string): Promise<RunRecord> {
  return call(
    () => fetchGet(`/gtm/playbook-runs/${encodeURIComponent(runId)}`),
    asObject<RunRecord>()
  );
}

/** Stop a run that is still researching. 409 when it has already ended. */
export async function cancelRun(runId: string): Promise<RunRecord> {
  return call(
    () => fetchPost(`/gtm/playbook-runs/${encodeURIComponent(runId)}/cancel`),
    asObject<RunRecord>()
  );
}

/**
 * Review items of a status in a scope, the newest 200; with `runIds`, every
 * item of those runs (at most 100 runs).
 */
export async function listReviewItems(
  status?: ReviewStatus,
  scope?: GtmScope,
  runIds?: string[]
): Promise<ReviewItemView[]> {
  const params = {
    ...(status ? { status } : {}),
    ...scopeParams(scope),
    ...(runIds?.length ? { run_id: runIds } : {}),
  };
  return call(
    () =>
      fetchGet(
        '/gtm/review-items',
        Object.keys(params).length ? params : undefined
      ),
    asList<ReviewItemView>()
  );
}

const spacePath = (spaceId: string) =>
  `/gtm/spaces/${encodeURIComponent(spaceId)}`;

/** A Space's GTM settings; the defaults (revision 0) when none are saved. */
export async function getSpaceSettings(
  spaceId: string
): Promise<SpaceSettingsRecord> {
  return call(
    () => fetchGet(`${spacePath(spaceId)}/settings`),
    asObject<SpaceSettingsRecord>()
  );
}

/** Replace a Space's GTM settings; its pending drafts are checked again. */
export async function saveSpaceSettings(
  spaceId: string,
  settings: SpaceSettings
): Promise<SpaceSettingsSaved> {
  return call(
    () => fetchPut(`${spacePath(spaceId)}/settings`, settings),
    asObject<SpaceSettingsSaved>()
  );
}

/**
 * Which No Space runs to move: by id, every run of some accounts, or every
 * run that names an account. The Brain resolves the last two (L-4).
 */
export type MoveRunsChoice =
  { run_ids: string[] } | { domains: string[] } | { all: true };

/** Move runs in No Space, with their review items, into a Space. */
export async function moveRunsToSpace(
  spaceId: string,
  runs: MoveRunsChoice
): Promise<MoveRunsResult> {
  return call(
    () => fetchPost(`${spacePath(spaceId)}/runs/move`, runs),
    asObject<MoveRunsResult>()
  );
}

/**
 * A page of a Space's accounts, newest event first; with `noSpace`, No
 * Space's; with neither, the accounts researched in any Space. With `q`,
 * those whose website or HubSpot company name contains it. `limit` 1 to
 * 1,000.
 */
export async function listAccountRows(
  spaceId: string | null,
  options: {
    noSpace?: boolean;
    q?: string;
    after?: string | null;
    limit?: number;
  } = {}
): Promise<AccountRowsPage> {
  return call(
    () =>
      fetchGet('/gtm/account-rows', {
        ...(spaceId
          ? { space_id: spaceId }
          : options.noSpace
            ? { no_space: true }
            : {}),
        limit: options.limit ?? 100,
        ...(options.q ? { q: options.q } : {}),
        ...(options.after ? { after: options.after } : {}),
      }),
    asObject<AccountRowsPage>()
  );
}

/** A page of runs in a Space, by playbook or account; `limit` 1 to 100. */
export async function pageRuns(
  spaceId: string | null,
  options: {
    playbookId?: string;
    accountDomain?: string;
    after?: string | null;
    limit?: number;
  } = {}
): Promise<RunsPage> {
  return call(
    () =>
      fetchGet('/gtm/playbook-runs/page', {
        ...(spaceId ? { space_id: spaceId } : {}),
        limit: options.limit ?? 100,
        ...(options.playbookId ? { playbook_id: options.playbookId } : {}),
        ...(options.accountDomain
          ? { account_domain: options.accountDomain }
          : {}),
        ...(options.after ? { after: options.after } : {}),
      }),
    asObject<RunsPage>()
  );
}

/** A page of a Space's review items of a status; `limit` 1 to 1,000. */
export async function pageReviewItems(
  spaceId: string | null,
  status: ReviewStatus,
  options: { after?: string | null; limit?: number } = {}
): Promise<CampaignReviewPage> {
  return call(
    () =>
      fetchGet('/gtm/review-items/page', {
        status,
        ...(spaceId ? { space_id: spaceId } : {}),
        limit: options.limit ?? 100,
        ...(options.after ? { after: options.after } : {}),
      }),
    asObject<CampaignReviewPage>()
  );
}

/**
 * Accounts, claims and drafts containing `q` in a Space, or in every Space
 * without one; at most `limit` (up to 50) of each.
 */
export async function searchGtm(
  q: string,
  spaceId: string | null,
  limit = 50
): Promise<GtmSearchResults> {
  return call(
    () =>
      fetchGet('/gtm/search', {
        q,
        limit,
        ...(spaceId ? { space_id: spaceId } : {}),
      }),
    asObject<GtmSearchResults>()
  );
}

/**
 * `revision` is the item's revision when it was loaded: the Brain refuses a
 * decision on an item edited since, so nobody approves text they haven't seen.
 */
export async function approveReviewItem(
  id: string,
  reviewer: string,
  revision: number
): Promise<ReviewItem> {
  return call(
    () =>
      fetchPost(`/gtm/review-items/${encodeURIComponent(id)}/approve`, {
        reviewer,
        revision,
      }),
    asObject<ReviewItem>()
  );
}

export async function rejectReviewItem(
  id: string,
  reviewer: string,
  reason: string,
  revision: number
): Promise<ReviewItem> {
  return call(
    () =>
      fetchPost(`/gtm/review-items/${encodeURIComponent(id)}/reject`, {
        reviewer,
        reason,
        revision,
      }),
    asObject<ReviewItem>()
  );
}

/** Save a person's edit of a pending item; the Brain checks it again. */
export async function saveReviewEdit(
  id: string,
  editor: string,
  revision: number,
  output: EditOutput
): Promise<ReviewItemView> {
  return call(
    () =>
      fetchPut(`/gtm/review-items/${encodeURIComponent(id)}/edit`, {
        editor,
        revision,
        output,
      }),
    asObject<ReviewItemView>()
  );
}

/** Return a pending item to the model's original. */
export async function discardReviewEdit(
  id: string,
  editor: string,
  revision: number
): Promise<ReviewItemView> {
  return call(
    () =>
      fetchPost(`/gtm/review-items/${encodeURIComponent(id)}/edit/discard`, {
        editor,
        revision,
      }),
    asObject<ReviewItemView>()
  );
}

/**
 * Link a Session to the account it is about. `project_id` and `space_id` go
 * to the Brain exactly as the Session stores hold them.
 */
export async function createSessionLink(body: {
  space_id: string;
  project_id: string;
  kind: 'account';
  ref: string;
}): Promise<SessionLink> {
  return call(
    () => fetchPost('/gtm/session-links', body),
    asObject<SessionLink>()
  );
}

/** Remove a link whose Session the server refused, so it never existed. */
export async function deleteSessionLink(body: {
  space_id: string;
  project_id: string;
  kind: 'account';
  ref: string;
}): Promise<void> {
  try {
    await fetchPost('/gtm/session-links/delete', body);
  } catch (error) {
    throw toApiError(error);
  }
}

/**
 * Import a CSV file's text into a Space. File-level refusals carry a `code`:
 * `too_large` (413), `no_domain_column`, `too_many_rows` or `bad_csv` (422).
 */
export async function importAccounts(
  spaceId: string,
  csv: string
): Promise<ImportResult> {
  return call(
    () => fetchPost(`${spacePath(spaceId)}/accounts/import`, { csv }),
    asObject<ImportResult>()
  );
}

/** Remove the accounts one import added, except those with a run. */
export async function undoImport(importId: string): Promise<UndoImportResult> {
  return call(
    () => fetchDelete(`/gtm/imports/${encodeURIComponent(importId)}`),
    asObject<UndoImportResult>()
  );
}

/** Imported accounts of one Space, or of every Space without one. */
/** Imported accounts of a Space (every Space without one); with `domain`, that account's. */
export async function listAccounts(
  spaceId: string | null,
  domain?: string
): Promise<ImportedAccount[]> {
  const params = {
    ...(spaceId ? { space_id: spaceId } : {}),
    ...(domain ? { domain } : {}),
  };
  return call(
    () =>
      fetchGet(
        '/gtm/accounts',
        Object.keys(params).length ? params : undefined
      ),
    asList<ImportedAccount>()
  );
}

/** Remove an imported account. 409 (`has_runs`) when a run names it. */
export async function removeAccount(id: string): Promise<void> {
  await call(
    () => fetchDelete(`/gtm/accounts/${encodeURIComponent(id)}`),
    asObject<unknown>()
  );
}

/** A Space's mailbox and whether its password can still be read. */
export async function getMailbox(spaceId: string): Promise<MailboxView> {
  return call(
    () => fetchGet(`${spacePath(spaceId)}/mailbox`),
    asObject<MailboxView>()
  );
}

/**
 * Test the mailbox and save it only when every step passes. 422
 * `mailbox_test` names the failed `step`; 503 `password_unavailable`.
 */
export async function saveMailbox(
  spaceId: string,
  body: MailboxSettings & { secret_ref: string; account_scope_digest: string }
): Promise<MailboxSaved> {
  return call(
    () => fetchPut(`${spacePath(spaceId)}/mailbox`, body),
    asObject<MailboxSaved>()
  );
}

/** Delete the mailbox; the reply is what was deleted. */
export async function deleteMailbox(spaceId: string): Promise<MailboxView> {
  return call(
    () => fetchDelete(`${spacePath(spaceId)}/mailbox`),
    asObject<MailboxView>()
  );
}

/** A Space's HubSpot connection, whether its key can be read, and the newest import. */
export async function getHubSpot(
  spaceId: string
): Promise<HubSpotConnectionView> {
  return call(
    () => fetchGet(`${spacePath(spaceId)}/hubspot`),
    asObject<HubSpotConnectionView>()
  );
}

/**
 * Test the stored key with one read of companies and one of contacts, and
 * save the connection only if both pass. 422 `bad_key` or `missing_scope`
 * (with `scope`); 502 `failed` or `rate_limited`; 503 `key_unavailable`.
 */
export async function saveHubSpot(
  spaceId: string,
  body: { secret_ref: string; account_scope_digest: string }
): Promise<HubSpotConnectionSaved> {
  return call(
    () => fetchPut(`${spacePath(spaceId)}/hubspot`, body),
    asObject<HubSpotConnectionSaved>()
  );
}

/** Cancel a running import and delete the connection; the reply is what was deleted. */
export async function deleteHubSpot(
  spaceId: string
): Promise<HubSpotConnectionView> {
  return call(
    () => fetchDelete(`${spacePath(spaceId)}/hubspot`),
    asObject<HubSpotConnectionView>()
  );
}

/** Start an import. 409 `not_connected` or `import_running`; 503 `key_unavailable`. */
export async function startHubSpotImport(
  spaceId: string,
  startedBy: string
): Promise<HubSpotImport> {
  return call(
    () =>
      fetchPost(`${spacePath(spaceId)}/hubspot/imports`, {
        started_by: startedBy,
      }),
    asObject<HubSpotImport>()
  );
}

export async function getHubSpotImport(id: string): Promise<HubSpotImport> {
  return call(
    () => fetchGet(`/gtm/hubspot/imports/${encodeURIComponent(id)}`),
    asObject<HubSpotImport>()
  );
}

/** Ask a running import to stop before its next request. */
export async function cancelHubSpotImport(id: string): Promise<HubSpotImport> {
  return call(
    () => fetchPost(`/gtm/hubspot/imports/${encodeURIComponent(id)}/cancel`),
    asObject<HubSpotImport>()
  );
}

/** The HubSpot contacts stored for one domain of a Space. */
export async function listContacts(
  spaceId: string,
  domain: string
): Promise<StoredContact[]> {
  return call(
    () => fetchGet(`${spacePath(spaceId)}/contacts`, { domain }),
    asList<StoredContact>()
  );
}

/** Delete a domain's contacts. 409 `import_running` while an import runs. */
export async function deleteContacts(
  spaceId: string,
  domain: string
): Promise<{ deleted: number }> {
  return call(
    () =>
      fetchDelete(
        `${spacePath(spaceId)}/contacts?domain=${encodeURIComponent(domain)}`
      ),
    asObject<{ deleted: number }>()
  );
}

/** The newest entries containing `query`, and the size of the whole list. */
export async function listSuppressions(
  spaceId: string,
  query = ''
): Promise<SuppressionPage> {
  return call(
    () =>
      fetchGet(
        `${spacePath(spaceId)}/suppressions`,
        query ? { q: query } : undefined
      ),
    asObject<SuppressionPage>()
  );
}

/** Add an address or `@domain`. 422 `not_address` for anything else. */
export async function addSuppression(
  spaceId: string,
  entry: string
): Promise<SuppressionsAdded> {
  return call(
    () => fetchPost(`${spacePath(spaceId)}/suppressions`, { entry }),
    asObject<SuppressionsAdded>()
  );
}

export async function removeSuppression(
  spaceId: string,
  entry: string
): Promise<SuppressionRemoved> {
  return call(
    () =>
      fetchDelete(
        `${spacePath(spaceId)}/suppressions?entry=${encodeURIComponent(entry)}`
      ),
    asObject<SuppressionRemoved>()
  );
}

/**
 * Import a CSV file's `email` column. File-level refusals carry a `code`:
 * `too_large` (413), `no_email_column`, `too_many_rows` or `bad_csv` (422).
 */
export async function importSuppressions(
  spaceId: string,
  csv: string
): Promise<SuppressionsImported> {
  return call(
    () => fetchPost(`${spacePath(spaceId)}/suppressions/import`, { csv }),
    asObject<SuppressionsImported>()
  );
}

/**
 * Save an approved email, or the unsaved emails of an approved sequence, to
 * the Space mailbox's drafts folder. Nothing is sent.
 */
export async function saveToDrafts(
  id: string,
  body: { saved_by: string; recipient?: string; again?: boolean }
): Promise<{ saves: DraftSaveRecord[] }> {
  return call(
    () =>
      fetchPost(
        `/gtm/review-items/${encodeURIComponent(id)}/save-to-drafts`,
        body
      ),
    asObject<{ saves: DraftSaveRecord[] }>()
  );
}

// -- Campaigns -----------------------------------------------------------

/** Accounts to add: these domains, or every account in the Space. */
/**
 * Accounts by website, or every account in the Space (those `q` finds)
 * except `except_domains`.
 */
export type CampaignAccountsChoice =
  | { domains: string[] }
  | { all_in_space: true; q?: string; except_domains?: string[] };

const campaignPath = (id: string) => `/gtm/campaigns/${encodeURIComponent(id)}`;
const campaignRunPath = (id: string) =>
  `/gtm/campaign-runs/${encodeURIComponent(id)}`;

export async function listCampaigns(spaceId: string): Promise<Campaign[]> {
  return call(
    () => fetchGet(`${spacePath(spaceId)}/campaigns`),
    asList<Campaign>()
  );
}

/**
 * Create a campaign, adding accounts in the same step. 409 `name_taken` or
 * `campaign_full` (with `current` and `adding`); 422 `not_in_space`.
 */
export async function createCampaign(
  spaceId: string,
  name: string,
  accounts: CampaignAccountsChoice | null = null
): Promise<{ campaign: Campaign; added: number; already: number }> {
  return call(
    () => fetchPost(`${spacePath(spaceId)}/campaigns`, { name, ...accounts }),
    asObject<{ campaign: Campaign; added: number; already: number }>()
  );
}

/**
 * Every account in the Space, imported or researched, as the Brain counts
 * them; with `q`, those the Accounts search finds.
 */
export async function countSpaceAccounts(
  spaceId: string,
  q?: string
): Promise<number> {
  const body = await call(
    () =>
      fetchGet(`${spacePath(spaceId)}/accounts/count`, q ? { q } : undefined),
    asObject<{ total: number }>()
  );
  return body.total;
}

export async function getCampaign(id: string): Promise<Campaign> {
  return call(() => fetchGet(campaignPath(id)), asObject<Campaign>());
}

/** Rename. 409 `name_taken`. */
export async function renameCampaign(
  id: string,
  name: string
): Promise<Campaign> {
  return call(
    () => fetchPatch(campaignPath(id), { name }),
    asObject<Campaign>()
  );
}

/** Cancel its run, if one goes, and delete it; runs and drafts stay. */
export async function deleteCampaign(id: string): Promise<void> {
  await call(() => fetchDelete(campaignPath(id)), asObject<unknown>());
}

export async function listCampaignAccounts(
  id: string,
  after = 0
): Promise<CampaignAccountPage> {
  return call(
    () => fetchGet(`${campaignPath(id)}/accounts`, { after, limit: 100 }),
    asObject<CampaignAccountPage>()
  );
}

/** 409 `campaign_full` (with `current` and `adding`); 422 `not_in_space`. */
export async function addCampaignAccounts(
  id: string,
  accounts: CampaignAccountsChoice
): Promise<{ added: number; already: number }> {
  return call(
    () => fetchPost(`${campaignPath(id)}/accounts`, accounts),
    asObject<{ added: number; already: number }>()
  );
}

export async function removeCampaignAccount(
  id: string,
  domain: string
): Promise<void> {
  await call(
    () =>
      fetchDelete(`${campaignPath(id)}/accounts/${encodeURIComponent(domain)}`),
    asObject<unknown>()
  );
}

export async function previewCampaignRun(
  id: string,
  titleWords: string,
  scope: CampaignScope
): Promise<CampaignPreview> {
  return call(
    () =>
      fetchPost(`${campaignPath(id)}/preview`, {
        title_words: titleWords,
        scope,
      }),
    asObject<CampaignPreview>()
  );
}

export interface StartCampaignRunBody {
  playbook_id: string;
  persona: string;
  angle: string;
  title_words: string;
  seniority: Seniority;
  scope: CampaignScope;
  model: ModelSettings;
  search?: SearchSettings;
}

/** 409 `run_active`; 422 `no_matching_contact` or `invalid`. */
export async function startCampaignRun(
  id: string,
  body: StartCampaignRunBody
): Promise<CampaignRun> {
  return call(
    () => fetchPost(`${campaignPath(id)}/runs`, body),
    asObject<CampaignRun>()
  );
}

/** The newest campaign runs in every Space, for the notices. */
export async function listCampaignRuns(): Promise<CampaignRun[]> {
  return call(() => fetchGet('/gtm/campaign-runs'), asList<CampaignRun>());
}

/** 409 `wrong_state` when the run isn't running. */
export async function pauseCampaignRun(id: string): Promise<CampaignRun> {
  return call(
    () => fetchPost(`${campaignRunPath(id)}/pause`),
    asObject<CampaignRun>()
  );
}

/** Resume with the model now selected; 409 `wrong_state` unless paused. */
export async function resumeCampaignRun(
  id: string,
  model: ModelSettings,
  search: SearchSettings | null
): Promise<CampaignRun> {
  return call(
    () =>
      fetchPost(`${campaignRunPath(id)}/resume`, {
        model,
        ...(search ? { search } : {}),
      }),
    asObject<CampaignRun>()
  );
}

export async function cancelCampaignRun(id: string): Promise<CampaignRun> {
  return call(
    () => fetchPost(`${campaignRunPath(id)}/cancel`),
    asObject<CampaignRun>()
  );
}

/** A campaign's review items of a status, newest first, 100 at a time. */
export async function listCampaignReviewItems(
  id: string,
  status: ReviewStatus,
  after: string | null = null
): Promise<CampaignReviewPage> {
  return call(
    () =>
      fetchGet(`${campaignPath(id)}/review-items`, {
        status,
        limit: 100,
        ...(after ? { after } : {}),
      }),
    asObject<CampaignReviewPage>()
  );
}

// -- Deals and the pipeline digest ---------------------------------------

/**
 * A deals CSV's headers, row count and proposed columns. 413
 * `deal_csv_too_large`; 422 `deal_csv_too_many_rows` (with `rows`),
 * `deal_csv_not_csv` or `deal_csv_no_header`.
 */
export async function readDealCsvHeader(
  spaceId: string,
  text: string
): Promise<DealCsvHeader> {
  return call(
    () => fetchPost(`${spacePath(spaceId)}/deal-exports/csv/header`, { text }),
    asObject<DealCsvHeader>()
  );
}

/**
 * Load a deals CSV as an export; the mapping is saved in the Space. Also
 * 422 `deal_mapping_incomplete`, `deal_mapping_repeats`,
 * `deal_date_order_needed` or `mixed_currency` (with `currencies`).
 */
export async function loadDealCsv(
  spaceId: string,
  body: {
    text: string;
    file_name: string;
    loaded_by: string;
    mapping: DealMapping;
  }
): Promise<DealCsvLoaded> {
  return call(
    () => fetchPost(`${spacePath(spaceId)}/deal-exports/csv`, body),
    asObject<DealCsvLoaded>()
  );
}

/** Start a HubSpot load. 409 `load_running` or `hubspot_not_connected`. */
export async function startDealLoad(
  spaceId: string,
  loadedBy: string
): Promise<DealLoad> {
  return call(
    () =>
      fetchPost(`${spacePath(spaceId)}/deal-exports/hubspot`, {
        loaded_by: loadedBy,
      }),
    asObject<DealLoad>()
  );
}

/** The running or last HubSpot load since the Brain started; null for none. */
export async function getDealLoad(spaceId: string): Promise<DealLoad | null> {
  return call(
    () => fetchGet(`${spacePath(spaceId)}/deal-exports/hubspot`),
    (data: unknown): data is DealLoad | null => data === null || isRecord(data)
  );
}

/** Stop a running HubSpot load; it ends as cancelled and loads nothing. */
export async function cancelDealLoad(spaceId: string): Promise<DealLoad> {
  return call(
    () => fetchDelete(`${spacePath(spaceId)}/deal-exports/hubspot`),
    asObject<DealLoad>()
  );
}

/** A Space's exports, newest first, 100 at a time. */
export async function listDealExports(
  spaceId: string,
  cursor: string | null = null
): Promise<DealExportPage> {
  return call(
    () =>
      fetchGet(
        `${spacePath(spaceId)}/deal-exports`,
        cursor ? { cursor } : undefined
      ),
    asObject<DealExportPage>()
  );
}

/** Delete an export and its deals; digests keep theirs. 404 `export_not_found`. */
export async function deleteDealExport(id: string): Promise<void> {
  await call(
    () => fetchDelete(`/gtm/deal-exports/${encodeURIComponent(id)}`),
    asObject<unknown>()
  );
}

/** The stages of the Space's CSV exports and their marks. */
export async function getDealStages(spaceId: string): Promise<DealStages> {
  return call(
    () => fetchGet(`${spacePath(spaceId)}/deal-stages`),
    asObject<DealStages>()
  );
}

/** Save every stage's mark. 409 `revision_conflict` when they changed since. */
export async function saveDealStages(
  spaceId: string,
  revision: number,
  stages: Pick<DealStage, 'pipeline' | 'stage' | 'mark'>[]
): Promise<DealStages> {
  return call(
    () => fetchPut(`${spacePath(spaceId)}/deal-stages`, { revision, stages }),
    asObject<DealStages>()
  );
}

/** One figure's deals (its index in the digest), 100 at a time. */
export async function listFigureDeals(
  runId: string,
  figure: number,
  cursor: number | null = null
): Promise<FigureDealPage> {
  return call(
    () =>
      fetchGet(`/gtm/playbook-runs/${encodeURIComponent(runId)}/digest-deals`, {
        figure,
        ...(cursor !== null ? { cursor } : {}),
      }),
    asObject<FigureDealPage>()
  );
}

// -- Schedule firings ----------------------------------------------------

const firingPath = (executionId: string) =>
  `/gtm/schedule-firings/${encodeURIComponent(executionId)}`;

/**
 * Start a schedule's firing with the model selected now, or none. A repeat
 * with the same execution returns the stored firing.
 */
export async function startScheduleFiring(
  spaceId: string,
  body: {
    execution_id: string;
    trigger_id: number;
    schedule_name: string;
    gtm: GtmScheduleSpec;
    model: ModelSettings | null;
    search: SearchSettings | null;
  }
): Promise<ScheduleFiring> {
  return call(
    () => fetchPost(`${spacePath(spaceId)}/schedule-firings`, body),
    asObject<ScheduleFiring>()
  );
}

/** Firings that have ended and aren't reported to the local server yet. */
export async function listUnreportedScheduleFirings(): Promise<
  ScheduleFiring[]
> {
  return call(
    () => fetchGet('/gtm/schedule-firings', { unreported: true }),
    asList<ScheduleFiring>()
  );
}

/** 404 when the Brain has no firing for the execution. */
export async function getScheduleFiring(
  executionId: string
): Promise<ScheduleFiring> {
  return call(
    () => fetchGet(firingPath(executionId)),
    asObject<ScheduleFiring>()
  );
}

export async function markScheduleFiringReported(
  executionId: string
): Promise<ScheduleFiring> {
  return call(
    () => fetchPost(`${firingPath(executionId)}/reported`),
    asObject<ScheduleFiring>()
  );
}

// -- Deleting GTM data (ADR 0013) ------------------------------------------

/** What deleting the target would remove now, its linked Sessions and any block. */
export async function previewDeletion(
  target: DeletionTarget
): Promise<DeletionPreview> {
  return call(
    () => fetchPost('/gtm/deletions/preview', target),
    asObject<DeletionPreview>()
  );
}

/**
 * Delete a run or accounts and log it. 409 with a block's `code` (D-10);
 * 404 `not_found` for an unknown run.
 */
export async function deleteRecords(
  target: DeletionTarget,
  deletedBy: string
): Promise<DeletionCounts> {
  return call(
    () => fetchPost('/gtm/deletions', { ...target, deleted_by: deletedBy }),
    asObject<DeletionCounts>()
  );
}

/** A deletion log, newest first: a Space's, or No Space's with null. */
export async function listDeletions(
  spaceId: string | null,
  after: string | null,
  limit = 100
): Promise<DeletionPage> {
  return call(
    () =>
      fetchGet('/gtm/deletions', {
        ...(spaceId ? { space_id: spaceId } : { no_space: true }),
        limit,
        ...(after ? { after } : {}),
      }),
    asObject<DeletionPage>()
  );
}

/** Delete old records: the age in days, or null when off. */
export async function getRetention(
  spaceId: string
): Promise<{ days: number | null }> {
  return call(
    () => fetchGet(`${spacePath(spaceId)}/retention`),
    asObject<{ days: number | null }>()
  );
}

/** The runs and drafts a pass with this age would delete now. */
export async function previewRetention(
  spaceId: string,
  days: number
): Promise<RetentionDeleted> {
  return call(
    () => fetchGet(`${spacePath(spaceId)}/retention/preview`, { days }),
    asObject<RetentionDeleted>()
  );
}

/** Save Delete old records (null turns it off); when on, a pass runs at once. */
export async function saveRetention(
  spaceId: string,
  days: number | null
): Promise<RetentionDeleted & { days: number | null }> {
  return call(
    () => fetchPut(`${spacePath(spaceId)}/retention`, { days }),
    asObject<RetentionDeleted & { days: number | null }>()
  );
}

/**
 * Delete every GTM record of a Space (D-5); the reply names the secrets to
 * delete. 503 `busy` when its work didn't stop in time.
 */
export async function deleteSpaceGtm(
  spaceId: string
): Promise<SpaceGtmDeleted> {
  return call(
    () => fetchDelete(spacePath(spaceId)),
    asObject<SpaceGtmDeleted>()
  );
}

export type { ModelSettings };

/**
 * The file name the Brain gives an export (`exports.export_name`): the kind,
 * the account with anything but `a-z0-9.-` replaced, and the decision date.
 */
export function exportFileName(
  kind: 'battlecard' | 'launch-kit',
  accountId: string,
  decidedAt: string,
  format: ExportFormat
): string {
  const account =
    accountId
      .toLowerCase()
      .replace(/[^a-z0-9.-]+/g, '-')
      .replace(/^[.-]+|[.-]+$/g, '') || 'export';
  return `${kind}-${account}-${decidedAt.slice(0, 10)}.${format}`;
}
