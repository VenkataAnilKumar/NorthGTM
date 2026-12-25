"""Where NorthGTM keeps its `.northgtm` and `northgtm` folders."""

import os
from pathlib import Path

INSTALLED_APP_FOLDER_NAMES = ("server", "backups", "run")


def is_installed_app() -> bool:
    return bool(os.environ.get("NORTHGTM_DATA_HOME", ""))


def data_home() -> Path:
    """The installed app sets its own folder; from source it's the home folder."""
    if is_installed_app():
        return Path(os.environ["NORTHGTM_DATA_HOME"])
    return Path.home()


def default_workspace_root() -> str:
    return str(data_home() / ".northgtm" / "workspace")


def installed_app_folders() -> tuple[Path, ...]:
    """The installed app's database, backups and process records."""
    if not is_installed_app():
        return ()
    root = data_home().resolve()
    return tuple(root / name for name in INSTALLED_APP_FOLDER_NAMES)
