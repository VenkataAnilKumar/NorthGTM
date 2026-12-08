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

import type { ComponentType } from 'react';
import { create } from 'zustand';
import type { GlobalSearchItem, GlobalSearchItemType } from './searchModel';

export interface GlobalSearchSourceProps {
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
