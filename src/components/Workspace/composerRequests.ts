// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { create } from 'zustand';

/**
 * Requests that surfaces beside the Workspace composer make of it, such as
 * the Space panel's Add files. Each request bumps a counter the mounted
 * composer acts on once.
 */
type WorkspaceComposerRequests = {
  attachFilesRequestId: number;
  requestAttachFiles: () => void;
};

export const useWorkspaceComposerRequests = create<WorkspaceComposerRequests>()(
  (set) => ({
    attachFilesRequestId: 0,
    requestAttachFiles: () =>
      set((state) => ({
        attachFilesRequestId: state.attachFilesRequestId + 1,
      })),
  })
);
