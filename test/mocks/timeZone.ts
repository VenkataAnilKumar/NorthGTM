// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { afterAll, beforeAll } from 'vitest';

/**
 * Runs the enclosing describe block in `timeZone`, whatever the machine's
 * zone is. Node applies a changed TZ to every Date created afterwards, so
 * create dates inside tests or hooks, not while the block is collected.
 */
export function useTimeZone(timeZone: string) {
  let original: string | undefined;
  beforeAll(() => {
    original = process.env.TZ;
    process.env.TZ = timeZone;
  });
  afterAll(() => {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  });
}
