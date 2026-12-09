# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from app.agent.toolkit.web_deploy_toolkit import WebDeployToolkit


def test_deploy_folder_is_not_exposed_to_agents(tmp_path, monkeypatch):
    monkeypatch.setattr("tempfile.gettempdir", lambda: str(tmp_path))

    toolkit = WebDeployToolkit(api_task_id="project-1")

    tool_names = {tool.get_function_name() for tool in toolkit.get_tools()}

    assert "deploy_folder" not in tool_names
    assert "deploy_html_content" in tool_names
