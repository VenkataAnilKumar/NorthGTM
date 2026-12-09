# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors


from pydantic import BaseModel, ValidationError


class McpServerItem(BaseModel):
    command: str
    args: list[str]
    env: dict[str, str] | None = None


class McpServersModel(BaseModel):
    mcpServers: dict[str, McpServerItem]


class McpRemoteServer(BaseModel):
    server_name: str
    server_url: str


def validate_mcp_servers(data: dict):
    try:
        model = McpServersModel.model_validate(data)
        return True, model
    except ValidationError as e:
        return False, e.errors()


def validate_mcp_remote_servers(data: dict):
    try:
        model = McpRemoteServer.model_validate(data)
        return True, model
    except ValidationError as e:
        return False, e.errors()
