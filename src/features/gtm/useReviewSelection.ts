// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useState } from 'react';
import type { ReviewItemView } from './types';

interface Selection {
  /** Changes when the list is another list: a status, a campaign. */
  listKey: string;
  /** The item a person came for, once it has been applied. */
  openId: string | null;
  id: string | null;
  /** The ids as last listed, to find what followed an item that left. */
  order: string[];
}

/** The item to show when `id` isn't listed any more: the one that followed
 * it, else the last. */
function following(id: string | null, order: string[], ids: string[]) {
  const at = id === null ? -1 : order.indexOf(id);
  if (at === -1) return ids[0] ?? null;
  return (
    order.slice(at + 1).find((other) => ids.includes(other)) ??
    ids[ids.length - 1] ??
    null
  );
}

const sameIds = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id, index) => id === b[index]);

/**
 * Which of Review's items is shown. It stays the same item when the list
 * refreshes or is filtered another way. `openId` is the item a person came for from Home or an account.
 */
export function useReviewSelection(
  items: ReviewItemView[],
  listKey: string,
  openId: string | null
) {
  const ids = items.map((view) => view.item.id);
  const [state, setState] = useState<Selection>({
    listKey,
    openId: null,
    id: null,
    order: [],
  });
  // Another list keeps the item too when it has it, else starts at its first.
  const kept =
    state.listKey === listKey ? state : { ...state, listKey, order: [] };
  let id = kept.id;
  let opened = kept.openId;
  if (openId !== opened && (openId === null || ids.includes(openId))) {
    opened = openId;
    if (openId !== null) id = openId;
  }
  if (id === null || !ids.includes(id)) id = following(id, kept.order, ids);
  if (
    kept !== state ||
    id !== kept.id ||
    opened !== kept.openId ||
    !sameIds(ids, kept.order)
  ) {
    setState({ listKey, openId: opened, id, order: ids });
  }
  return {
    selected: items.find((view) => view.item.id === id) ?? null,
    select: (next: string) => setState((prev) => ({ ...prev, id: next })),
  };
}
