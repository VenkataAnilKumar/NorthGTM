// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { FilePreview } from '@/components/Folder/FilePreview';
import type { SessionFileTab } from '@/store/pageTabStore';

export interface FileTabProps {
  tab: SessionFileTab;
  onJumpToFiles?: (file: FileInfo | null) => void;
}

/** File preview surface for one file tab. */
export function FileTab({ tab, onJumpToFiles }: FileTabProps) {
  return (
    <FilePreview
      file={tab.file}
      embedded
      surfaceClassName="bg-ds-neutral-default-default"
      onJumpToFiles={onJumpToFiles}
    />
  );
}

export default FileTab;
