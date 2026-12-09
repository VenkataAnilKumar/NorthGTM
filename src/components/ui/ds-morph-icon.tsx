// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { MorphIcon, type IconInput } from 'morphicons/react';

import { dsIconSpec, type DsIconRecipe } from './ds-icon';

export type DsMorphIconProps = {
  icon: IconInput;
  recipe?: DsIconRecipe;
  className?: string;
};

export function DsMorphIcon({
  icon,
  recipe = 'main',
  className,
}: DsMorphIconProps) {
  const spec = dsIconSpec(recipe);
  return (
    <MorphIcon
      icon={icon}
      size={spec.size}
      strokeWidth={spec.strokeWidth}
      absoluteStrokeWidth
      reducedMotion="user"
      className={className}
    />
  );
}
