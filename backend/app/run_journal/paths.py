# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Filesystem locations owned by the Desktop RunJournal."""

from pathlib import Path

from app.utils.data_home import data_home


def default_run_journal_path() -> Path:
    """Return the default database path without touching the filesystem."""

    return data_home() / ".northgtm" / "run-journal.sqlite3"
