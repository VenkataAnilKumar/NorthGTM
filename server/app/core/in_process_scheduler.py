# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Runs the Celery Beat jobs in a thread, for the installed app, which has no Celery."""

import logging
import threading
from collections.abc import Callable
from datetime import UTC, datetime

from app.core.environment import env

logger = logging.getLogger("server_in_process_scheduler")

INTERVAL_SECONDS = 60.0


def enabled() -> bool:
    return env("IN_PROCESS_SCHEDULER", "") == "1"


class InProcessScheduler:
    def __init__(self, jobs: list[Callable[[], None]], interval_seconds: float = INTERVAL_SECONDS):
        self._jobs = jobs
        self._interval = interval_seconds
        self._stop = threading.Event()
        self._thread = threading.Thread(target=self._loop, name="scheduler", daemon=True)
        self.last_pass_at: datetime | None = None

    def start(self) -> None:
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()

    def is_running(self) -> bool:
        return self._thread.is_alive()

    def _loop(self) -> None:
        while True:
            for job in self._jobs:
                try:
                    job()
                except Exception:
                    logger.exception("Scheduled job failed; it runs again on the next pass")
            self.last_pass_at = datetime.now(UTC)
            if self._stop.wait(self._interval):
                return


scheduler: InProcessScheduler | None = None


def start() -> InProcessScheduler:
    global scheduler
    from app.domains.trigger.service.trigger_schedule_task import check_execution_timeouts, poll_trigger_schedules

    scheduler = InProcessScheduler([poll_trigger_schedules, check_execution_timeouts])
    scheduler.start()
    return scheduler
