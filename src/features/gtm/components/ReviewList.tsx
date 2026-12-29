// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Button } from '@/components/ui/button';
import { DsText } from '@/components/ui/ds-text';
import { cn } from '@/lib/utils';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { ReviewItemView } from '../types';
import { outputKindOf, reviewTitle } from './ContentViews';
import { ReadinessTag, useFormatTime } from './Evidence';

/**
 * Review's items: one stop for Tab, moved through with Up, Down, Home and
 * End, which show each item as they reach it.
 */
export default function ReviewList({
  items,
  selectedId,
  tabStopId,
  onSelect,
  moreCount,
  onShowMore,
}: {
  items: ReviewItemView[];
  /** The item shown beside the list; null after one was approved. */
  selectedId: string | null;
  /** Where Tab enters the list. */
  tabStopId: string | null;
  onSelect: (id: string) => void;
  /** Items not loaded yet; 0 when all are. */
  moreCount: number;
  onShowMore?: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const options = useRef(new Map<string, HTMLLIElement>());

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const target =
      event.key === 'ArrowDown'
        ? index + 1
        : event.key === 'ArrowUp'
          ? index - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? items.length - 1
              : event.key === 'Enter' || event.key === ' '
                ? index
                : null;
    if (target === null) return;
    event.preventDefault();
    const view = items[target];
    if (!view) return;
    options.current.get(view.item.id)?.focus();
    onSelect(view.item.id);
  };

  // Show more moves focus to the first item it added, as its button may go.
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  useEffect(() => {
    if (focusIndex === null) return;
    const view = items[focusIndex];
    if (view) options.current.get(view.item.id)?.focus();
    setFocusIndex(null);
  }, [focusIndex, items]);
  const showMore = async () => {
    const before = items.length;
    await onShowMore?.();
    setFocusIndex(before);
  };

  return (
    <div className="scrollbar-always-visible flex max-h-[176px] shrink-0 flex-col gap-ds-8 overflow-y-auto @min-[960px]:max-h-none @min-[960px]:w-[232px]">
      <ul
        role="listbox"
        aria-label={t('layout.gtm-review')}
        className="m-0 flex list-none flex-col gap-ds-4 p-0"
      >
        {items.map((view, index) => {
          const { id, status, checks } = view.item;
          return (
            <li
              key={id}
              ref={(node) => {
                if (node) options.current.set(id, node);
                else options.current.delete(id);
              }}
              role="option"
              aria-selected={id === selectedId}
              tabIndex={id === tabStopId ? 0 : -1}
              onClick={() => onSelect(id)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cn(
                'flex cursor-pointer flex-col items-start gap-ds-4 rounded-ds-panel border border-x border-y border-solid p-ds-8 outline-offset-[-2px]',
                id === selectedId
                  ? 'border-ds-ink-default-default'
                  : 'border-transparent hover:bg-ds-neutral-default-hover'
              )}
            >
              <DsText
                as="span"
                serif
                role="title"
                className="max-w-full truncate"
                title={reviewTitle(view)}
              >
                {reviewTitle(view)}
              </DsText>
              <DsText
                as="span"
                role="meta"
                className="text-ds-ink-muted-default"
              >
                {t(`layout.gtm-kind-${outputKindOf(view)}`)} ·{' '}
                {formatTime(view.created_at)}
              </DsText>
              {status === 'pending' ? (
                <span className="flex max-w-full">
                  <ReadinessTag checks={checks} />
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
      {moreCount > 0 && onShowMore ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={() => void showMore()}
        >
          {t('layout.gtm-review-show-more', {
            count: Math.min(100, moreCount),
          })}
        </Button>
      ) : null}
    </div>
  );
}
