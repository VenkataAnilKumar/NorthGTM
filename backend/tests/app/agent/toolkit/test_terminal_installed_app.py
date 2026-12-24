# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""In the installed app, a Task's environment sits on the app's own Python."""

import os
import subprocess
import sys

import pytest

from app.agent.toolkit.terminal_toolkit import TerminalToolkit

pytestmark = pytest.mark.skipif(
    sys.platform == "win32", reason="uses the POSIX environment layout"
)


def _toolkit(folder):
    toolkit = TerminalToolkit.__new__(TerminalToolkit)
    toolkit.api_task_id = "no-such-task"
    toolkit._agent_venv_dir = str(folder)
    return toolkit


def test_a_task_uses_the_apps_packages_and_keeps_its_own(
    monkeypatch, tmp_path
):
    base = os.path.realpath(sys.executable)
    monkeypatch.setenv("NORTHGTM_TERMINAL_PYTHON", base)
    toolkit = _toolkit(tmp_path)
    toolkit._setup_cloned_environment()

    environment = tmp_path / ".venv"
    assert toolkit.python_executable == str(environment / "bin" / "python")
    assert toolkit._cloned_env_ready is True
    config = (environment / "pyvenv.cfg").read_text()
    assert "include-system-site-packages = true" in config
    prefixes = subprocess.run(
        [
            toolkit.python_executable,
            "-c",
            "import sys; print(sys.prefix, sys.base_prefix)",
        ],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.split()
    assert prefixes[0] == str(environment)
    assert prefixes[1] != prefixes[0]


def test_a_missing_python_leaves_no_half_made_environment(
    monkeypatch, tmp_path
):
    broken = tmp_path / "python"
    broken.write_text("#!/bin/sh\nexit 3\n")
    broken.chmod(0o755)
    monkeypatch.setenv("NORTHGTM_TERMINAL_PYTHON", str(broken))
    toolkit = _toolkit(tmp_path / "task")
    toolkit._setup_cloned_environment()

    assert toolkit._cloned_env_ready is False
    assert not (tmp_path / "task" / ".venv").exists()
