// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { FoldedView } from '@/components/ChatBox/TaskBox/PlanTaskBox/FoldedView';
import type { VanillaChatStore } from '@/store/chatStore';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const TASK_CONTENT = 'Research the latest AI news';

function renderFoldedView(canExpand: boolean) {
  render(
    <FoldedView
      chatStore={{} as VanillaChatStore}
      taskId="task-1"
      summaryTask="Research plan"
      taskInfo={[{ id: 'subtask-1', content: TASK_CONTENT }]}
      streamingDecomposeText=""
      isSplitting={false}
      canExpand={canExpand}
      onExpand={vi.fn()}
    />
  );

  const preview = screen.getByText(TASK_CONTENT).closest('[style]');
  expect(preview).not.toBeNull();
  return preview as HTMLElement;
}

describe('FoldedView preview overflow', () => {
  it('clips the fixed-height preview when the expanded overlay is available', () => {
    const preview = renderFoldedView(true);

    expect(preview).toHaveClass('overflow-hidden');
    expect(preview).not.toHaveClass('overflow-y-auto');
    expect(preview).toHaveStyle({ height: '200px' });
    expect(
      screen.getByRole('button', { name: 'Expand subtasks' })
    ).toBeInTheDocument();
  });

  it('keeps the fixed-height preview scrollable when it cannot expand', () => {
    const preview = renderFoldedView(false);

    expect(preview).toHaveClass('scrollbar', 'overflow-y-auto');
    expect(preview).not.toHaveClass('overflow-hidden');
    expect(preview).toHaveStyle({ height: '200px' });
    expect(
      screen.queryByRole('button', { name: 'Expand subtasks' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'chat.expand-plan' })
    ).not.toBeInTheDocument();
  });
});
