// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { DS_FOCUS_RING } from '@/components/ui/semanticProps';
import { Tag } from '@/components/ui/tag';
import { cn } from '@/lib/utils';
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { useTranslation } from 'react-i18next';

type SkillAccessTagProps = Omit<
  ComponentPropsWithoutRef<typeof Tag>,
  'size' | 'variant' | 'tone' | 'emphasis' | 'text' | 'icon'
> & {
  allAgents: boolean;
  agentCount: number;
};

const SkillAccessTag = forwardRef<HTMLDivElement, SkillAccessTagProps>(
  function SkillAccessTag(
    { allAgents, agentCount, asChild, children, className, ...props },
    ref
  ) {
    const { t } = useTranslation();
    return (
      <Tag
        {...props}
        ref={ref}
        asChild
        size={asChild ? 'sm' : 'xs'}
        variant="primary"
        tone="neutral"
        emphasis="subtle"
        className={cn(
          'font-text whitespace-nowrap',
          asChild && [
            DS_FOCUS_RING,
            'cursor-pointer hover:bg-ds-neutral-subtle-hover disabled:cursor-not-allowed disabled:opacity-50',
          ],
          className
        )}
      >
        {asChild ? (
          children
        ) : (
          <span>
            {allAgents
              ? t('agents.all-agents')
              : agentCount
                ? t('agents.library-agent-count', { count: agentCount })
                : t('agents.library-no-agents')}
          </span>
        )}
      </Tag>
    );
  }
);

export default SkillAccessTag;
