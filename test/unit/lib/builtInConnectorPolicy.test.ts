// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { shouldExposeBuiltInConnector } from '@/lib/builtInConnectorPolicy';
import { describe, expect, it } from 'vitest';

describe('shouldExposeBuiltInConnector', () => {
  it('hides built-in Slack when Connector Gateway owns the runtime', () => {
    expect(shouldExposeBuiltInConnector('Slack', true)).toBe(false);
    expect(shouldExposeBuiltInConnector(' slack ', true)).toBe(false);
  });

  it('keeps built-in Slack available for local-only runtimes', () => {
    expect(shouldExposeBuiltInConnector('Slack', false)).toBe(true);
  });

  it('does not hide unrelated built-in connectors', () => {
    expect(shouldExposeBuiltInConnector('Google Calendar', true)).toBe(true);
    expect(shouldExposeBuiltInConnector('Notion', true)).toBe(true);
  });
});
