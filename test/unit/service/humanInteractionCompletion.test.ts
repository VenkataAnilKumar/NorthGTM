// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { completeHumanInteraction } from '@/service/humanInteractionCompletion';
import { useChatStore as createChatStore } from '@/store/chatStore';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/store/projectStore', () => ({
  useProjectStore: { getState: () => ({ activeProjectId: null }) },
}));

describe('canonical human interaction completion', () => {
  it.each(['approval', 'question'] as const)(
    'advances the exact %s ask once with zero or one queued ask',
    (type) => {
      for (const queued of [false, true]) {
        const store = createChatStore();
        const id = store.getState().create();
        store.getState().setActiveTaskId(id);
        store.getState().setActiveAsk(id, 'worker');
        store.getState().setDurableRunStatus(id, 'waiting_for_user');
        store.getState().addMessages(id, {
          id: 'ask',
          role: 'agent',
          step: 'ask',
          agent_name: 'worker',
          content: '?',
          interaction: {
            interaction_id: 'current',
            interaction_type: type,
            run_id: id,
          },
        });
        if (queued)
          store.getState().setActiveAskList(id, [
            {
              id: 'next',
              role: 'agent',
              step: 'ask',
              agent_name: 'next-worker',
              content: '?',
              interaction: {
                interaction_id: 'next',
                interaction_type: 'question',
                run_id: id,
              },
            },
          ]);
        completeHumanInteraction(store.getState(), id, 'current');
        completeHumanInteraction(store.getState(), id, 'current');
        const task = store.getState().tasks[id];
        expect(task.activeAsk).toBe(queued ? 'next-worker' : '');
        expect(task.askList).toHaveLength(0);
        expect(
          task.messages.filter((message) => message.id === 'next')
        ).toHaveLength(queued ? 1 : 0);
        expect(task.durableRunStatus).toBe('waiting_for_user');
      }
    }
  );

  it('does not advance a different interaction or selected Run', () => {
    const store = createChatStore();
    const id = store.getState().create();
    store.getState().setActiveTaskId(id);
    store.getState().setActiveAsk(id, 'worker');
    store.getState().addMessages(id, {
      id: 'ask',
      role: 'agent',
      step: 'ask',
      agent_name: 'worker',
      content: '?',
      interaction: {
        interaction_id: 'current',
        interaction_type: 'approval',
        run_id: id,
      },
    });
    completeHumanInteraction(store.getState(), id, 'other');
    expect(store.getState().tasks[id].activeAsk).toBe('worker');
    store.getState().setActiveTaskId(store.getState().create());
    completeHumanInteraction(store.getState(), id, 'current');
    expect(store.getState().tasks[id].resolvedInteractionIds).not.toContain(
      'current'
    );
  });
});
