// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Tag } from '@/components/ui/tag';
import { cn } from '@/lib/utils';
import { useSessionAccountRef } from '@/store/sessionLinkStore';
import { useTranslation } from 'react-i18next';

interface SessionAccountTagProps {
  projectId: string | null | undefined;
  /**
   * `compact` shows only the domain, for a Session row; assistive technology
   * still hears the full "Account: …" label. `full` shows the label.
   */
  display?: 'compact' | 'full';
  className?: string;
}

/**
 * The account a Session is about, as a neutral tag: a category, not a
 * status. Renders nothing for a Session without an account link.
 */
export function SessionAccountTag({
  projectId,
  display = 'full',
  className,
}: SessionAccountTagProps) {
  const { t } = useTranslation();
  const domain = useSessionAccountRef(projectId);
  if (!domain) return null;
  const label = t('layout.gtm-session-account-label', { domain });

  return (
    <Tag
      data-session-account-tag
      size="xs"
      variant="primary"
      tone="neutral"
      emphasis="subtle"
      title={label}
      className={cn('min-w-0 shrink', className)}
    >
      {display === 'compact' ? (
        <>
          <span aria-hidden className="min-w-0 truncate">
            {domain}
          </span>
          <span className="sr-only">{label}</span>
        </>
      ) : (
        <span className="min-w-0 truncate">{label}</span>
      )}
    </Tag>
  );
}
