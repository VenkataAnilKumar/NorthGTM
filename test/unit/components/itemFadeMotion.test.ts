// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { itemFadeMotion } from '@/components/ui/motion';
import { describe, expect, it } from 'vitest';

describe('itemFadeMotion', () => {
  it('uses a brief opacity-only lifecycle transition', () => {
    expect(itemFadeMotion(false)).toEqual({
      initial: { opacity: 0 },
      animate: { opacity: 1 },
      exit: { opacity: 0 },
      transition: {
        duration: 0.16,
        ease: [0.23, 1, 0.32, 1],
      },
    });
  });

  it('keeps reduced motion opacity-only and shortens its duration', () => {
    expect(itemFadeMotion(true)).toEqual({
      initial: { opacity: 0 },
      animate: { opacity: 1 },
      exit: { opacity: 0 },
      transition: {
        duration: 0.12,
        ease: [0.23, 1, 0.32, 1],
      },
    });
  });
});
