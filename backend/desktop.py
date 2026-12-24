# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Entry point of the installed app's Brain.

The app holds the other end of standard input. When it closes, because the app
asks the Brain to stop or because the app itself died, the Brain stops.
"""

import os
import signal
import sys
import threading
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
SOURCE_DIR = BACKEND_DIR.parent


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


if __name__ == "__main__":
    os.chdir(BACKEND_DIR)
    # `libs` is linked into the environment from source; here it's beside it.
    sys.path[1:1] = [
        str(folder) for folder in (SOURCE_DIR / "libs").glob("*/src")
    ]
    from main import run_standalone

    stop_when_input_closes()
    run_standalone()
