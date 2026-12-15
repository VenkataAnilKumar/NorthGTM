// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import type { TFunction } from 'i18next';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  GtmApiError,
  getHubSpot,
  getHubSpotImport,
  gtmErrorMessage,
  listContacts,
} from './api';
import type {
  HubSpotConnectionView,
  HubSpotImport,
  HubSpotSkippedCompany,
  StoredContact,
} from './types';

/** How often a running import is read again (ADR 0008). */
export const POLL_MS = 2000;

/** The Brain's words for a request that got no answer (`hubspot.py`). */
const NO_ANSWER = /^no answer from HubSpot \((\w*Timeout)\)/;

function asApiError(caught: unknown): GtmApiError {
  return caught instanceof GtmApiError
    ? caught
    : new GtmApiError('request', gtmErrorMessage(caught));
}

/** A Space's HubSpot connection; nothing is fetched without a Space. */
export function useHubSpot(spaceId: string | null) {
  const [view, setView] = useState<HubSpotConnectionView | null>(null);
  const [error, setError] = useState<GtmApiError | null>(null);
  const [loading, setLoading] = useState(Boolean(spaceId));

  const reload = useCallback(async () => {
    if (!spaceId) return null;
    setLoading(true);
    try {
      const next = await getHubSpot(spaceId);
      setView(next);
      setError(null);
      return next;
    } catch (caught) {
      setError(asApiError(caught));
      return null;
    } finally {
      setLoading(false);
    }
  }, [spaceId]);

  useEffect(() => {
    setView(null);
    void reload();
  }, [reload]);

  return { view, setView, error, loading, reload };
}

/** Why saving a key failed, in the HubSpot section's words. */
export function connectErrorMessage(caught: unknown, t: TFunction): string {
  if (caught instanceof GtmApiError) {
    if (caught.code === 'bad_key') return t('layout.gtm-hubspot-error-key');
    if (caught.code === 'missing_scope' && caught.scope)
      return t('layout.gtm-hubspot-error-scope', { scope: caught.scope });
    if (NO_ANSWER.test(caught.message))
      return t('layout.gtm-hubspot-error-timeout');
  }
  return t('layout.gtm-hubspot-error-other', {
    message: gtmErrorMessage(caught),
  });
}

/** How an import ended, when it didn't finish; null for finished or running. */
export function importEnding(
  record: HubSpotImport,
  t: TFunction
): string | null {
  switch (record.state) {
    case 'company_limit':
      return t('layout.gtm-hubspot-ending-company-limit');
    case 'contact_limit':
      return t('layout.gtm-hubspot-ending-contact-limit');
    case 'rate_limited':
      return t('layout.gtm-hubspot-ending-rate-limited');
    case 'cancelled':
      return t('layout.gtm-hubspot-ending-cancelled');
    case 'key_rejected':
      return t('layout.gtm-hubspot-ending-key-rejected');
    case 'interrupted':
      return t('layout.gtm-hubspot-ending-interrupted');
    case 'failed':
      return t('layout.gtm-hubspot-ending-failed', {
        reason: record.reason ?? '',
      });
    default:
      return null;
  }
}

/** One skipped company as the result lists it. */
export function skippedCompany(
  company: HubSpotSkippedCompany,
  t: TFunction
): string {
  const name =
    company.name.trim() ||
    t('layout.gtm-hubspot-unnamed-company', { id: company.hubspot_id });
  if (company.reason === 'empty')
    return t('layout.gtm-hubspot-skipped-empty', { name });
  return t(
    company.reason === 'ip_or_localhost'
      ? 'layout.gtm-hubspot-skipped-ip'
      : 'layout.gtm-hubspot-skipped-not-domain',
    { name, value: company.value ?? '' }
  );
}

/**
 * Follows one import: reads it every 2 seconds while it runs, and calls
 * `onEnded` once when it stops. Keeps following while the dialog is closed.
 */
export function useFollowImport(onEnded: (record: HubSpotImport) => void) {
  const [record, setRecord] = useState<HubSpotImport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ended = useRef(onEnded);
  useEffect(() => {
    ended.current = onEnded;
  }, [onEnded]);
  const id = record?.id ?? null;
  const running = record?.state === 'running';

  useEffect(() => {
    if (!id || !running) return;
    let live = true;
    const timer = window.setTimeout(() => {
      getHubSpotImport(id).then(
        (next) => {
          if (!live) return;
          setError(null);
          setRecord(next);
          if (next.state !== 'running') ended.current(next);
        },
        (caught) => {
          if (!live) return;
          setError(gtmErrorMessage(caught));
          // Try again on the next tick.
          setRecord((prev) => (prev ? { ...prev } : prev));
        }
      );
    }, POLL_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [id, running, record]);

  return { record, setRecord, error };
}

/** The HubSpot contacts stored for one domain, or none without a Space. */
export function useContacts(spaceId: string | null, domain: string | null) {
  const [contacts, setContacts] = useState<StoredContact[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Only the newest read may answer, so a slow read for the account shown
  // before can't replace this one's contacts.
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    if (!spaceId || !domain) {
      setContacts([]);
      return;
    }
    try {
      const found = await listContacts(spaceId, domain);
      if (request !== latest.current) return;
      setContacts(found);
      setError(null);
    } catch (caught) {
      if (request !== latest.current) return;
      setError(gtmErrorMessage(caught));
    }
  }, [spaceId, domain]);

  useEffect(() => {
    setContacts([]);
    void reload();
  }, [reload]);

  return { contacts, setContacts, error, reload };
}
