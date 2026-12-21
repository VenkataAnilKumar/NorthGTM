// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({
  fetchGet: vi.fn(),
  fetchPost: vi.fn(),
  fetchPut: vi.fn(),
  fetchDelete: vi.fn(),
}));
vi.mock('@/api/http', () => http);

import {
  approveReviewItem,
  cancelRun,
  getSpaceSettings,
  GtmApiError,
  gtmErrorMessage,
  importAccounts,
  listAccountRows,
  listAccounts,
  listReviewItems,
  listRuns,
  moveRunsToSpace,
  rejectReviewItem,
  removeAccount,
  saveSpaceSettings,
  startRun,
  undoImport,
} from './api';
import { sampleRun } from './mocks/fixtures';

beforeEach(() => {
  http.fetchGet.mockReset();
  http.fetchPost.mockReset();
  http.fetchPut.mockReset();
  http.fetchDelete.mockReset();
});

describe('gtm api', () => {
  it('lists runs and passes the limit', async () => {
    http.fetchGet.mockResolvedValue([sampleRun()]);
    const runs = await listRuns(50);
    expect(runs).toHaveLength(1);
    expect(http.fetchGet).toHaveBeenCalledWith('/gtm/playbook-runs', {
      limit: 50,
    });
  });

  it('reads account rows of a Space, No Space or every Space', async () => {
    http.fetchGet.mockResolvedValue({ rows: [], total: 0, next_after: null });
    await listAccountRows('space_a', { q: 'acme' });
    expect(http.fetchGet).toHaveBeenLastCalledWith('/gtm/account-rows', {
      space_id: 'space_a',
      limit: 100,
      q: 'acme',
    });
    await listAccountRows(null, { noSpace: true });
    expect(http.fetchGet).toHaveBeenLastCalledWith('/gtm/account-rows', {
      no_space: true,
      limit: 100,
    });
    await listAccountRows(null);
    expect(http.fetchGet).toHaveBeenLastCalledWith('/gtm/account-rows', {
      limit: 100,
    });
  });

  it('lists a Space and No Space, or every run without a Space', async () => {
    http.fetchGet.mockResolvedValue([]);
    await listRuns(50, { spaceId: 'space_a' });
    expect(http.fetchGet).toHaveBeenLastCalledWith('/gtm/playbook-runs', {
      limit: 50,
      space_id: 'space_a',
      no_space: true,
    });
    await listRuns(50, { spaceId: null });
    expect(http.fetchGet).toHaveBeenLastCalledWith('/gtm/playbook-runs', {
      limit: 50,
    });
    await listRuns(50, { spaceId: null, noSpaceOnly: true });
    expect(http.fetchGet).toHaveBeenLastCalledWith('/gtm/playbook-runs', {
      limit: 50,
      no_space: true,
    });
    await listReviewItems('pending', {
      spaceId: 'space_a',
      includeNoSpace: false,
    });
    expect(http.fetchGet).toHaveBeenLastCalledWith('/gtm/review-items', {
      status: 'pending',
      space_id: 'space_a',
    });
  });

  it('reads, saves and moves into a Space', async () => {
    http.fetchGet.mockResolvedValue({ space_id: 'a b', revision: 0 });
    await getSpaceSettings('a b');
    expect(http.fetchGet).toHaveBeenCalledWith('/gtm/spaces/a%20b/settings');

    const settings = {
      icp: { persona: 'Ops', target_companies: '' },
      offer: '',
      brand_voice: { tone: '', example_email: '' },
      send_policy: {
        max_words: 90,
        banned_phrases: ['synergy'],
        human_owned_from: 'vp' as const,
      },
    };
    http.fetchPut.mockResolvedValue({ ...settings, rechecked: 2 });
    const saved = await saveSpaceSettings('space_a', settings);
    expect(saved.rechecked).toBe(2);
    expect(http.fetchPut).toHaveBeenCalledWith(
      '/gtm/spaces/space_a/settings',
      settings
    );

    http.fetchPost.mockResolvedValue({ space_id: 'space_a', moved: 1 });
    await moveRunsToSpace('space_a', { run_ids: ['r1'] });
    expect(http.fetchPost).toHaveBeenCalledWith(
      '/gtm/spaces/space_a/runs/move',
      { run_ids: ['r1'] }
    );
    await moveRunsToSpace('space_a', { all: true });
    expect(http.fetchPost).toHaveBeenLastCalledWith(
      '/gtm/spaces/space_a/runs/move',
      { all: true }
    );
  });

  it('explains a move refused because the run is in another Space', () => {
    const error = Object.assign(new Error('conflict'), {
      status: 409,
      response: { data: { detail: 'Run belongs to another Space' } },
    });
    expect(gtmErrorMessage(error)).toBe(
      'This research already belongs to another Space.'
    );
  });

  it('filters review items by status', async () => {
    http.fetchGet.mockResolvedValue([]);
    await listReviewItems('pending');
    expect(http.fetchGet).toHaveBeenCalledWith('/gtm/review-items', {
      status: 'pending',
    });
  });

  it('treats an HTTP 200 { code: 100 } reply as a validation error', async () => {
    http.fetchPost.mockResolvedValue({
      code: 100,
      text: 'inputs.company_domain is required',
    });
    const failure = await startRun(sampleRun().request).catch((e) => e);
    expect(failure).toBeInstanceOf(GtmApiError);
    expect(failure.kind).toBe('validation');
    expect(failure.message).toBe('inputs.company_domain is required');
  });

  it('rejects a list endpoint that answers with an error envelope', async () => {
    http.fetchGet.mockResolvedValue({ code: 100, text: 'bad query' });
    await expect(listRuns()).rejects.toMatchObject({ kind: 'validation' });
  });

  it('rejects replies that are not the expected shape', async () => {
    http.fetchGet.mockResolvedValue('<html></html>');
    await expect(listRuns()).rejects.toMatchObject({ kind: 'shape' });
  });

  it('carries the failed checks of a 409 conflict', async () => {
    const failed = [{ name: 'claims_cited', passed: false, detail: 'x' }];
    http.fetchPost.mockRejectedValue(
      Object.assign(new Error('conflict'), {
        status: 409,
        response: {
          data: {
            detail: { message: 'checks failed', failed_checks: failed },
          },
        },
      })
    );
    const failure = await approveReviewItem('item-1', 'Sam').catch((e) => e);
    expect(failure.kind).toBe('conflict');
    expect(failure.message).toBe('checks failed');
    expect(failure.failedChecks).toEqual(failed);
  });

  it('cancels a run with an empty POST', async () => {
    const cancelled = sampleRun({ state: 'cancelled', error: 'Cancelled' });
    http.fetchPost.mockResolvedValue(cancelled);
    await expect(cancelRun('run/1')).resolves.toEqual(cancelled);
    expect(http.fetchPost).toHaveBeenCalledWith(
      '/gtm/playbook-runs/run%2F1/cancel'
    );
  });

  it('explains a cancel of a run that already ended (409)', async () => {
    http.fetchPost.mockRejectedValue(
      Object.assign(new Error('Run is not running'), {
        status: 409,
        response: { status: 409, data: { detail: 'Run is not running' } },
      })
    );
    await expect(cancelRun('run-1')).rejects.toMatchObject({
      kind: 'request',
      status: 409,
      message: 'This research already finished, so there is nothing to cancel.',
    });
  });

  it('keeps the approval conflict message for a 409 with failed checks', async () => {
    http.fetchPost.mockRejectedValue(
      Object.assign(new Error('conflict'), {
        status: 409,
        response: {
          status: 409,
          data: { detail: { message: 'checks failed', failed_checks: [] } },
        },
      })
    );
    await expect(approveReviewItem('item-1', 'Sam')).rejects.toMatchObject({
      kind: 'conflict',
      message: 'checks failed',
    });
  });

  it('explains too many runs at once (429)', async () => {
    http.fetchPost.mockRejectedValue(
      Object.assign(new Error('Too many runs in progress.'), {
        status: 429,
        response: {
          status: 429,
          data: {
            detail:
              'Too many runs in progress. Wait for one to finish or cancel it.',
          },
        },
      })
    );
    await expect(startRun(sampleRun().request)).rejects.toMatchObject({
      status: 429,
      message:
        'Too much research is running at once. Wait for one to finish, or cancel one, then try again.',
    });
  });

  it('wraps transport errors', async () => {
    http.fetchGet.mockRejectedValue(new Error('network down'));
    await expect(listRuns()).rejects.toMatchObject({
      kind: 'request',
      message: 'network down',
    });
  });

  it('posts the reviewer and reason for decisions', async () => {
    http.fetchPost.mockResolvedValue({ id: 'item-1' });
    await approveReviewItem('item-1', 'Sam');
    await rejectReviewItem('item-1', 'Sam', 'Too long');
    expect(http.fetchPost).toHaveBeenNthCalledWith(
      1,
      '/gtm/review-items/item-1/approve',
      { reviewer: 'Sam' }
    );
    expect(http.fetchPost).toHaveBeenNthCalledWith(
      2,
      '/gtm/review-items/item-1/reject',
      { reviewer: 'Sam', reason: 'Too long' }
    );
  });

  it('reads the {code: 100, error: [...]} validation shape', async () => {
    http.fetchPost.mockResolvedValue({
      code: 100,
      error: [
        {
          type: 'missing',
          loc: ['body', 'inputs', 'company_domain'],
          msg: 'Field required',
          input: {},
        },
        {
          type: 'string_too_short',
          loc: ['body', 'contact', 'name'],
          msg: 'String should have at least 1 character',
        },
      ],
    });
    const failure = await startRun(sampleRun().request).catch((e) => e);
    expect(failure.kind).toBe('validation');
    expect(failure.message).toBe(
      'inputs.company_domain: Field required; contact.name: String should have at least 1 character'
    );
  });

  it('reads the detail of an HTTP error with a JSON body', async () => {
    http.fetchPost.mockRejectedValue(
      Object.assign(new Error('{"detail":"unknown playbook \'x\'"}'), {
        status: 404,
        response: { status: 404, data: { detail: "unknown playbook 'x'" } },
      })
    );
    await expect(startRun(sampleRun().request)).rejects.toMatchObject({
      kind: 'request',
      status: 404,
      message: "unknown playbook 'x'",
    });
  });

  it('reads a FastAPI 422 detail list', async () => {
    http.fetchPost.mockRejectedValue(
      Object.assign(new Error('[object Object]'), {
        status: 422,
        response: {
          status: 422,
          data: {
            detail: [{ loc: ['body', 'reviewer'], msg: 'Field required' }],
          },
        },
      })
    );
    await expect(approveReviewItem('i', '')).rejects.toMatchObject({
      message: 'reviewer: Field required',
    });
  });

  it('parses a JSON error body that arrived as the error message', async () => {
    http.fetchGet.mockRejectedValue(
      Object.assign(
        new Error('{"code": 500, "message": "database is locked"}'),
        {
          status: 500,
          response: { status: 500, statusText: 'Internal Server Error' },
        }
      )
    );
    await expect(listRuns()).rejects.toMatchObject({
      message: 'database is locked',
    });
  });

  it('falls back to the HTTP status text, never raw JSON or HTML', async () => {
    http.fetchGet.mockRejectedValue(
      Object.assign(new Error('<html><body>Bad gateway</body></html>'), {
        status: 502,
        response: { status: 502, statusText: 'Bad Gateway' },
      })
    );
    await expect(listRuns()).rejects.toMatchObject({
      message: 'HTTP 502 Bad Gateway',
    });

    http.fetchGet.mockRejectedValue(
      Object.assign(new Error('{"unexpected": {"nested": true}}'), {
        status: 503,
        response: { status: 503, data: { unexpected: { nested: true } } },
      })
    );
    await expect(listRuns()).rejects.toMatchObject({
      message: 'HTTP 503 Service Unavailable',
    });
  });

  it('shortens very long messages', () => {
    const message = gtmErrorMessage(new Error('x'.repeat(1000)));
    expect(message.length).toBeLessThanOrEqual(300);
    expect(message.endsWith('…')).toBe(true);
  });

  it('keeps a plain error message as it is', () => {
    expect(gtmErrorMessage(new Error('Brain is unreachable'))).toBe(
      'Brain is unreachable'
    );
    expect(gtmErrorMessage(undefined)).toBe('The request failed.');
  });
});

describe('imported accounts', () => {
  /** An HTTP error as the client throws it, with a FastAPI detail object. */
  const httpError = (status: number, detail: unknown) =>
    Object.assign(new Error(`HTTP ${status}`), {
      status,
      response: { status, data: { detail } },
    });

  it('imports a CSV into a Space', async () => {
    const result = { import_id: 'i1', added: 2, existing: 1, skipped: [] };
    http.fetchPost.mockResolvedValue(result);
    await expect(
      importAccounts('space a', 'domain\na.example')
    ).resolves.toEqual(result);
    expect(http.fetchPost).toHaveBeenCalledWith(
      '/gtm/spaces/space%20a/accounts/import',
      { csv: 'domain\na.example' }
    );
  });

  it('carries the code of a refused file', async () => {
    http.fetchPost.mockRejectedValue(
      httpError(422, {
        code: 'no_domain_column',
        message: 'No domain or website column',
      })
    );
    const error = await importAccounts('s', 'name\nx').catch((e) => e);
    expect(error).toBeInstanceOf(GtmApiError);
    expect(error.code).toBe('no_domain_column');
    expect(error.status).toBe(422);
    expect(error.message).toBe('No domain or website column');
  });

  it('carries the code of a 409', async () => {
    http.fetchDelete.mockRejectedValue(
      httpError(409, { code: 'has_runs', message: 'The account has runs' })
    );
    const error = await removeAccount('a1').catch((e) => e);
    expect(error.code).toBe('has_runs');
    expect(error.message).toBe('The account has runs');
  });

  it('undoes an import', async () => {
    http.fetchDelete.mockResolvedValue({ removed: 3, kept: 1 });
    await expect(undoImport('i 1')).resolves.toEqual({ removed: 3, kept: 1 });
    expect(http.fetchDelete).toHaveBeenCalledWith('/gtm/imports/i%201');
  });

  it("lists one Space's accounts, or every Space's", async () => {
    http.fetchGet.mockResolvedValue([]);
    await listAccounts('space_a');
    expect(http.fetchGet).toHaveBeenLastCalledWith('/gtm/accounts', {
      space_id: 'space_a',
    });
    await listAccounts(null);
    expect(http.fetchGet).toHaveBeenLastCalledWith('/gtm/accounts', undefined);
  });

  it('removes an account (204)', async () => {
    // The HTTP client answers a 204 with an empty success envelope.
    http.fetchDelete.mockResolvedValue({ code: 0, text: '' });
    await expect(removeAccount('a/1')).resolves.toBeUndefined();
    expect(http.fetchDelete).toHaveBeenCalledWith('/gtm/accounts/a%2F1');
  });
});
