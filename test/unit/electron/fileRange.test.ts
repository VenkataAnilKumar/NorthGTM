// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { describe, expect, it } from 'vitest';
import {
  inlineContentDisposition,
  resolveFileByteRange,
} from '../../../electron/main/fileRange';

describe('resolveFileByteRange', () => {
  it('returns the full file when Range is absent', () => {
    expect(resolveFileByteRange(null, 10)).toEqual({
      status: 200,
      start: 0,
      end: 9,
    });
  });

  it('supports explicit and suffix ranges', () => {
    expect(resolveFileByteRange('bytes=2-5', 10)).toEqual({
      status: 206,
      start: 2,
      end: 5,
    });
    expect(resolveFileByteRange('bytes=-3', 10)).toEqual({
      status: 206,
      start: 7,
      end: 9,
    });
  });

  it('rejects invalid, multipart and out-of-bounds ranges', () => {
    expect(resolveFileByteRange('bytes=20-30', 10)).toEqual({ status: 416 });
    expect(resolveFileByteRange('bytes=0-1,3-4', 10)).toEqual({
      status: 416,
    });
    expect(resolveFileByteRange('bytes=0-1', 0)).toEqual({ status: 416 });
  });
});

describe('inlineContentDisposition', () => {
  it('percent-encodes characters RFC 5987 does not allow', () => {
    expect(inlineContentDisposition("Bob's (draft)*.pdf")).toBe(
      "inline; filename*=UTF-8''Bob%27s%20%28draft%29%2A.pdf"
    );
    expect(inlineContentDisposition('报告 1.pdf')).toBe(
      "inline; filename*=UTF-8''%E6%8A%A5%E5%91%8A%201.pdf"
    );
  });
});
