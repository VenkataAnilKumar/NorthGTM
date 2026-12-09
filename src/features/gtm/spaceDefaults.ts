// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SpaceSettingsForm } from './spaceSettings';

/** Same limits as the Brain's Space settings. */
export const MAX_PERSONA_LENGTH = 200;
export const MAX_OFFER_LENGTH = 500;

export interface GtmSpaceDefaults {
  persona: string;
  offer: string;
}

interface GtmSpaceDefaultsState extends GtmSpaceDefaults {
  setDefaults: (defaults: GtmSpaceDefaults) => void;
}

/**
 * GTM defaults for new Spaces, kept on this device. They are not Space
 * settings: they only prefill a Space that has never been saved.
 */
export const useGtmSpaceDefaultsStore = create<GtmSpaceDefaultsState>()(
  persist(
    (set) => ({
      persona: '',
      offer: '',
      setDefaults: ({ persona, offer }) =>
        set({
          persona: persona.trim().slice(0, MAX_PERSONA_LENGTH),
          offer: offer.trim().slice(0, MAX_OFFER_LENGTH),
        }),
    }),
    { name: 'northgtm.gtm.space-defaults' }
  )
);

/**
 * The form with the defaults filled into its empty persona and offer. Only a
 * Space at revision 0 (never saved) takes them; the result is the same form
 * object when nothing changes.
 */
export function prefillSpaceDefaults(
  form: SpaceSettingsForm,
  revision: number,
  defaults: GtmSpaceDefaults
): SpaceSettingsForm {
  if (revision !== 0) return form;
  const persona =
    form.persona.trim() === '' && defaults.persona.trim()
      ? defaults.persona.trim()
      : form.persona;
  const offer =
    form.offer.trim() === '' && defaults.offer.trim()
      ? defaults.offer.trim()
      : form.offer;
  if (persona === form.persona && offer === form.offer) return form;
  return { ...form, persona, offer };
}
