// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import type { SkillLibraryEntry } from '../skillLibrary';

const sourceTagClasses = {
  builtin:
    'bg-ds-category-purple-background-default text-ds-category-purple-text-strong',
  global:
    'bg-ds-category-blue-background-default text-ds-category-blue-text-strong',
  space:
    'bg-ds-category-teal-background-default text-ds-category-teal-text-strong',
};

export default function SkillSourceTag({
  kind,
  count,
  className,
}: {
  kind: SkillLibraryEntry['kind'];
  count?: string | number;
  className?: string;
}) {
  const { t } = useTranslation();
  const label = t(`agents.library-filter-${kind}`);
  return (
    <Badge
      variant="secondary"
      className={cn('whitespace-nowrap', sourceTagClasses[kind], className)}
    >
      {count === undefined ? label : `${label} ${count}`}
    </Badge>
  );
}
