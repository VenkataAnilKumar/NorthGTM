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


def stop_when_input_closes() -> None:
    # Windows makes everything that touches a pipe wait while it's being read:
    # libraries, and programs that inherit it. So nothing else gets this one.
    pipe = os.dup(0)
    os.dup2(os.open(os.devnull, os.O_RDONLY), 0)

    def wait() -> None:
        while os.read(pipe, 1024):
            pass
        signal.raise_signal(signal.SIGINT)

    threading.Thread(target=wait, daemon=True).start()


def migrate() -> None:
    from alembic.config import Config

    from alembic import command

    config = Config(str(SERVER_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(SERVER_DIR / "alembic"))
    command.upgrade(config, "head")


def serve(port: int) -> None:
    import uvicorn

    from main import api

    stop_when_input_closes()
    uvicorn.run(api, host="127.0.0.1", port=port, log_config=None, timeout_graceful_shutdown=2)


if __name__ == "__main__":
    os.chdir(SERVER_DIR)
    if sys.argv[1] == "migrate":
        migrate()
    else:
        serve(int(sys.argv[2]))
