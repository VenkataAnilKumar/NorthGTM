# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Entry point of the installed app: `desktop.py migrate` or `desktop.py serve <port>`.

The app holds the other end of standard input. When it closes, because the app
asks the server to stop or because the app itself died, the server stops.
"""

import os
import signal
import sys
import threading
from pathlib import Path

SERVER_DIR = Path(__file__).parent


def _stop_when_input_closes() -> None:
    # Not `sys.stdin`: its lock, held while waiting, aborts Python's own exit.
    while os.read(0, 1024):
        pass
    signal.raise_signal(signal.SIGINT)


def migrate() -> None:
    from alembic.config import Config

    from alembic import command

    config = Config(str(SERVER_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(SERVER_DIR / "alembic"))
    command.upgrade(config, "head")


def serve(port: int) -> None:
    import uvicorn

    from main import api

    threading.Thread(target=_stop_when_input_closes, daemon=True).start()
    uvicorn.run(api, host="127.0.0.1", port=port, log_config=None, timeout_graceful_shutdown=2)


if __name__ == "__main__":
    os.chdir(SERVER_DIR)
    if sys.argv[1] == "migrate":
        migrate()
    else:
        serve(int(sys.argv[2]))
