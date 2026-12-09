// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

/** Fluid card grid: 1 col narrow, then 2–3 cols as width grows (max 3). */
export const HOME_HUB_GRID_CLASS =
  'grid auto-rows-fr gap-4 grid-cols-[repeat(auto-fill,minmax(clamp(360px,calc((100%-2rem)/3),100%),1fr))]';

type HomeHubGridProps = {
  children: ReactNode;
  className?: string;
};

export default function HomeHubGrid({ children, className }: HomeHubGridProps) {
  return <div className={cn(HOME_HUB_GRID_CLASS, className)}>{children}</div>;
}
