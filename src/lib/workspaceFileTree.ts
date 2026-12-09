// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { getWorkspaceRelativeFilePath } from '@/lib/workspaceRelativePath';

export interface WorkspaceFileTreeNode {
  name: string;
  relativePath: string;
  isFolder: boolean;
  children: WorkspaceFileTreeNode[];
  file?: FileInfo;
}

function sortNodes(nodes: WorkspaceFileTreeNode[]): void {
  nodes.sort((left, right) => {
    if (left.isFolder !== right.isFolder) return left.isFolder ? -1 : 1;
    return left.name.localeCompare(right.name);
  });
  nodes.forEach((node) => sortNodes(node.children));
}

/** Build the Agent Folder hierarchy from paths scoped to the workspace root. */
export function buildWorkspaceFileTree(
  files: FileInfo[]
): WorkspaceFileTreeNode[] {
  const root: WorkspaceFileTreeNode = {
    name: '',
    relativePath: '',
    isFolder: true,
    children: [],
  };
  const folders = new Map<string, WorkspaceFileTreeNode>([['', root]]);

  for (const file of files) {
    const relativePath = getWorkspaceRelativeFilePath(file);
    const segments = relativePath.split('/').filter(Boolean);
    if (!segments.length) continue;

    let parent = root;
    let folderPath = '';
    for (const segment of segments.slice(0, -1)) {
      folderPath = folderPath ? `${folderPath}/${segment}` : segment;
      let folder = folders.get(folderPath);
      if (!folder) {
        folder = {
          name: segment,
          relativePath: folderPath,
          isFolder: true,
          children: [],
        };
        parent.children.push(folder);
        folders.set(folderPath, folder);
      }
      parent = folder;
    }

    parent.children.push({
      name: segments.at(-1) || file.name || 'File',
      relativePath,
      isFolder: false,
      children: [],
      file,
    });
  }

  sortNodes(root.children);
  return root.children;
}
