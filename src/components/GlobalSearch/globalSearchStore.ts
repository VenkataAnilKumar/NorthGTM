// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { ComponentType } from 'react';
import { create } from 'zustand';
import type { GlobalSearchItem, GlobalSearchItemType } from './searchModel';

export interface GlobalSearchSourceProps {
  /** The text typed in the search box. */
  query: string;
  /** Replace this source's rows; called again whenever they change. */
  onItems: (items: GlobalSearchItem[]) => void;
}

/**
 * Rows a feature adds to search without search depending on it, such as GTM
 * accounts, claims and drafts. Its `Loader` is mounted while the dialog is
 * open and while `available()` is true; it renders nothing.
 */
export interface GlobalSearchSource {
  id: string;
  /** The types its rows use; their type buttons show only with the source. */
  types: readonly GlobalSearchItemType[];
  /** False where the source has nothing to offer, such as the web build. */
  available: () => boolean;
  /** Its rows already match `query`; search shows them without filtering. */
  searchesItself?: boolean;
  Loader: ComponentType<GlobalSearchSourceProps>;
}

interface GlobalSearchState {
  open: boolean;
  setOpen: (open: boolean) => void;
  sources: readonly GlobalSearchSource[];
  /** Add a source, replacing one with the same id; returns its removal. */
  registerSource: (source: GlobalSearchSource) => () => void;
}

/** The top bar's button and ⌘K open the same dialog. */
export const useGlobalSearchStore = create<GlobalSearchState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
  sources: [],
  registerSource: (source) => {
    set((state) => ({
      sources: [
        ...state.sources.filter((other) => other.id !== source.id),
        source,
      ],
    }));
    return () =>
      set((state) => ({
        sources: state.sources.filter((other) => other !== source),
      }));
  },
}));

/** Register a search source from the app's composition root. */
export function registerGlobalSearchSource(
  source: GlobalSearchSource
): () => void {
  return useGlobalSearchStore.getState().registerSource(source);
}
