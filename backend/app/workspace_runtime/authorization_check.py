# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Fresh blocking authority checks whose threads cannot outlive their caller."""

import asyncio


async def run_authorization_check(function, /, *args):
    # Keep the concrete worker through repeated cancellation. A cancelled
    # to_thread waiter alone does not prove that its journal reader has stopped.
    task = asyncio.create_task(asyncio.to_thread(function, *args))
    cancelled = None
    while not task.done():
        try:
            await asyncio.shield(task)
        except asyncio.CancelledError as error:
            cancelled = error
        except BaseException:
            break  # Retrieve the worker's outcome below, including exceptions.
    try:
        result = task.result()
    finally:
        if cancelled is not None:
            raise cancelled
    return result
