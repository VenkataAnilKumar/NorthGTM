"""The installed app's Brain keeps everything in the folder the app gives it."""

import json
import os
import re
import subprocess
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[3]

RESOLVE = """
import json
from app.agent.toolkit.google_calendar_toolkit import GoogleCalendarToolkit
from app.agent.toolkit.linkedin_toolkit import LinkedInToolkit
from app.agent.toolkit.terminal_toolkit import get_terminal_base_venv_path
from app.component import environment
from app.component.command import bun
from app.controller import file_controller
from app.gtm.service import default_db_path
from app.memory.paths import memory_root
from app.run_journal.paths import default_run_journal_path
from app.service import mcp_config, skill_config_service, skill_service
from app.utils.workspace_paths import get_northgtm_root, get_workspace_root
print(json.dumps([str(p) for p in (
    GoogleCalendarToolkit._build_canonical_token_path(),
    LinkedInToolkit._build_canonical_token_path(),
    get_terminal_base_venv_path(), environment.default_env_path, bun(),
    file_controller._get_northgtm_root(), file_controller.WORKSPACE_ROOT,
    default_db_path(), memory_root(), default_run_journal_path(),
    mcp_config.MCP_CONFIG_DIR, skill_config_service.NORTHGTM_ROOT,
    skill_service.SKILLS_ROOT, get_northgtm_root(), get_workspace_root(),
)]))
"""


def test_every_brain_path_is_in_the_given_folder(tmp_path):
    home, data = tmp_path / "home", tmp_path / "data"
    home.mkdir()
    data.mkdir()
    env = {
        **os.environ,
        "HOME": str(home),
        "USERPROFILE": str(home),
        "NORTHGTM_DATA_HOME": str(data),
    }
    result = subprocess.run(
        [sys.executable, "-c", RESOLVE],
        cwd=BACKEND,
        env=env,
        capture_output=True,
        text=True,
        check=True,
    )
    paths = json.loads(result.stdout.splitlines()[-1])
    assert [p for p in paths if not Path(p).is_relative_to(data)] == []
    assert not (home / ".northgtm").exists()
    assert not (home / "northgtm").exists()


def test_no_module_names_the_home_folder_itself():
    """A new path has to go through data_home(), or the installed app would
    read or change the source version's data."""
    literal = re.compile(
        r"""home\(\)[^\n]*/\s*["']\.?northgtm["']"""
        r"""|["']~/\.?northgtm[/"']"""
        r"""|expanduser\(["']~["']\),\s*["']\.?northgtm["']"""
    )
    offenders = []
    for path in [BACKEND / "main.py", *(BACKEND / "app").rglob("*.py")]:
        source = path.read_text(encoding="utf-8")
        for match in literal.finditer(source):
            if not match.group().startswith("home()") or (
                "data_" not in source[match.start() - 5 : match.start()]
            ):
                offenders.append(f"{path.relative_to(BACKEND)}: {match[0]}")
    assert offenders == []
