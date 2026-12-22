// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { isDesktop } from '@/client/platform';
import { MODEL_CONFIGURATIONS_CHANGED } from '@/lib/configuredModels';
import { SEARCH_CONFIGURATIONS_CHANGED } from '@/lib/searchConfig';
import { useAuthStore } from '@/store/authStore';
import { useCallback, useEffect, useRef } from 'react';
import {
  deleteMcpRuntime,
  getMcpSettings,
  onMcpSettingsChanged,
  putMcpRuntime,
} from '../mcp';
import { resolveModelSettings } from '../modelSettings';
import { resolveSearchSettings } from '../searchSettings';
import { accountScopeDigest } from '../spaceSecrets';
import type { McpRuntime } from '../types';
import { useGtmSpaces, useGtmSpacesLoaded } from './GtmSpaceSwitcher';

/** How often the runtime is sent; the Brain drops one older than 90 s. */
export const MCP_RUNTIME_INTERVAL_MS = 30000;

// Every send and clear goes out in order, so a sign-out's clear never
// lands before the last send, nor the next account's send before it.
let queue: Promise<void> = Promise.resolve();
function enqueue(task: () => Promise<void>): void {
  queue = queue
    .then(task)
    .catch((error: unknown) =>
      console.warn('[GtmMcpRuntime] Runtime not sent:', error)
    );
}

/**
 * Tells the Brain what an MCP call needs and only the app knows (ADR
 * 0014): the signed-in account, its active Spaces with their names, and,
 * while that account's MCP server is on, the model and search selected
 * now. Sent once the account's Spaces have loaded, when the model,
 * search, Spaces or MCP switch change, and every 30 seconds; cleared at
 * sign-out. Desktop app only.
 */
export default function GtmMcpRuntime() {
  const signedIn = useAuthStore((state) => Boolean(state.token));
  const userId = useAuthStore((state) => state.user_id);
  // The Brain unticks Spaces missing from the list, so none is sent until
  // the account's Spaces have loaded.
  const loaded = useGtmSpacesLoaded();
  return isDesktop() && signedIn && loaded ? (
    <Sender key={String(userId)} />
  ) : null;
}

function Sender() {
  // Compared as text: the Space list is rebuilt whenever a Session changes.
  const active = JSON.stringify(
    useGtmSpaces().map((space) => ({ id: space.id, name: space.name }))
  );
  const activeRef = useRef<McpRuntime['spaces']>([]);
  const live = useRef(true);

  const send = useCallback(
    () =>
      enqueue(async () => {
        if (!live.current) return;
        const digest = await accountScopeDigest();
        const { enabled } = await getMcpSettings(digest);
        const [model, search] = enabled
          ? await Promise.all([
              resolveModelSettings().catch(() => null),
              resolveSearchSettings().catch(() => null),
            ])
          : [null, null];
        if (!live.current) return;
        await putMcpRuntime({
          account_scope_digest: digest,
          spaces: activeRef.current,
          model,
          search,
        });
      }),
    []
  );

  useEffect(() => {
    activeRef.current = JSON.parse(active) as McpRuntime['spaces'];
    send();
  }, [active, send]);

  useEffect(() => {
    live.current = true;
    const timer = setInterval(send, MCP_RUNTIME_INTERVAL_MS);
    window.addEventListener(MODEL_CONFIGURATIONS_CHANGED, send);
    window.addEventListener(SEARCH_CONFIGURATIONS_CHANGED, send);
    const stopSettings = onMcpSettingsChanged(send);
    return () => {
      live.current = false;
      clearInterval(timer);
      window.removeEventListener(MODEL_CONFIGURATIONS_CHANGED, send);
      window.removeEventListener(SEARCH_CONFIGURATIONS_CHANGED, send);
      stopSettings();
      enqueue(deleteMcpRuntime);
    };
  }, [send]);

  return null;
}
