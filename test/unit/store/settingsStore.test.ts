// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { openSettings, useSettingsStore } from '@/store/settingsStore';
import { beforeEach, describe, expect, it } from 'vitest';

describe('settingsStore', () => {
  beforeEach(() => {
    useSettingsStore.setState({
      isOpen: false,
      activeSection: 'models',
      modelProvider: null,
    });
  });

  it('opens a requested settings section without route state', () => {
    openSettings('settings');

    expect(useSettingsStore.getState()).toMatchObject({
      isOpen: true,
      activeSection: 'settings',
    });
  });

  it('reopens the last active section when no section is supplied', () => {
    useSettingsStore.getState().setActiveSection('cookies');
    useSettingsStore.getState().openSettings();

    expect(useSettingsStore.getState()).toMatchObject({
      isOpen: true,
      activeSection: 'cookies',
    });
  });

  it('clears a provider target after the route bridge consumes it', () => {
    openSettings('models', { modelProvider: 'ant-ling' });
    expect(useSettingsStore.getState().modelProvider).toBe('ant-ling');
    useSettingsStore.getState().finishSettingsNavigation();
    expect(useSettingsStore.getState().modelProvider).toBeNull();
    openSettings('models', { modelProvider: 'openai' });
    useSettingsStore.getState().closeSettings();
    openSettings('models');
    expect(useSettingsStore.getState().modelProvider).toBeNull();
  });

  it('closes without losing the selected section', () => {
    openSettings('connectors');
    useSettingsStore.getState().closeSettings();

    expect(useSettingsStore.getState()).toMatchObject({
      isOpen: false,
      activeSection: 'connectors',
    });
  });
});
