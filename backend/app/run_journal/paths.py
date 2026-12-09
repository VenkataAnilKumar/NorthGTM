# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Filesystem locations owned by the Desktop RunJournal."""

from pathlib import Path


def default_run_journal_path() -> Path:
    """Return the default database path without touching the filesystem."""

    return Path.home() / ".northgtm" / "run-journal.sqlite3"
