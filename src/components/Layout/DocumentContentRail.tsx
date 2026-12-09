// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { cn } from '@/lib/utils';
import type { ComponentPropsWithoutRef } from 'react';

/** Shared readable measure for document metadata and rendered prose. */
export const DOCUMENT_CONTENT_RAIL_CLASS =
  'mx-auto w-full max-w-[76ch] min-w-0';

export default function DocumentContentRail({
  className,
  ...props
}: ComponentPropsWithoutRef<'div'>) {
  return (
    <div className={cn(DOCUMENT_CONTENT_RAIL_CLASS, className)} {...props} />
  );
}
