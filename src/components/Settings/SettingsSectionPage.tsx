// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

interface SettingsSectionPageProps {
  children: ReactNode;
  className?: string;
}

export default function SettingsSectionPage({
  children,
  className,
}: SettingsSectionPageProps) {
  return (
    <section className={cn('flex w-full flex-col gap-4 py-4', className)}>
      {children}
    </section>
  );
}
