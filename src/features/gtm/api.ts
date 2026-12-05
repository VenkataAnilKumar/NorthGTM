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

import { fetchGet, fetchPost } from '@/api/http';
import type {
  CheckResult,
  ModelSettings,
  ReviewItem,
  ReviewItemView,
  ReviewStatus,
  RunRecord,
  StartRunRequest,
} from './types';

export type GtmErrorKind = 'validation' | 'conflict' | 'request' | 'shape';

/** A failed GTM call, with the checks that blocked an approval when known. */
export class GtmApiError extends Error {
  readonly kind: GtmErrorKind;
  readonly status: number | null;
  readonly failedChecks: CheckResult[];

  constructor(
    kind: GtmErrorKind,
    message: string,
    options: { status?: number | null; failedChecks?: CheckResult[] } = {}
  ) {
    super(message);
    this.name = 'GtmApiError';
    this.kind = kind;
    this.status = options.status ?? null;
    this.failedChecks = options.failedChecks ?? [];
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function messageOf(value: Record<string, unknown>): string {
  for (const key of ['text', 'message', 'detail']) {
    const candidate = value[key];
    if (typeof candidate === 'string' && candidate) return candidate;
  }
  return 'The request was rejected.';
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
      messageOf(data)
    );
  }
}

function toApiError(error: unknown): GtmApiError {
  if (error instanceof GtmApiError) return error;
  const status =
    isRecord(error) && typeof error.status === 'number' ? error.status : null;
  const response = isRecord(error) ? error.response : null;
  const data = isRecord(response) ? response.data : null;
  const detail = isRecord(data) ? data.detail : null;
  if (status === 409 && isRecord(detail)) {
    return new GtmApiError('conflict', messageOf(detail), {
      status,
      failedChecks: Array.isArray(detail.failed_checks)
        ? (detail.failed_checks as CheckResult[])
        : [],
    });
  }
  const message =
    error instanceof Error && error.message
      ? error.message
      : 'The request failed.';
  return new GtmApiError('request', message, { status });
}

async function call<T>(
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
const asObject =
  <T>() =>
  (data: unknown): data is T =>
    isRecord(data);

export async function listRuns(limit = 200): Promise<RunRecord[]> {
  return call(
    () => fetchGet('/gtm/playbook-runs', { limit }),
    asList<RunRecord>()
  );
}

export async function startRun(body: StartRunRequest): Promise<RunRecord> {
  return call(
    () => fetchPost('/gtm/playbook-runs', body),
    asObject<RunRecord>()
  );
}

export async function listReviewItems(
  status?: ReviewStatus
): Promise<ReviewItemView[]> {
  return call(
    () => fetchGet('/gtm/review-items', status ? { status } : undefined),
    asList<ReviewItemView>()
  );
}

export async function approveReviewItem(
  id: string,
  reviewer: string
): Promise<ReviewItem> {
  return call(
    () =>
      fetchPost(`/gtm/review-items/${encodeURIComponent(id)}/approve`, {
        reviewer,
      }),
    asObject<ReviewItem>()
  );
}

export async function rejectReviewItem(
  id: string,
  reviewer: string,
  reason: string
): Promise<ReviewItem> {
  return call(
    () =>
      fetchPost(`/gtm/review-items/${encodeURIComponent(id)}/reject`, {
        reviewer,
        reason,
      }),
    asObject<ReviewItem>()
  );
}

export type { ModelSettings };
