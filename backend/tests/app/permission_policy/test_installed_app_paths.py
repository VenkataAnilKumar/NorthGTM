"""Agents can't change the installed app's database, backups or records."""

import pytest

from app.permission_policy.tool_actions import build_tool_action_descriptor
from app.run_policy import ToolSafetyClass


def _tags(tmp_path, tool_name, toolkit_name, arguments):
    return build_tool_action_descriptor(
        action_id="installed-app",
        tool_name=tool_name,
        toolkit_name=toolkit_name,
        safety_class=ToolSafetyClass.UNSAFE_WRITE,
        arguments=arguments,
        run_id="run-1",
        attempt_id="attempt-1",
        environment_spec_digest="e" * 64,
        idempotency_key=None,
        workspace_root=tmp_path / "space",
    ).risk_tags


@pytest.mark.parametrize("folder", ["server", "backups", "run"])
def test_writing_and_commands_in_the_apps_folders_are_control_plane(
    monkeypatch, tmp_path, folder
):
    data = tmp_path / ".northgtm-desktop"
    monkeypatch.setenv("NORTHGTM_DATA_HOME", str(data))
    target = str(data / folder / "secrets.json")

    assert "policy_control_plane" in _tags(
        tmp_path, "write_to_file", "File Toolkit", {"filename": target}
    )
    assert "policy_control_plane" in _tags(
        tmp_path,
        "shell_exec",
        "Terminal Toolkit",
        {"command": f"cat {target}"},
    )


def test_a_spaces_own_server_folder_is_not(monkeypatch, tmp_path):
    monkeypatch.setenv(
        "NORTHGTM_DATA_HOME", str(tmp_path / ".northgtm-desktop")
    )
    target = str(tmp_path / "space" / "server" / "main.py")

    assert "policy_control_plane" not in _tags(
        tmp_path, "write_to_file", "File Toolkit", {"filename": target}
    )
