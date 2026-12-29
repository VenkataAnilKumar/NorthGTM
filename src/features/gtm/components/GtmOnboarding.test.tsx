// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const models = vi.hoisted(() => ({
  current: {
    records: [] as unknown[],
    loading: false,
    error: false,
    refresh: vi.fn(async () => undefined),
  },
}));
vi.mock('@/hooks/useConfiguredModels', () => ({
  useConfiguredModels: () => models.current,
}));

vi.mock('@/components/Settings/Models/ModelConfigurationDialog', () => ({
  ModelConfigurationDialog: ({
    provider,
    onClose,
  }: {
    provider: { name: string };
    onClose: () => void;
  }) => (
    <div role="dialog" aria-label={`Configure ${provider.name}`}>
      <button type="button" onClick={onClose}>
        Close model
      </button>
    </div>
  ),
}));

const settingsStore = vi.hoisted(() => ({ openSettings: vi.fn() }));
vi.mock('@/store/settingsStore', () => settingsStore);

const spaceStore = vi.hoisted(() => {
  const state = {
    spaces: {} as Record<string, unknown>,
    createSpaceOnServer: vi.fn(),
    getSpaceById: (id: string) => state.spaces[id] ?? null,
  };
  const useSpaceStore = Object.assign(
    (select: (s: typeof state) => unknown) => select(state),
    { getState: () => state }
  );
  return { state, useSpaceStore };
});
vi.mock('@/store/spaceStore', () => ({
  useSpaceStore: spaceStore.useSpaceStore,
}));
vi.mock('@/store/authStore', () => {
  const auth = { email: 'dana@example.com', user_id: 1 };
  return {
    useAuthStore: (select: (state: typeof auth) => unknown) => select(auth),
    getAuthStore: () => auth,
  };
});
vi.mock('@/service/orchestration/scratchSpaceWorkspace', () => ({
  ensureScratchSpaceWorkspaceBinding: vi.fn(async () => null),
}));
vi.mock('@/lib/workspaceConfigurationNavigationGuard', () => ({
  registerWorkspaceConfigurationNavigationGuard: vi.fn(() => () => undefined),
}));

const api = vi.hoisted(() => ({
  getSpaceSettings: vi.fn(),
  saveSpaceSettings: vi.fn(),
}));
const listLocalOllamaModels = vi.hoisted(() => vi.fn());
vi.mock('@/service/ollama', () => ({ listLocalOllamaModels }));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...api,
}));

import { useSceneStore } from '@/store/sceneStore';
import type { Space } from '@/store/spaceStore';
import { sampleRun } from '../mocks/fixtures';
import type { RunRecord, SpaceSettingsRecord } from '../types';
import GtmOnboarding from './GtmOnboarding';

const OLLAMA = {
  id: 1,
  provider_name: 'ollama',
  model_type: 'llama3',
  api_key: '',
  endpoint_url: 'http://localhost:11434/v1',
  is_valid: true,
};

const SPACE = {
  id: 'space_a',
  name: 'Acme EMEA',
  status: 'active',
  sourceType: 'blank',
} as unknown as Space;

function record(
  overrides: Partial<SpaceSettingsRecord> = {}
): SpaceSettingsRecord {
  return {
    space_id: 'space_a',
    revision: 1,
    updated_at: '2026-12-01T00:00:00Z',
    icp: { persona: 'Head of Sales', target_companies: '' },
    offer: '',
    brand_voice: { tone: '', example_email: '' },
    send_policy: { max_words: 120, banned_phrases: [], human_owned_from: 'vp' },
    ...overrides,
  };
}

type Props = Parameters<typeof GtmOnboarding>[0];

function setup(overrides: Partial<Props> = {}) {
  const props: Props = {
    space: null,
    settings: {
      data: null,
      loading: false,
      error: null,
      reload: vi.fn(async () => undefined),
    },
    titleRef: null,
    runs: [],
    runsReady: true,
    onStartResearch: vi.fn(),
    onSkip: vi.fn(),
    onFinish: vi.fn(),
    ...overrides,
  };
  const view = render(<GtmOnboarding {...props} />);
  return { ...view, props, user: userEvent.setup() };
}

const step = (name: RegExp) =>
  screen.getByRole('heading', { level: 2, name }).closest('li') as HTMLElement;

// jsdom has no pointer capture or scrolling; the Select's list uses both.
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.scrollIntoView ??= () => undefined;

beforeEach(() => {
  models.current = {
    records: [],
    loading: false,
    error: false,
    refresh: vi.fn(async () => undefined),
  };
  settingsStore.openSettings.mockReset();
  spaceStore.state.spaces = { space_a: SPACE };
  spaceStore.state.createSpaceOnServer.mockReset();
  api.getSpaceSettings.mockReset();
  api.saveSpaceSettings.mockReset();
  listLocalOllamaModels.mockReset().mockResolvedValue(null);
});

describe('GtmOnboarding', () => {
  it('is on the full scene, lit while an account is researched', () => {
    const { unmount } = setup();
    expect(useSceneStore.getState()).toMatchObject({
      placement: 'full',
      lit: false,
    });
    unmount();
    setup({ runs: [sampleRun({ state: 'running', result: null })] });
    expect(useSceneStore.getState().lit).toBe(true);
  });

  it('shows three numbered steps, the current one as text, and Skip', async () => {
    const { props, user } = setup();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Set up GTM' })
    ).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(step(/1\. Choose a model/)).toHaveAttribute('aria-current', 'step');
    await user.click(screen.getByRole('button', { name: 'Skip for now' }));
    expect(props.onSkip).toHaveBeenCalledTimes(1);
  });

  describe('step 1: model', () => {
    it('offers a local model first and sets it up in place', async () => {
      const { user } = setup();
      const modelStep = step(/Choose a model/);
      expect(
        within(modelStep).getByRole('combobox', { name: 'Model provider' })
      ).toHaveTextContent('Ollama (local)');
      await user.click(
        within(modelStep).getByRole('button', { name: 'Use another address' })
      );
      const dialog = screen.getByRole('dialog', { name: 'Configure Ollama' });
      await user.click(within(dialog).getByRole('button'));
      expect(models.current.refresh).toHaveBeenCalled();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('sets a cloud provider up in its dialog', async () => {
      const { user } = setup();
      await user.click(
        screen.getByRole('combobox', { name: 'Model provider' })
      );
      await user.click(screen.getByRole('option', { name: 'OpenAI' }));
      expect(screen.queryByText(/Ollama isn't/)).not.toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Set up model' }));
      expect(
        screen.getByRole('dialog', { name: 'Configure OpenAI' })
      ).toBeInTheDocument();
    });

    it('links to Settings → Models', async () => {
      const { user } = setup();
      await user.click(
        screen.getByRole('button', { name: 'Open Settings → Models' })
      );
      expect(settingsStore.openSettings).toHaveBeenCalledWith('models');
    });

    it('shows an error with Try again when the models cannot load', async () => {
      models.current.error = true;
      const { user } = setup();
      expect(screen.getByText(/Couldn’t load your models/)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Try again' }));
      expect(models.current.refresh).toHaveBeenCalled();
    });

    it('says when a saved model failed its check', () => {
      models.current.records = [{ ...OLLAMA, is_valid: false }];
      setup();
      expect(
        screen.getByText(/Your saved model didn’t pass its check/)
      ).toBeInTheDocument();
      expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();
    });

    it('shows a loading state while models are checked', () => {
      models.current.loading = true;
      setup();
      expect(
        screen.getByRole('status', { name: 'Checking your models' })
      ).toBeInTheDocument();
    });

    it('is done once a model is set up', () => {
      models.current.records = [OLLAMA];
      setup();
      const modelStep = step(/Choose a model/);
      expect(modelStep).toHaveTextContent('Using Ollama · llama3.');
      expect(modelStep).toHaveTextContent('Done');
      expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
    });

    it('moves no focus while what is set up is still loading', () => {
      models.current.loading = true;
      const { rerender, props } = setup();
      models.current = { ...models.current, loading: false, records: [OLLAMA] };
      rerender(<GtmOnboarding {...props} />);
      expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
      expect(document.body).toHaveFocus();
    });

    it('moves focus to the next step when the model is set up', () => {
      const { rerender, props } = setup();
      models.current = { ...models.current, records: [OLLAMA] };
      rerender(<GtmOnboarding {...props} />);
      expect(
        screen.getByRole('heading', { level: 2, name: /2\. Create your/ })
      ).toHaveFocus();
    });
  });

  describe('step 2: Space', () => {
    beforeEach(() => {
      models.current.records = [OLLAMA];
    });

    it('creates a named Space without leaving Home', async () => {
      spaceStore.state.createSpaceOnServer.mockResolvedValue('space_new');
      const { user } = setup();
      const spaceStep = step(/Create your GTM Space/);
      const create = within(spaceStep).getByRole('button', {
        name: 'Create Space',
      });
      expect(create).toBeDisabled();
      await user.type(
        within(spaceStep).getByRole('textbox', { name: 'Space name' }),
        'Acme EMEA'
      );
      await user.click(create);
      expect(spaceStore.state.createSpaceOnServer).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Acme EMEA', setActive: true })
      );
      await waitFor(() =>
        expect(
          screen.getByRole('heading', { level: 2, name: /2\. Create your/ })
        ).toHaveFocus()
      );
    });

    it('refuses a placeholder name GTM would hide', async () => {
      const { user } = setup();
      const name = screen.getByRole('textbox', { name: 'Space name' });
      await user.type(name, 'Untitled Space');
      expect(name).toHaveAttribute('aria-invalid', 'true');
      expect(name).toHaveAccessibleDescription(
        'Choose a more specific name, such as the market you sell to.'
      );
      expect(
        screen.getByRole('button', { name: 'Create Space' })
      ).toBeDisabled();
    });

    it('shows no name error before anything is typed', () => {
      setup();
      const name = screen.getByRole('textbox', { name: 'Space name' });
      expect(name).not.toHaveAttribute('aria-invalid', 'true');
      expect(name).not.toHaveAccessibleDescription();
      expect(
        screen.queryByText(
          'Choose a more specific name, such as the market you sell to.'
        )
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Create Space' })
      ).toBeDisabled();
    });

    it('ignores settings still held for another Space', () => {
      setup({
        space: SPACE,
        settings: {
          data: record({ space_id: 'space_old' }),
          loading: false,
          error: null,
          reload: vi.fn(),
        },
      });
      expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
      expect(step(/Create your GTM Space/)).not.toHaveTextContent('Done');
    });

    it('keeps the name and shows why when the Space cannot be created', async () => {
      spaceStore.state.createSpaceOnServer.mockRejectedValue(
        new Error('Server offline')
      );
      const { user } = setup();
      const name = screen.getByRole('textbox', { name: 'Space name' });
      await user.type(name, 'Acme EMEA');
      await user.click(screen.getByRole('button', { name: 'Create Space' }));
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Couldn’t create the Space: Server offline'
      );
      expect(name).toHaveValue('Acme EMEA');
    });

    it('asks for the Space’s basics and reloads them when saved', async () => {
      const empty = record({
        revision: 0,
        icp: { persona: '', target_companies: '' },
      });
      api.getSpaceSettings.mockResolvedValue(empty);
      api.saveSpaceSettings.mockResolvedValue({
        ...record(),
        rechecked: 0,
      });
      const { user, props } = setup({
        space: SPACE,
        settings: {
          data: empty,
          loading: false,
          error: null,
          reload: vi.fn(async () => undefined),
        },
      });
      expect(screen.getByText('Space: Acme EMEA')).toBeInTheDocument();
      const persona = await screen.findByRole('textbox', {
        name: 'Who to write to',
      });
      expect(
        screen.queryByRole('textbox', { name: 'Tone' })
      ).not.toBeInTheDocument();
      await user.type(persona, 'Head of Sales');
      await user.click(
        screen.getByRole('button', { name: 'Save GTM settings' })
      );
      await waitFor(() => expect(props.settings.reload).toHaveBeenCalled());
    });

    it('is done once who to write to is saved', () => {
      setup({
        space: SPACE,
        settings: {
          data: record(),
          loading: false,
          error: null,
          reload: vi.fn(),
        },
      });
      expect(step(/Create your GTM Space/)).toHaveTextContent(
        'Acme EMEA writes to Head of Sales.'
      );
      expect(screen.getByText('Step 3 of 3')).toBeInTheDocument();
    });
  });

  describe('step 3: first account', () => {
    const ready = (runs: RunRecord[] = []) =>
      setup({
        space: SPACE,
        settings: {
          data: record(),
          loading: false,
          error: null,
          reload: vi.fn(),
        },
        runs,
      });

    beforeEach(() => {
      models.current.records = [OLLAMA];
    });

    it('is blocked until a model is set up, with the reason', () => {
      models.current.records = [];
      setup();
      const research = within(step(/Research your first/)).getByRole('button', {
        name: 'Research account',
      });
      expect(research).toBeDisabled();
      expect(research).toHaveAccessibleDescription(
        'Set up a model in step 1 first.'
      );
    });

    it('opens Research account', async () => {
      const { user, props } = ready();
      await user.click(
        screen.getByRole('button', { name: 'Research account' })
      );
      expect(props.onStartResearch).toHaveBeenCalledTimes(1);
    });

    it('shows the research while it runs', () => {
      ready([
        sampleRun({ domain: 'beta.example', state: 'running', result: null }),
      ]);
      const researchStep = step(/Research your first/);
      expect(researchStep).toHaveTextContent('beta.example');
      expect(researchStep).toHaveTextContent(/Researching\. This usually/);
      expect(
        within(researchStep).queryByRole('button')
      ).not.toBeInTheDocument();
    });

    it('ends at the draft in Review or the brief', async () => {
      const { user, props } = ready([sampleRun({ domain: 'beta.example' })]);
      const researchStep = step(/Research your first/);
      expect(researchStep).toHaveTextContent('Done');
      await user.click(
        within(researchStep).getByRole('button', { name: 'Open Review' })
      );
      expect(props.onFinish).toHaveBeenCalledWith({ review: true });
      await user.click(
        within(researchStep).getByRole('button', { name: 'Open brief' })
      );
      expect(props.onFinish).toHaveBeenCalledWith({
        account: 'beta.example',
      });
    });

    it('explains a failed run and offers to research again', async () => {
      const { user, props } = ready([
        sampleRun({
          domain: 'beta.example',
          state: 'failed',
          result: null,
          error: 'The site could not be reached.',
        }),
      ]);
      expect(
        screen.getByText(
          'Research didn’t finish: The site could not be reached.'
        )
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Research again' }));
      expect(props.onStartResearch).toHaveBeenCalledTimes(1);
      // The failed run's company and contact come back in the form.
      expect(props.onStartResearch).toHaveBeenCalledWith({
        playbookId: 'account-outreach',
        companyDomain: 'beta.example',
        persona: 'Head of Operations',
        angle: '',
        contactName: 'Dana Lee',
        contactTitle: 'Head of Operations',
        contactEmail: '',
        seniority: 'director',
      });
    });
  });
});
