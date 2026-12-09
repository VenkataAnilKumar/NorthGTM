// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export interface MCPUserItem {
  mcp_id: number;
  mcp_name: string;
  mcp_key: string;
  mcp_desc: string;
  status: number;
  command?: string;
  args?: string;
  env?: Record<string, string>;
  type?: number;
  server_url?: string | null;
  id: number;
}

export interface MCPConfigForm {
  mcp_name: string;
  mcp_desc: string;
  command: string;
  argsArr: string[];
  env: Record<string, string>;
  server_url: string;
}

export type ConnectorInstallHint =
  | { source: 'open'; key: string }
  | { source: 'builtin'; key: string }
  | { source: 'custom'; key: string };
