// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { createRequire } from 'node:module';

/** Followed by a script and its arguments, as Electron itself takes them. */
const SIGN_IN_BROWSER = '--sign-in-browser';

// An installed Electron always runs its own app, so the window for signing in
// to websites, which has a profile of its own, starts here. Electron waits for
// this module before it's ready.
if (process.argv[1] === SIGN_IN_BROWSER) {
  process.argv.splice(1, 1);
  createRequire(import.meta.url)(process.argv[1]);
} else {
  await import('./index');
}
