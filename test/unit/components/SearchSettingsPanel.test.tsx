import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  remove: vi.fn(),
  brainPost: vi.fn(),
}));

vi.mock('@/api/http', () => ({
  proxyFetchGet: api.get,
  proxyFetchPost: api.post,
  proxyFetchPut: api.put,
  proxyFetchDelete: api.remove,
  fetchPost: api.brainPost,
}));

vi.mock('@/store/authStore', () => ({
  useAuthStore: () => ({ modelType: 'custom' }),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

import { SearchSettingsPanel } from '@/components/Settings/Connectors/components/SearchSettingsPanel';

describe('SearchSettingsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockResolvedValue([
      {
        id: 1,
        config_group: 'Search',
        config_name: 'QUERIT_ENABLED',
        config_value: 'true',
      },
      {
        id: 2,
        config_group: 'Search',
        config_name: 'GOOGLE_API_KEY',
        config_value: 'google-key',
      },
      {
        id: 3,
        config_group: 'Search',
        config_name: 'SEARCH_ENGINE_ID',
        config_value: 'engine-id',
      },
    ]);
    api.post.mockResolvedValue({});
    api.put.mockResolvedValue({});
    api.remove.mockResolvedValue({});
  });

  it('loads anonymous Querit mode and saves a BYOK key', async () => {
    const user = userEvent.setup();
    const onConfigured = vi.fn();
    render(<SearchSettingsPanel onConfigured={onConfigured} />);

    const queritSwitch = await screen.findByRole('switch', {
      name: 'Use Querit search',
    });
    expect(queritSwitch).toBeChecked();

    expect(
      screen.getByRole('link', { name: 'Get a Querit API key' })
    ).toHaveAttribute('href', 'https://www.querit.ai/en?sa=northgtmtt');
    expect(
      screen.getByRole('link', { name: 'Get a Querit API key' })
    ).toHaveAttribute('target', '_blank');

    await user.type(
      screen.getByPlaceholderText('Leave blank for anonymous mode'),
      'user-querit-key'
    );
    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/api/v1/configs', {
        config_group: 'Search',
        config_name: 'QUERIT_API_KEY',
        config_value: 'user-querit-key',
      })
    );
    expect(api.put).toHaveBeenCalledWith('/api/v1/configs/1', {
      config_group: 'Search',
      config_name: 'QUERIT_ENABLED',
      config_value: 'true',
    });
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(onConfigured).toHaveBeenCalledOnce();
  });

  it('allows Querit to be enabled while configs are still loading', async () => {
    const user = userEvent.setup();
    let resolveConfigs: (configs: unknown[]) => void = () => undefined;
    api.get.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveConfigs = resolve;
      })
    );

    render(<SearchSettingsPanel />);

    expect(
      screen.getByRole('heading', { name: 'Querit authentication' })
    ).toBeInTheDocument();
    const queritSwitch = screen.getByRole('switch', {
      name: 'Use Querit search',
    });
    expect(queritSwitch).toBeEnabled();

    await user.click(queritSwitch);
    expect(queritSwitch).toBeChecked();

    await act(async () => {
      resolveConfigs([]);
    });
    expect(queritSwitch).toBeChecked();
  });

  describe('SearXNG', () => {
    const address = () =>
      screen.getByRole('textbox', { name: /SearXNG address/ });
    const save = () => screen.getByRole('button', { name: 'Save Changes' });

    it('comes first, above Querit, with its note', async () => {
      render(<SearchSettingsPanel />);
      const headings = screen
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent);
      expect(headings[0]).toBe('SearXNG');
      expect(headings[1]).toBe('Querit authentication');
      expect(
        screen.getByText(
          'Research searches the web through a SearXNG instance you run. NorthGTM doesn’t start it.'
        )
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'Turn on JSON results in its settings.yml (search.formats).'
        )
      ).toBeInTheDocument();
      expect(address()).toHaveAttribute('placeholder', 'http://localhost:8080');
    });

    it('saves a new address, then runs one test search', async () => {
      const user = userEvent.setup();
      let answer: (value: unknown) => void = () => undefined;
      api.brainPost.mockReturnValue(
        new Promise((resolve) => (answer = resolve))
      );
      render(<SearchSettingsPanel />);
      await waitFor(() => expect(address()).toBeEnabled());
      await user.type(address(), 'http://localhost:8080');
      await user.click(save());

      await waitFor(() =>
        expect(api.post).toHaveBeenCalledWith('/api/v1/configs', {
          config_group: 'Search',
          config_name: 'SEARXNG_URL',
          config_value: 'http://localhost:8080',
        })
      );
      expect(api.brainPost).toHaveBeenCalledWith('/gtm/search/test', {
        url: 'http://localhost:8080',
      });
      expect(
        await screen.findByRole('button', { name: 'Checking…' })
      ).toBeDisabled();

      await act(async () => answer({ ok: true }));
      expect(
        await screen.findByText('Connected. Research can search the web.')
      ).toBeInTheDocument();
      expect(save()).toBeEnabled();
    });

    it('does not test an address that has not changed', async () => {
      const user = userEvent.setup();
      api.get.mockResolvedValue([
        {
          id: 9,
          config_group: 'Search',
          config_name: 'SEARXNG_URL',
          config_value: 'http://localhost:8080',
        },
      ]);
      render(<SearchSettingsPanel />);
      await waitFor(() =>
        expect(address()).toHaveValue('http://localhost:8080')
      );
      await user.click(save());
      await waitFor(() =>
        expect(api.put).toHaveBeenCalledWith('/api/v1/configs/9', {
          config_group: 'Search',
          config_name: 'SEARXNG_URL',
          config_value: 'http://localhost:8080',
        })
      );
      expect(api.brainPost).not.toHaveBeenCalled();
    });

    it('removes the provider when the address is cleared, with no test', async () => {
      const user = userEvent.setup();
      api.get.mockResolvedValue([
        {
          id: 9,
          config_group: 'Search',
          config_name: 'SEARXNG_URL',
          config_value: 'http://localhost:8080',
        },
      ]);
      render(<SearchSettingsPanel />);
      await waitFor(() =>
        expect(address()).toHaveValue('http://localhost:8080')
      );
      await user.clear(address());
      await user.click(save());
      await waitFor(() =>
        expect(api.remove).toHaveBeenCalledWith('/api/v1/configs/9')
      );
      expect(api.brainPost).not.toHaveBeenCalled();
    });

    it('refuses an address without http:// or https:// and saves nothing', async () => {
      const user = userEvent.setup();
      render(<SearchSettingsPanel />);
      await waitFor(() => expect(address()).toBeEnabled());
      await user.type(address(), 'localhost:8080');
      await user.click(save());
      expect(
        await screen.findByText(
          'Enter an address that starts with http:// or https://.'
        )
      ).toBeInTheDocument();
      expect(api.post).not.toHaveBeenCalled();
      expect(api.put).not.toHaveBeenCalled();
      expect(api.brainPost).not.toHaveBeenCalled();
    });

    it.each([
      [
        { ok: false, code: 'unreachable', message: 'Connection refused' },
        'Couldn’t reach http://localhost:8080.',
      ],
      [
        { ok: false, code: 'json_disabled', message: '403' },
        'This instance doesn’t allow JSON results. Add json to search.formats in its settings.yml.',
      ],
      [
        { ok: false, code: 'bad_address', message: 'Bad address' },
        'Enter an address that starts with http:// or https://.',
      ],
      [
        { ok: false, code: 'other', message: 'HTTP 500 from the instance' },
        'The test search failed: HTTP 500 from the instance',
      ],
    ])('explains a failed test: %j', async (reply, message) => {
      const user = userEvent.setup();
      api.brainPost.mockResolvedValue(reply);
      render(<SearchSettingsPanel />);
      await waitFor(() => expect(address()).toBeEnabled());
      await user.type(address(), 'http://localhost:8080');
      await user.click(save());
      expect(await screen.findByText(message)).toBeInTheDocument();
    });

    it('explains a test the Brain could not run', async () => {
      const user = userEvent.setup();
      api.brainPost.mockRejectedValue(new Error('Brain is unreachable'));
      render(<SearchSettingsPanel />);
      await waitFor(() => expect(address()).toBeEnabled());
      await user.type(address(), 'http://localhost:8080');
      await user.click(save());
      expect(
        await screen.findByText('The test search failed: Brain is unreachable')
      ).toBeInTheDocument();
    });

    it('renders an address in a result as text, not markup', async () => {
      const user = userEvent.setup();
      api.brainPost.mockResolvedValue({
        ok: false,
        code: 'unreachable',
        message: '',
      });
      const { container } = render(<SearchSettingsPanel />);
      await waitFor(() => expect(address()).toBeEnabled());
      await user.type(address(), 'http://a.example/<b>x</b>');
      await user.click(save());
      expect(
        await screen.findByText('Couldn’t reach http://a.example/<b>x</b>.')
      ).toBeInTheDocument();
      expect(container.querySelector('b')).toBeNull();
    });
  });
});
