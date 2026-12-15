# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Run mock tests with temporary user state and in-process network disabled.

Usage from backend: python -B tests/run_isolated.py --fast-test-mode <tests>
Use this only with unit/mock suites; subprocesses are not sandboxed here.
"""

import os
import socket
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch


def main() -> int:
    backend_root = Path(__file__).resolve().parents[1]
    os.chdir(backend_root)
    sys.path.insert(0, str(backend_root))
    sys.dont_write_bytecode = True
    original_expanduser = os.path.expanduser

    with tempfile.TemporaryDirectory(
        prefix="northgtm-mock-tests-"
    ) as temporary:
        state_root = Path(temporary)

        def isolated_expanduser(path):
            value = os.fspath(path)
            if isinstance(value, str) and (
                value == "~" or value.startswith("~/")
            ):
                return str(state_root) + value[1:]
            return original_expanduser(path)

        def deny_network(*args, **kwargs):
            raise AssertionError("Mock tests prohibit network connections")

        environment = {
            "LANGFUSE_ENABLED": "false",
            "PYTHON_DOTENV_DISABLED": "1",
            "CAMEL_LOGGING_DISABLED": "true",
            "CAMEL_MODEL_LOG_ENABLED": "false",
            "NORTHGTM_RUN_JOURNAL_PATH": str(state_root / "journal.sqlite3"),
            "CAMEL_LOG_DIR": str(state_root / "logs"),
            "file_save_path": str(state_root / "files"),
            "NORTHGTM_MODEL_CAPABILITY_CATALOG": str(
                backend_root / "app/workspace_config/model_capabilities.json"
            ),
        }
        with (
            patch.dict(os.environ, environment),
            patch("os.path.expanduser", isolated_expanduser),
            patch.object(Path, "home", return_value=state_root),
            patch.object(socket.socket, "connect", deny_network),
            patch.object(socket.socket, "connect_ex", deny_network),
            patch.object(socket, "create_connection", deny_network),
            patch.object(socket, "getaddrinfo", deny_network),
        ):
            import pytest

            return pytest.main(
                [*sys.argv[1:], "--basetemp", str(state_root / "pytest")]
            )


if __name__ == "__main__":
    raise SystemExit(main())
