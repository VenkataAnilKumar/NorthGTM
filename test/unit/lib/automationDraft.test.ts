// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { parseAutomationDraft } from '@/lib/automationDraft';
import { describe, expect, it } from 'vitest';

const valid = {
  version: 1,
  kind: 'automation-draft',
  name: 'Weekly report',
  description: 'Summarize the week',
  taskPrompt: 'Prepare a weekly report',
  schedule: null,
  requiredInputs: [],
  unresolved: ['Choose a day and time'],
};

describe('parseAutomationDraft', () => {
  it('accepts a versioned draft embedded in the final result', () => {
    expect(
      parseAutomationDraft(
        `Review this draft:\n\n\`\`\`automation-draft\n${JSON.stringify(valid)}\n\`\`\``
      )
    ).toEqual(valid);
  });

  it('rejects malformed and oversized model output before opening the editor', () => {
    expect(
      parseAutomationDraft('```automation-draft\n{"version":2}\n```')
    ).toBeNull();
    expect(
      parseAutomationDraft(
        `\`\`\`automation-draft\n${JSON.stringify({ ...valid, taskPrompt: 'x'.repeat(9000) })}\n\`\`\``
      )
    ).toBeNull();
    expect(
      parseAutomationDraft('```automation-draft\n{"version":1')
    ).toBeNull();
  });
});
