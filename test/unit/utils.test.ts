// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

// Example unit test for utility functions
import { cn } from '@/lib/utils';
import { describe, expect, it } from 'vitest';

describe('utils', () => {
  describe('cn function', () => {
    it('should merge class names correctly', () => {
      const result = cn('class1', 'class2');
      expect(result).toBe('class1 class2');
    });

    it('should handle conditional classes', () => {
      const shouldShowConditional = true;
      const shouldHide = false;
      const result = cn(
        'base',
        shouldShowConditional ? 'conditional' : undefined,
        shouldHide ? 'hidden' : undefined
      );
      expect(result).toBe('base conditional');
    });

    it('should handle object-style classes', () => {
      const result = cn('base', {
        active: true,
        disabled: false,
      });
      expect(result).toBe('base active');
    });

    it('should merge conflicting Tailwind classes correctly', () => {
      // twMerge should handle conflicting classes
      const result = cn('p-2', 'p-4');
      expect(result).toBe('p-4');
    });

    it('keeps semantic typography and foreground utilities together', () => {
      const result = cn('!text-ds-ink-inverse', '!text-ds-text-base');
      expect(result).toBe('!text-ds-ink-inverse !text-ds-text-base');
    });

    it('still merges conflicting semantic typography roles', () => {
      const result = cn('text-ds-text-meta', 'text-ds-text-base');
      expect(result).toBe('text-ds-text-base');
    });

    it('should handle empty inputs', () => {
      const result = cn();
      expect(result).toBe('');
    });

    it('should handle null and undefined inputs', () => {
      const result = cn('base', null, undefined, 'valid');
      expect(result).toBe('base valid');
    });

    it('should handle arrays of classes', () => {
      const result = cn(['class1', 'class2'], 'class3');
      expect(result).toBe('class1 class2 class3');
    });
  });
});
