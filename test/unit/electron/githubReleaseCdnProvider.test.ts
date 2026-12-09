// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  buildVersionedReleaseBaseUrl,
  getGitHubReleaseChannel,
  getUpdatePlatformDirectory,
  normalizeCdnReleaseBaseUrl,
} from '../../../electron/main/githubReleaseCdnProvider';

describe('githubReleaseCdnProvider', () => {
  it('maps supported platforms to the expected release directories', () => {
    expect(getUpdatePlatformDirectory('darwin', 'arm64')).toBe('mac-arm64');
    expect(getUpdatePlatformDirectory('darwin', 'x64')).toBe('mac-intel');
    expect(getUpdatePlatformDirectory('win32', 'x64')).toBe('win-x64');
    expect(getUpdatePlatformDirectory('linux', 'x64')).toBe('linux-x64');
  });

  it('returns null for unsupported platform and architecture combinations', () => {
    expect(getUpdatePlatformDirectory('darwin', 'ia32')).toBeNull();
    expect(getUpdatePlatformDirectory('win32', 'arm64')).toBeNull();
    expect(getUpdatePlatformDirectory('linux', 'arm64')).toBeNull();
    expect(getUpdatePlatformDirectory('freebsd', 'x64')).toBeNull();
  });

  it('normalizes the CDN base URL before building versioned release paths', () => {
    expect(
      normalizeCdnReleaseBaseUrl('https://cdn.example.com/releases///')
    ).toBe('https://cdn.example.com/releases');
  });

  it('builds versioned CDN URLs for updater downloads', () => {
    expect(
      buildVersionedReleaseBaseUrl(
        'https://cdn.example.com/releases/',
        '1.0.8',
        'mac-arm64'
      )
    ).toBe('https://cdn.example.com/releases/v1.0.8/mac-arm64/');

    expect(
      buildVersionedReleaseBaseUrl(
        'https://cdn.example.com/releases',
        '1.0.8',
        'win-x64'
      )
    ).toBe('https://cdn.example.com/releases/v1.0.8/win-x64/');
  });

  it('maps mac builds to the GitHub release channels used in CI', () => {
    expect(getGitHubReleaseChannel('darwin', 'arm64')).toBe('latest-arm64');
    expect(getGitHubReleaseChannel('darwin', 'x64')).toBe('latest-x64');
    expect(getGitHubReleaseChannel('win32', 'x64')).toBe('latest');
    expect(getGitHubReleaseChannel('linux', 'x64')).toBe('latest');
  });
});
