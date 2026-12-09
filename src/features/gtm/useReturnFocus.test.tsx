// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useReturnFocus } from './useReturnFocus';

describe('useReturnFocus', () => {
  it('focuses what had focus when the dialog opened', () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    const { result } = renderHook(() => useReturnFocus());
    result.current.onOpenAutoFocus();
    opener.blur();

    const event = new Event('focus.close', { cancelable: true });
    result.current.onCloseAutoFocus(event);
    expect(document.activeElement).toBe(opener);
    expect(event.defaultPrevented).toBe(true);
    opener.remove();
  });

  it('leaves focus to the dialog when the opener is gone', () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    const { result } = renderHook(() => useReturnFocus());
    result.current.onOpenAutoFocus();
    opener.remove();

    const event = new Event('focus.close', { cancelable: true });
    result.current.onCloseAutoFocus(event);
    expect(event.defaultPrevented).toBe(false);
  });
});
