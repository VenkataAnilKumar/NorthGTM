// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { pageOnlyFolders } from '../scripts/installer/app-packages.mjs';

const LANGUAGES = {
  electron: 'ar de en-US es fr it ja ko ru zh-CN zh-TW'.split(' '),
  mac: 'ar de en es fr it ja ko ru zh-Hans zh-Hant'.split(' '),
};
// Set by the workflow once a certificate is saved in the repository.
const signsForMac = Boolean(process.env.CSC_LINK);

const RELEASES = {
  provider: 'github',
  owner: 'VenkataAnilKumar',
  repo: 'NorthGTM',
  releaseType: 'release',
};

/** @type {import('electron-builder').Configuration} */
export default {
  productName: 'NorthGTM',
  appId: 'com.northgtm.app',
  electronLanguages: LANGUAGES.electron,
  directories: { output: 'release' },
  files: [
    'dist',
    'dist-electron',
    '!dist/images',
    ...pageOnlyFolders().map((folder) => `!${folder}`),
  ],
  asarUnpack: ['node_modules/node-pty/**'],
  extraResources: [
    { from: 'installer-parts', to: '.' },
    { from: 'resources/example-skills', to: 'example-skills' },
  ],
  protocols: [{ name: 'NorthGTM', schemes: ['northgtm'] }],
  publish: RELEASES,
  mac: {
    icon: 'build/icon.icns',
    // Each processor has its own updater file.
    publish: { ...RELEASES, channel: `latest-${process.arch}` },
    artifactName: 'NorthGTM-${version}-mac-${arch}.${ext}',
    // Only a signed app can update itself, and only updates need the zip.
    target: signsForMac ? ['dmg', 'zip'] : ['dmg'],
    minimumSystemVersion: '15.0',
    // "-" is a signature without a name, which Apple silicon needs to run it.
    identity: signsForMac ? undefined : '-',
    notarize: signsForMac,
    hardenedRuntime: true,
    gatekeeperAssess: false,
    entitlements: 'build/entitlements.mac.plist',
    entitlementsInherit: 'build/entitlements.mac.plist',
    // Signs programs and libraries, not the Python packages' other files.
    signIgnore: [
      '\\.(?!(?:so|dylib|node|app|framework|xpc|bundle|\\d+)$)[^./]+$',
    ],
    extendInfo: { CFBundleLocalizations: LANGUAGES.mac },
  },
  dmg: {
    background: 'src/assets/dmg-background.png',
    window: { width: 660, height: 400 },
    iconSize: 128,
    contents: [
      { x: 180, y: 200, type: 'file' },
      { x: 480, y: 200, type: 'link', path: '/Applications' },
    ],
  },
  win: {
    icon: 'build/icon.ico',
    artifactName: 'NorthGTM-${version}-windows-x64.${ext}',
    target: ['nsis'],
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    deleteAppDataOnUninstall: false,
    include: 'build/installer.nsh',
  },
  linux: {
    icon: 'build/icon.png',
    category: 'Office',
    maintainer: 'NorthGTM contributors',
    target: ['deb'],
    syncDesktopName: true,
  },
  deb: {
    artifactName: 'NorthGTM-${version}-ubuntu-x64.${ext}',
    // Sessions keep a version history of a workspace when Git is there.
    recommends: ['git'],
  },
};
