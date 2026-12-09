// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

// The profile step follows Language. Continue requires a role; Skip stores
// Others so later surfaces always have a profile to read.

import { OnboardingSteps } from '@/components/InstallStep/OnboardingSteps';
import { useAuthStore } from '@/store/authStore';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const eventMocks = vi.hoisted(() => ({
  recordOnboardingStepCompleted: vi.fn(),
}));

vi.mock('@/lib/events/appEvents', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/events/appEvents')>()),
  recordOnboardingStepCompleted: eventMocks.recordOnboardingStepCompleted,
}));

async function openProfileStep() {
  const user = userEvent.setup();
  render(<OnboardingSteps onComplete={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: /continue/i }));
  await screen.findByRole('heading', { name: 'Choose your role' });
  return user;
}

describe('OnboardingSteps profile step', () => {
  beforeEach(() => {
    eventMocks.recordOnboardingStepCompleted.mockClear();
    useAuthStore.setState({ workProfile: 'others' });
  });

  it('requires a role before Continue and stores the selection', async () => {
    const user = await openProfileStep();
    const continueButton = screen.getByRole('button', { name: /continue/i });
    expect(continueButton).toBeDisabled();

    const role = screen.getByRole('button', { name: 'Scientist' });
    expect(role.querySelector('svg')).toBeNull();
    await user.click(role);

    // Selected cards match the Language step: hairline border plus a check.
    expect(role).toHaveAttribute('aria-pressed', 'true');
    expect(role.querySelector('svg')).not.toBeNull();
    expect(useAuthStore.getState().workProfile).toBe('scientist');
    expect(continueButton).toBeEnabled();

    await user.click(continueButton);
    expect(eventMocks.recordOnboardingStepCompleted).toHaveBeenLastCalledWith({
      step_id: 2,
      step_name: 'profile',
    });
    expect(
      await screen.findByText('Choose your appearance')
    ).toBeInTheDocument();
  });

  it('allows Others as an explicit choice', async () => {
    const user = await openProfileStep();
    const continueButton = screen.getByRole('button', { name: /continue/i });
    expect(continueButton).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Others' }));

    expect(useAuthStore.getState().workProfile).toBe('others');
    expect(continueButton).toBeEnabled();
  });

  it('falls back to Others when the step is skipped', async () => {
    const user = await openProfileStep();
    await user.click(screen.getByRole('button', { name: 'Marketing' }));
    await user.click(screen.getByRole('button', { name: 'Skip for now' }));

    expect(useAuthStore.getState().workProfile).toBe('others');
    expect(eventMocks.recordOnboardingStepCompleted).toHaveBeenLastCalledWith({
      step_id: 2,
      step_name: 'profile',
      phase: 'skipped',
    });
    expect(
      await screen.findByText('Choose your appearance')
    ).toBeInTheDocument();
  });
});
