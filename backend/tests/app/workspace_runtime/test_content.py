# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Immutable reads reject special files without waiting for a FIFO writer."""

import multiprocessing
import os
from pathlib import Path

import pytest

from app.workspace_runtime.content import ContentIntegrityError, ContentStore


@pytest.mark.skipif(os.name != "posix", reason="requires real POSIX FIFO")
@pytest.mark.parametrize("replace_during_open", [False, True])
def test_content_fifo_returns_typed_error_without_a_writer(
    tmp_path, replace_during_open
):
    store = ContentStore(tmp_path / "objects")
    revision = store.put_blob(b"immutable")
    path = store._path("objects", revision)

    def read():
        if replace_during_open:
            original = os.open
            replaced = False

            def swap_then_open(file, flags, *args, **kwargs):
                nonlocal replaced
                if not replaced and Path(file) == path:
                    path.unlink()
                    os.mkfifo(path)
                    replaced = True
                return original(file, flags, *args, **kwargs)

            os.open = swap_then_open
        else:
            path.unlink()
            os.mkfifo(path)
        with pytest.raises(ContentIntegrityError, match="not a regular file"):
            store.read_blob(revision)

    process = multiprocessing.get_context("fork").Process(target=read)
    process.start()
    try:
        process.join(timeout=5)
        assert not process.is_alive(), "content read waited for a FIFO writer"
        assert process.exitcode == 0
    finally:
        if process.is_alive():
            process.kill()
            process.join(timeout=5)
