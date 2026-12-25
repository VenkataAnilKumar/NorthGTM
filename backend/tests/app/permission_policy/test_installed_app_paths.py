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


@pytest.mark.parametrize(
    "command",
    [
        "cd ~/.northgtm-desktop && cat server/secrets.json",
        "cd ~/.northgtm-desktop; cd server; cat secrets.json",
        "cd ~/.northgtm-desktop/.northgtm && cat ../server/secrets.json",
        "cd ~/.northgtm-desktop && cat */secrets.json",
        "cd ~/.northgtm-desktop && python -c \"open('server/secrets.json')\"",
        "cat $NORTHGTM_DATA_HOME/server/secrets.json",
        "cat ${NORTHGTM_DATA_HOME}/server/secrets.json",
        "cd $NORTHGTM_DATA_HOME && cat server/secrets.json",
        "type %NORTHGTM_DATA_HOME%\\server\\secrets.json",
        "Get-Content $env:NORTHGTM_DATA_HOME\\server\\secrets.json",
        "cd C:\\Users\\a\\.northgtm-desktop && type server\\secrets.json",
        "D=~/.northgtm-desktop; cat $D/server/secrets.json",
        "sh -c 'cd ~/.northgtm-desktop && cat server/secrets.json'",
        "cd ~/.northgtm-desktop && cd ~ && cat .northgtm-desktop/server/x",
        "grep -r tokenSigning ~/.northgtm-desktop",
        "cp -r ~/.northgtm-desktop/ copy",
    ],
)
def test_other_ways_to_name_the_apps_folders(tmp_path, command):
    assert "policy_control_plane" in _tags(
        tmp_path, "shell_exec", "Terminal Toolkit", {"command": command}
    )


@pytest.mark.parametrize(
    ("command", "refused"),
    [
        ("cat server/main.py", False),
        ("cd server && python run.py", False),
        ("cat ../../../server/secrets.json", True),
        ("cd ../../.. && cat server/secrets.json", True),
    ],
)
def test_commands_in_a_space_the_installed_app_keeps(
    tmp_path, command, refused
):
    space = tmp_path / ".northgtm-desktop" / ".northgtm" / "workspace"
    tags = build_tool_action_descriptor(
        action_id="installed-app",
        tool_name="shell_exec",
        toolkit_name="Terminal Toolkit",
        safety_class=ToolSafetyClass.UNSAFE_WRITE,
        arguments={"command": command},
        run_id="run-1",
        attempt_id="attempt-1",
        environment_spec_digest="e" * 64,
        idempotency_key=None,
        workspace_root=space / "one",
    ).risk_tags
    assert ("policy_control_plane" in tags) is refused


@pytest.mark.parametrize(
    "command",
    [
        "cat server/main.py",
        "ls ~/.northgtm-desktop",
        "cat ~/.northgtm-desktop/.northgtm/skills/one.md",
        "cd ~/.northgtm-desktop && cd ~/project && cat server/main.py",
    ],
)
def test_other_commands_are_not(tmp_path, command):
    assert "policy_control_plane" not in _tags(
        tmp_path, "shell_exec", "Terminal Toolkit", {"command": command}
    )
