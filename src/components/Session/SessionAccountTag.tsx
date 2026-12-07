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
