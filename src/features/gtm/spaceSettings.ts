// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  GtmApiError,
  getSpaceSettings,
  gtmErrorMessage,
  saveSpaceSettings,
} from './api';
import {
  MAX_UNSUBSCRIBE_CHARS,
  MAX_WORD_LIMIT,
  MIN_UNSUBSCRIBE_CHARS,
  MIN_WORD_LIMIT,
  type Seniority,
  type SpaceSettings,
  type SpaceSettingsRecord,
  type SpaceSettingsSaved,
} from './types';

/** The Space GTM settings as the form edits them: every field as text. */
export interface SpaceSettingsForm {
  persona: string;
  targetCompanies: string;
  offer: string;
  tone: string;
  exampleEmail: string;
  wordLimit: string;
  /** One phrase per line. */
  bannedPhrases: string;
  humanOwnedFrom: Seniority;
  unsubscribeLine: string;
}

export function toForm(settings: SpaceSettings): SpaceSettingsForm {
  return {
    persona: settings.icp.persona,
    targetCompanies: settings.icp.target_companies,
    offer: settings.offer,
    tone: settings.brand_voice.tone,
    exampleEmail: settings.brand_voice.example_email,
    wordLimit: String(settings.send_policy.max_words),
    bannedPhrases: settings.send_policy.banned_phrases.join('\n'),
    humanOwnedFrom: settings.send_policy.human_owned_from,
    unsubscribeLine: settings.unsubscribe_line ?? '',
  };
}

/** A whole number of words from 10 to 500, as the Brain accepts. */
export function isValidWordLimit(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return false;
  const words = Number(trimmed);
  return words >= MIN_WORD_LIMIT && words <= MAX_WORD_LIMIT;
}

/** The unsubscribe line as saved: one line, spaces collapsed. */
export function normalizeUnsubscribeLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Empty, or 10 to 200 characters, as the Brain accepts. */
export function isValidUnsubscribeLine(text: string): boolean {
  const line = normalizeUnsubscribeLine(text);
  return (
    line === '' ||
    (line.length >= MIN_UNSUBSCRIBE_CHARS &&
      line.length <= MAX_UNSUBSCRIBE_CHARS)
  );
}

/** Banned phrases from the one-per-line field: trimmed, no blanks or repeats. */
export function parseBannedPhrases(text: string): string[] {
  const seen = new Set<string>();
  const phrases: string[] = [];
  for (const line of text.split('\n')) {
    const phrase = line.replace(/\s+/g, ' ').trim();
    if (!phrase || seen.has(phrase.toLowerCase())) continue;
    seen.add(phrase.toLowerCase());
    phrases.push(phrase);
  }
  return phrases;
}

/** The settings to save. Call only with a valid word limit. */
export function fromForm(form: SpaceSettingsForm): SpaceSettings {
  return {
    icp: {
      persona: form.persona.trim(),
      target_companies: form.targetCompanies.trim(),
    },
    offer: form.offer.trim(),
    brand_voice: {
      tone: form.tone.trim(),
      example_email: form.exampleEmail.trim(),
    },
    send_policy: {
      max_words: Number(form.wordLimit.trim()),
      banned_phrases: parseBannedPhrases(form.bannedPhrases),
      human_owned_from: form.humanOwnedFrom,
    },
    unsubscribe_line: normalizeUnsubscribeLine(form.unsubscribeLine),
  };
}

/** Whether two forms would save the same settings. */
export function sameSettings(a: SpaceSettingsForm, b: SpaceSettingsForm) {
  if (!isValidWordLimit(a.wordLimit) || !isValidWordLimit(b.wordLimit)) {
    return JSON.stringify(a) === JSON.stringify(b);
  }
  return JSON.stringify(fromForm(a)) === JSON.stringify(fromForm(b));
}

interface SettingsState {
  data: SpaceSettingsRecord | null;
  loading: boolean;
  error: GtmApiError | null;
}

function asApiError(error: unknown): GtmApiError {
  return error instanceof GtmApiError
    ? error
    : new GtmApiError('request', gtmErrorMessage(error));
}

/**
 * A Space's GTM settings from the Brain, loaded once per Space. Nothing is
 * fetched without a Space. A response for a Space that is no longer shown
 * is ignored.
 */
export function useSpaceGtmSettings(spaceId: string | null) {
  const [state, setState] = useState<SettingsState>({
    data: null,
    loading: Boolean(spaceId),
    error: null,
  });
  const latest = useRef(0);
  const alive = useRef(true);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    if (!spaceId) {
      setState({ data: null, loading: false, error: null });
      return;
    }
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await getSpaceSettings(spaceId);
      if (alive.current && request === latest.current) {
        setState({ data, loading: false, error: null });
      }
    } catch (error) {
      if (alive.current && request === latest.current) {
        setState({ data: null, loading: false, error: asApiError(error) });
      }
    }
  }, [spaceId]);

  useEffect(() => {
    alive.current = true;
    setState({ data: null, loading: Boolean(spaceId), error: null });
    void reload();
    return () => {
      alive.current = false;
    };
  }, [reload, spaceId]);

  const save = useCallback(
    async (settings: SpaceSettings): Promise<SpaceSettingsSaved> => {
      if (!spaceId) throw new GtmApiError('request', 'No Space selected.');
      const saved = await saveSpaceSettings(spaceId, settings);
      latest.current += 1; // a load still in flight is older than this
      if (alive.current) setState({ data: saved, loading: false, error: null });
      return saved;
    },
    [spaceId]
  );

  return { ...state, reload, save };
}
