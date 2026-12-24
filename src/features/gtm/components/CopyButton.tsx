// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const COPIED_MS = 2000;

/** Copy with "Copied" for 2 seconds, as Review's export buttons do. */
export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );
  const copy = async (id: string, text: string) => {
    setFailed(null);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setFailed(id);
      return;
    }
    setCopied(id);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(null), COPIED_MS);
  };
  return { copied, failed, copy };
}

export type CopyState = ReturnType<typeof useCopy>;

export function CopyButton({
  id,
  text,
  copying,
  describedBy,
}: {
  id: string;
  text: string;
  copying: CopyState;
  describedBy: string;
}) {
  const { t } = useTranslation();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-describedby={describedBy}
      onClick={() => void copying.copy(id, text)}
    >
      <DsIcon icon={Copy} aria-hidden />
      {copying.copied === id ? t('layout.gtm-copied') : t('layout.gtm-copy')}
    </Button>
  );
}

export function CopyFailed({
  id,
  copying,
}: {
  id: string;
  copying: CopyState;
}) {
  const { t } = useTranslation();
  return copying.failed === id ? (
    <Alert tone="error">
      <AlertDescription>{t('layout.gtm-copy-failed')}</AlertDescription>
    </Alert>
  ) : null;
}
