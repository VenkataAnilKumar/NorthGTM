// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { AgentStep } from '@/types/constants';

/** Match both typed replies and the adjacent legacy cache representation. */
export function isUserMessageReplyToAsk(
  messages: readonly Message[],
  userMessageId: string
): boolean {
  const userMessageIndex = messages.findIndex(
    (message) => message.id === userMessageId
  );
  if (userMessageIndex <= 0) return false;

  const userMessage = messages[userMessageIndex];
  if (userMessage?.role !== 'user') return false;
  if (userMessage.interactionResponseTo) {
    return messages.some(
      (message) =>
        message.role === 'agent' &&
        message.step === AgentStep.ASK &&
        message.interaction?.interaction_id ===
          userMessage.interactionResponseTo
    );
  }
  const previousMessage = messages[userMessageIndex - 1];
  return (
    previousMessage?.role === 'agent' && previousMessage.step === AgentStep.ASK
  );
}

/** Interaction IDs answered by explicit correlation or direct adjacency. */
export function getAnsweredAskInteractionIds(
  messages: readonly Message[]
): Set<string> {
  const answered = new Set<string>();
  messages.forEach((message, index) => {
    if (message.interactionResponseTo) {
      answered.add(message.interactionResponseTo);
      return;
    }
    if (message.role !== 'user' || index === 0) return;
    const previousMessage = messages[index - 1];
    const interactionId = previousMessage?.interaction?.interaction_id;
    if (
      previousMessage?.role === 'agent' &&
      previousMessage.step === AgentStep.ASK &&
      interactionId
    ) {
      answered.add(interactionId);
    }
  });
  return answered;
}
