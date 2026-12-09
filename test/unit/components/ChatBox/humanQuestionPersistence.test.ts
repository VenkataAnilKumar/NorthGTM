// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import fsp from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('durable human questions', () => {
  it('does not auto-answer a pending question with skip', async () => {
    const chatBoxSource = await fsp.readFile(
      path.resolve(process.cwd(), 'src/components/ChatBox/index.tsx'),
      'utf8'
    );

    expect(chatBoxSource).not.toContain(
      "handleSendRef.current?.('skip', activeTaskId)"
    );
    expect(chatBoxSource).not.toContain('autoReplyAttemptRef');
  });
});
