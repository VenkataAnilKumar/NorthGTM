// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { DsText } from '@/components/ui/ds-text';
import { DS_FOCUS_RING } from '@/components/ui/semanticProps';
import { useTranslation } from 'react-i18next';

/** Read-only evidence, separate from input receipts and live controls. */
export function HistoryEvidence({
  entries,
}: {
  entries: readonly { id: string; content: string }[];
}) {
  const { t } = useTranslation();
  if (entries.length === 0) return null;

  return (
    <Accordion type="single" collapsible data-history-evidence>
      <AccordionItem
        value="history-evidence"
        className="border-ds-hairline-subtle-default"
      >
        <AccordionTrigger
          className={`${DS_FOCUS_RING} text-ds-ink-muted-default`}
        >
          <DsText as="span" role="base" weight="medium">
            {t('chat.history-evidence', { count: entries.length })}
          </DsText>
        </AccordionTrigger>
        <AccordionContent className="flex min-w-0 flex-col gap-ds-stack-related pb-ds-12">
          <DsText role="base" className="text-ds-ink-muted-default">
            {t('chat.history-evidence-description')}
          </DsText>
          <ol className="m-0 flex list-none flex-col gap-ds-stack-related p-0">
            {entries.map((entry) => (
              <li key={entry.id} data-history-evidence-id={entry.id}>
                <DsText
                  role="base"
                  className="break-words whitespace-pre-wrap text-ds-ink-default-default"
                >
                  {entry.content}
                </DsText>
              </li>
            ))}
          </ol>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
