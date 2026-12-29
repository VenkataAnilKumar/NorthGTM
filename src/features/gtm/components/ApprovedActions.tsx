// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { Copy, Download } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  exportFileName,
  exportReviewItem,
  gtmErrorMessage,
  type ExportFormat,
} from '../api';
import type { LaunchKit, ReviewItemView } from '../types';
import {
  DraftSavesLine,
  SaveToDraftsActions,
  canSaveToDrafts,
} from './SaveToDrafts';

const COPIED_MS = 2000;

function emailText(subject: string | null, body: string): string {
  return subject ? `${subject}\n\n${body}` : body;
}

function onePagerText(kit: LaunchKit): string {
  return [kit.one_pager.title, ...kit.one_pager.paragraphs.map((p) => p.text)]
    .filter(Boolean)
    .join('\n\n');
}

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

interface CopyAction {
  id: string;
  label: string;
  text: () => Promise<string>;
}

interface DownloadAction {
  label: string;
  format: ExportFormat;
  name: string;
}

/**
 * Copy and Download for an approved item, and Save to drafts for an email
 * or sequence when `saveAs` names who saves. Nothing is sent: the text goes
 * to the clipboard, a file, or the person's own drafts folder.
 */
export default function ApprovedActions({
  view,
  saveAs,
  onSaved,
  primary = false,
  children,
}: {
  view: ReviewItemView;
  /** The name in Reviewing as; Save to drafts shows only with it given. */
  saveAs?: string;
  onSaved?: () => void;
  /** The first copy is what the page is for. */
  primary?: boolean;
  /** Buttons after these. */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );
  const { item, draft, sequence, battlecard, launch_kit: kit, digest } = view;
  const decidedAt = item.decided_at ?? view.created_at;

  const copies: CopyAction[] = [];
  let download: DownloadAction | null = null;
  if (sequence) {
    copies.push({
      id: 'copy',
      label: t('layout.gtm-copy'),
      text: async () =>
        sequence.emails
          .map(
            (email) =>
              `${t('layout.gtm-sequence-day', { day: email.day })}\n\n${emailText(email.subject, email.body)}`
          )
          .join('\n\n\n'),
    });
  } else if (battlecard) {
    // The same Markdown as the file, so a copy and a download match.
    copies.push({
      id: 'copy',
      label: t('layout.gtm-copy'),
      text: async () => (await exportReviewItem(item.id, 'md')).text(),
    });
    download = {
      label: t('layout.gtm-download'),
      format: 'md',
      name: exportFileName(
        'battlecard',
        battlecard.account_id,
        decidedAt,
        'md'
      ),
    };
  } else if (digest) {
    copies.push({
      id: 'copy',
      label: t('layout.gtm-copy'),
      text: async () => (await exportReviewItem(item.id, 'md')).text(),
    });
    // The Brain names the file by the export's day (A-12).
    download = {
      label: t('layout.gtm-download'),
      format: 'md',
      name: `pipeline-digest-${digest.export.loaded_at.slice(0, 10)}.md`,
    };
  } else if (kit) {
    copies.push(
      {
        id: 'email',
        label: t('layout.gtm-copy-email'),
        text: async () => emailText(kit.email.subject, kit.email.body),
      },
      {
        id: 'one_pager',
        label: t('layout.gtm-copy-one-pager'),
        text: async () => onePagerText(kit),
      },
      {
        id: 'slides',
        label: t('layout.gtm-copy-slides'),
        text: async () =>
          kit.slides
            .map((slide, index) =>
              [
                t('layout.gtm-slide-title', {
                  number: index + 1,
                  title: slide.title,
                }),
                ...slide.bullets.map((bullet) => `- ${bullet.text}`),
              ].join('\n')
            )
            .join('\n\n'),
      }
    );
    download = {
      label: t('layout.gtm-download-slides'),
      format: 'pptx',
      name: exportFileName('launch-kit', kit.account_id, decidedAt, 'pptx'),
    };
  } else if (draft) {
    copies.push({
      id: 'copy',
      label: t(
        draft.channel === 'email' ? 'layout.gtm-copy-email' : 'layout.gtm-copy'
      ),
      text: async () => emailText(draft.subject, draft.body),
    });
  }

  const copy = async (action: CopyAction) => {
    setError(null);
    let text: string;
    try {
      text = await action.text();
    } catch (caught) {
      // A battlecard's or digest's text comes from the export request; say
      // why it failed.
      setError(
        t('layout.gtm-copy-load-failed', { message: gtmErrorMessage(caught) })
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setError(t('layout.gtm-copy-failed'));
      return;
    }
    setCopied(action.id);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(null), COPIED_MS);
  };

  const save = async (action: DownloadAction) => {
    setError(null);
    try {
      saveFile(await exportReviewItem(item.id, action.format), action.name);
    } catch (caught) {
      setError(
        t('layout.gtm-download-failed', { message: gtmErrorMessage(caught) })
      );
    }
  };

  return (
    <div className="flex flex-col gap-ds-8">
      <DraftSavesLine view={view} />
      <div className="flex flex-wrap items-center gap-ds-8">
        {copies.map((action, index) => (
          <Button
            key={action.id}
            type="button"
            variant={primary && index === 0 ? 'primary' : 'outline'}
            size="sm"
            onClick={() => void copy(action)}
          >
            <DsIcon icon={Copy} aria-hidden />
            {copied === action.id ? t('layout.gtm-copied') : action.label}
          </Button>
        ))}
        {download ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void save(download)}
          >
            <DsIcon icon={Download} aria-hidden />
            {download.label}
          </Button>
        ) : null}
        {saveAs !== undefined && canSaveToDrafts(view) ? (
          <SaveToDraftsActions
            view={view}
            reviewer={saveAs}
            onSaved={() => onSaved?.()}
          />
        ) : null}
        {children}
      </div>
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? t('layout.gtm-copied') : ''}
      </span>
      {error ? (
        <Alert tone="error">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
