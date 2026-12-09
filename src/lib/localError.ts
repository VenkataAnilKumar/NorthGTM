// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

// Object identity establishes local provenance; no serialized field or Error
// name can grant trust to a remote payload. Keep the original copy separately
// so reading it never invokes getters or forwards a later message mutation.
const localMessages = new WeakMap<object, string>();

/** Only for app-authored copy, never a message received from a transport. */
export function createLocalError(
  message: string,
  options?: ErrorOptions
): Error {
  const error = new Error(message, options);
  localMessages.set(error, message);
  return error;
}

export function localErrorMessage(value: unknown): string | undefined {
  return value !== null && typeof value === 'object'
    ? localMessages.get(value)
    : undefined;
}
