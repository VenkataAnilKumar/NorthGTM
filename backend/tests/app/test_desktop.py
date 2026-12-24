# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

import signal
import subprocess
import sys
from pathlib import Path

DESKTOP = Path(__file__).parents[2] / "desktop.py"

# The child ends only if it didn't inherit the pipe this test holds open.
PROGRAM = """
import runpy, subprocess, sys, time
runpy.run_path(sys.argv[1])["stop_when_input_closes"]()
subprocess.run([sys.executable, "-c", "input()"], stderr=subprocess.DEVNULL)
print("child ended", flush=True)
for _ in range(200):  # uvicorn wakes this often too
    time.sleep(0.1)
"""


def test_only_the_app_closing_its_pipe_stops_the_program():
    with subprocess.Popen(
        [sys.executable, "-c", PROGRAM, str(DESKTOP)],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    ) as program:
        assert program.stdout.readline() == "child ended\n"
        assert program.poll() is None
        program.stdin.close()
        assert program.wait(10) in (-signal.SIGINT, 130)
