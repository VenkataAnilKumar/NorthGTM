// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { GtmApiError, gtmErrorMessage, listAccounts, listRuns } from './api';
import type { ImportedAccount, RunRecord } from './types';

/** Runs refresh this often while a run is researching. */
export const RUN_POLL_INTERVAL_MS = 3000;
/** And this often otherwise, so runs started elsewhere show up. */
export const IDLE_POLL_INTERVAL_MS = 15000;

const RUN_LIST_LIMIT = 200;

export interface RunsSnapshot {
  data: RunRecord[];
  /** Imported accounts of the scope's Space, or of every Space without one. */
  accounts: ImportedAccount[];
  loading: boolean;
  error: GtmApiError | null;
}

/** What a scope shows before its first answer. */
const LOADING: RunsSnapshot = Object.freeze({
  data: [] as RunRecord[],
  accounts: [] as ImportedAccount[],
  loading: true,
  error: null,
}) as RunsSnapshot;

export function asApiError(error: unknown): GtmApiError {
  return error instanceof GtmApiError
    ? error
    : new GtmApiError('request', gtmErrorMessage(error));
}

export const pageVisible = () =>
  typeof document === 'undefined' || document.visibilityState !== 'hidden';

function newestFirst(...lists: RunRecord[][]): RunRecord[] {
  return lists
    .flat()
    .sort(
      (a, b) =>
        b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id)
    );
}

/**
 * The runs one scope lists. A Space gets its own newest 200 and the newest
 * 200 in No Space, each with its own limit, so many older No Space runs
 * can't push the Space's accounts off the list. No Space (`null`) gets the
 * newest 200 runs of any Space.
 */
async function fetchRuns(spaceId: string | null): Promise<RunRecord[]> {
  if (!spaceId) return listRuns(RUN_LIST_LIMIT);
  return newestFirst(
    ...(await Promise.all([
      listRuns(RUN_LIST_LIMIT, { spaceId, includeNoSpace: false }),
      listRuns(RUN_LIST_LIMIT, { spaceId: null, noSpaceOnly: true }),
    ]))
  );
}

/**
 * A scope's runs and its imported accounts: the Space's, or every Space's
 * without one. The run limit doesn't apply to imported accounts.
 */
async function fetchScope(
  spaceId: string | null
): Promise<Pick<RunsSnapshot, 'data' | 'accounts'>> {
  const [data, accounts] = await Promise.all([
    fetchRuns(spaceId),
    listAccounts(spaceId),
  ]);
  return { data, accounts };
}

interface Scope {
  snapshot: RunsSnapshot;
  /** Only the newest request may update the snapshot. */
  latest: number;
  listeners: Set<() => void>;
}

// One poll for the whole window. Every reader of runs (the GTM page and the
// run notifier) subscribes to a scope here; each tick fetches every scope
// that has a reader, so there is one timer and one request loop however many
// readers there are, and readers of the same scope share one request.
const scopes = new Map<string | null, Scope>();
/** Requests still open; polls wait for them instead of piling up. */
let inFlight = 0;
let timer: ReturnType<typeof setInterval> | null = null;
let timerInterval = 0;

function update(scope: Scope, snapshot: RunsSnapshot) {
  scope.snapshot = snapshot;
  for (const listener of [...scope.listeners]) listener();
  schedule();
}

/** Poll fast while any listed run is working, slowly otherwise. */
function schedule() {
  if (scopes.size === 0) {
    if (timer) clearInterval(timer);
    timer = null;
    timerInterval = 0;
    return;
  }
  const anyRunning = [...scopes.values()].some((scope) =>
    scope.snapshot.data.some((run) => run.state === 'running')
  );
  const interval = anyRunning ? RUN_POLL_INTERVAL_MS : IDLE_POLL_INTERVAL_MS;
  if (timer && interval === timerInterval) return;
  if (timer) clearInterval(timer);
  timer = setInterval(poll, interval);
  timerInterval = interval;
}

function poll() {
  if (scopes.size === 0 || inFlight > 0 || !pageVisible()) return;
  void refreshAllRuns();
}

function onVisibilityChange() {
  if (pageVisible()) poll();
}

function listen() {
  window.addEventListener('focus', poll);
  document.addEventListener('visibilitychange', onVisibilityChange);
}

function unlisten() {
  window.removeEventListener('focus', poll);
  document.removeEventListener('visibilitychange', onVisibilityChange);
}

async function refreshScope(spaceId: string | null): Promise<void> {
  const scope = scopes.get(spaceId);
  if (!scope) return;
  const request = ++scope.latest;
  const current = () =>
    scopes.get(spaceId) === scope && scope.latest === request;
  inFlight += 1;
  try {
    const fetched = await fetchScope(spaceId);
    if (current()) update(scope, { ...fetched, loading: false, error: null });
  } catch (error) {
    if (current()) {
      update(scope, {
        ...scope.snapshot,
        loading: false,
        error: asApiError(error),
      });
    }
  } finally {
    inFlight -= 1;
  }
}

/** Fetch every scope that has a reader now. */
export async function refreshAllRuns(): Promise<void> {
  await Promise.all([...scopes.keys()].map(refreshScope));
}

/**
 * Read one scope's runs: `listener` is called whenever they change. The
 * first reader starts the poll and the last one stops it. Each new reader
 * fetches its scope at once, as opening the page always has.
 */
export function subscribeRuns(
  spaceId: string | null,
  listener: () => void
): () => void {
  let scope = scopes.get(spaceId);
  if (!scope) {
    if (scopes.size === 0) listen();
    scope = { snapshot: LOADING, latest: 0, listeners: new Set() };
    scopes.set(spaceId, scope);
  }
  scope.listeners.add(listener);
  schedule();
  void refreshScope(spaceId);
  const subscribed = scope;
  return () => {
    subscribed.listeners.delete(listener);
    if (subscribed.listeners.size > 0 || scopes.get(spaceId) !== subscribed) {
      return;
    }
    // Any answer still on its way is for nobody now.
    subscribed.latest += 1;
    scopes.delete(spaceId);
    if (scopes.size === 0) unlisten();
    schedule();
  };
}

/** The runs one scope lists now; loading until its first answer. */
export function runsSnapshot(spaceId: string | null): RunsSnapshot {
  return scopes.get(spaceId)?.snapshot ?? LOADING;
}

/**
 * Put a run the Brain just returned in place in every scope listing it, so
 * every reader shows it at once without waiting for the next poll.
 */
export function replaceRun(record: RunRecord) {
  for (const scope of scopes.values()) {
    if (!scope.snapshot.data.some((run) => run.id === record.id)) continue;
    // Any poll already in flight read the run before this change.
    scope.latest += 1;
    update(scope, {
      ...scope.snapshot,
      data: scope.snapshot.data.map((run) =>
        run.id === record.id ? record : run
      ),
    });
  }
}

/**
 * Take an imported account the Brain just removed out of every scope, so
 * its row goes at once and focus can move on without waiting for a poll.
 */
export function dropAccount(id: string) {
  for (const scope of scopes.values()) {
    if (!scope.snapshot.accounts.some((account) => account.id === id)) continue;
    scope.latest += 1;
    update(scope, {
      ...scope.snapshot,
      accounts: scope.snapshot.accounts.filter((account) => account.id !== id),
    });
  }
}
