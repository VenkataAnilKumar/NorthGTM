// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { fetchDelete, fetchGet, fetchPost, fetchPut } from '@/api/http';
import { useCallback, useEffect, useRef, useState } from 'react';
import { asObject, call, gtmErrorMessage } from './api';
import { usePoll } from './campaigns';
import type {
  McpCall,
  McpCallPage,
  McpRuntime,
  McpSettings,
  McpTokenCreated,
} from './types';

/** Ports and daily limits the Brain accepts (X-1, X-7). */
export const MIN_PORT = 1024;
export const MAX_PORT = 65535;
export const MIN_DAILY_LIMIT = 1;
export const MAX_DAILY_LIMIT = 500;

/** The address an agent connects to (ADR 0014). */
export function mcpAddress(port: number): string {
  return `http://127.0.0.1:${port}/mcp`;
}

/** The account's MCP settings, ticked Spaces, token's last 4 and status. */
export async function getMcpSettings(digest: string): Promise<McpSettings> {
  return call(
    () => fetchGet('/gtm/mcp', { account_scope_digest: digest }),
    asObject<McpSettings>()
  );
}

/** 422 for a port outside 1024 to 65535 or a limit outside 1 to 500. */
export async function saveMcpSettings(
  digest: string,
  settings: Pick<McpSettings, 'enabled' | 'port' | 'daily_limit'>
): Promise<McpSettings> {
  return call(
    () => fetchPut('/gtm/mcp', { account_scope_digest: digest, ...settings }),
    asObject<McpSettings>()
  );
}

/** Creates or replaces the token; the reply is the only one that holds it. */
export async function createMcpToken(digest: string): Promise<McpTokenCreated> {
  return call(
    () => fetchPost('/gtm/mcp/token', { account_scope_digest: digest }),
    asObject<McpTokenCreated>()
  );
}

export async function saveMcpSpaces(
  digest: string,
  spaceIds: string[]
): Promise<McpSettings> {
  return call(
    () =>
      fetchPut('/gtm/mcp/spaces', {
        account_scope_digest: digest,
        space_ids: spaceIds,
      }),
    asObject<McpSettings>()
  );
}

export async function putMcpRuntime(runtime: McpRuntime): Promise<void> {
  await call(() => fetchPut('/gtm/mcp/runtime', runtime), asObject<unknown>());
}

export async function deleteMcpRuntime(): Promise<void> {
  await call(() => fetchDelete('/gtm/mcp/runtime'), asObject<unknown>());
}

/** The call log, newest first; `limit` 1 to 100. */
export async function listMcpCalls(
  digest: string,
  after: string | null,
  limit = 100
): Promise<McpCallPage> {
  return call(
    () =>
      fetchGet('/gtm/mcp/calls', {
        account_scope_digest: digest,
        limit,
        ...(after ? { after } : {}),
      }),
    asObject<McpCallPage>()
  );
}

const MCP_SETTINGS_CHANGED = 'northgtm:gtm-mcp-settings-changed';

/** The settings page changed the switch: the runtime is sent again now. */
export function notifyMcpSettingsChanged() {
  window.dispatchEvent(new Event(MCP_SETTINGS_CHANGED));
}

export function onMcpSettingsChanged(listener: () => void): () => void {
  window.addEventListener(MCP_SETTINGS_CHANGED, listener);
  return () => window.removeEventListener(MCP_SETTINGS_CHANGED, listener);
}

/** Lines the call log shows at first, and adds with each Show more. */
export const CALLS_PAGE = 100;
/** How often the call log is read again while its page is open. */
export const CALLS_POLL_MS = 15000;

/**
 * The call log (X-11), newest first, 100 lines at a time. Each read goes
 * from the newest line to one page past those shown, so Show more can say
 * how many lines it adds and a refresh keeps as many lines as are shown;
 * the log holds at most 500. Read again every 15 seconds.
 */
export function useMcpCalls(digest: string | null) {
  const [calls, setCalls] = useState<McpCall[]>([]);
  const [moreCount, setMoreCount] = useState(0);
  const [loading, setLoading] = useState(digest !== null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);
  const shown = useRef(CALLS_PAGE);
  const wanted = useRef(CALLS_PAGE);

  const read = useCallback(
    async (want: number) => {
      if (digest === null) return;
      const request = ++latest.current;
      wanted.current = want;
      setLoading(true);
      setError(null);
      try {
        const rows: McpCall[] = [];
        let after: string | null = null;
        do {
          const page = await listMcpCalls(
            digest,
            after,
            Math.min(CALLS_PAGE, want + CALLS_PAGE - rows.length)
          );
          rows.push(...page.calls);
          after = page.next_after;
        } while (after !== null && rows.length < want + CALLS_PAGE);
        if (request !== latest.current) return;
        shown.current = want;
        setCalls(rows.slice(0, want));
        setMoreCount(Math.max(0, rows.length - want));
      } catch (caught) {
        if (request !== latest.current) return;
        setError(gtmErrorMessage(caught));
      } finally {
        if (request === latest.current) setLoading(false);
      }
    },
    [digest]
  );

  const refresh = useCallback(() => read(shown.current), [read]);

  useEffect(() => {
    shown.current = CALLS_PAGE;
    void read(CALLS_PAGE);
    return () => {
      latest.current += 1;
    };
  }, [read]);

  usePoll(refresh, digest !== null, CALLS_POLL_MS);

  return {
    calls,
    moreCount,
    loading,
    error,
    showMore: () => read(shown.current + moreCount),
    /** Repeats the read that failed. */
    retry: () => read(wanted.current),
  };
}

export type McpCallsState = ReturnType<typeof useMcpCalls>;
