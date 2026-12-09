// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  collectSidePanelOutputFiles,
  getSidePanelOutputFilesRevision,
} from '@/components/Session/SidePanel/sections/collectSidePanelOutputFiles';
import { describe, expect, it } from 'vitest';

const reportFile = (): FileInfo => ({
  name: 'report.md',
  type: 'md',
  path: '/workspace/report.md',
  relativePath: 'report.md',
});

describe('side-panel output file projection', () => {
  it('deduplicates display rows but changes revision when a path is rewritten', () => {
    const firstWrite = { fileList: [reportFile()] };
    const secondWrite = { fileList: [reportFile(), reportFile()] };

    expect(collectSidePanelOutputFiles(secondWrite)).toHaveLength(1);
    expect(getSidePanelOutputFilesRevision(secondWrite)).not.toBe(
      getSidePanelOutputFilesRevision(firstWrite)
    );
  });

  it('prefers the durable manifest for duplicate output paths', () => {
    const output = collectSidePanelOutputFiles({
      artifactManifestFiles: [reportFile()],
      fileList: [
        {
          ...reportFile(),
          path: 'https://files.example.test/report.md',
          isRemote: true,
        },
      ],
    });

    expect(output).toEqual([reportFile()]);
  });
});
