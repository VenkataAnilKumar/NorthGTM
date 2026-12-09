// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { lazy, Suspense } from 'react';

export interface SourceCodeViewerProps {
  value: string;
  path: string;
  appearance: string;
  ariaLabel?: string;
}

const MonacoSourceCodeViewer = lazy(() => import('./MonacoSourceCodeViewer'));

/** Lightweight boundary so opening Files does not synchronously load Monaco. */
export function SourceCodeViewer(props: SourceCodeViewerProps) {
  return (
    <Suspense
      fallback={
        <div
          data-testid="source-code-viewer-loading"
          className="h-full min-h-48 w-full animate-pulse bg-ds-neutral-subtle-default"
        />
      }
    >
      <MonacoSourceCodeViewer {...props} />
    </Suspense>
  );
}
