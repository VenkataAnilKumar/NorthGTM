# ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

"""Start the real Brain as a subprocess and drive it over HTTP and SSE.

The Brain runs exactly as the desktop app starts it (``python -m uvicorn main:api``
with the Electron runtime flag and a local-control capability), but with a
throw-away HOME so nothing touches the developer's ``~/.northgtm``. Only the
model endpoint is scripted, through :mod:`fake_openai`.
"""

from __future__ import annotations

import json
import os
import socket
import subprocess
import sys
import threading
import time
import uuid
from collections.abc import Callable, Iterator
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import httpx

BACKEND_ROOT = Path(__file__).resolve().parents[2]
CAPABILITY = "e2e-local-capability"
CAPABILITY_HEADER = "X-NorthGTM-Local-Capability"

# Environment that would make the Brain read or reach outside the sandbox.
_SCRUBBED_ENV_PREFIXES = (
    "NORTHGTM_",
    "CAMEL_",
    "OPENAI_",
    "ANTHROPIC_",
    "GOOGLE_",
    "GEMINI_",
)


def _free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


@dataclass
class SseEvent:
    step: str
    data: Any


@dataclass
class ChatStream:
    """A live ``POST /chat`` stream read on a background thread."""

    events: list[SseEvent] = field(default_factory=list)
    status_code: int | None = None
    error: BaseException | None = None
    _lock: threading.Lock = field(default_factory=threading.Lock)
    _thread: threading.Thread | None = None
    _response: httpx.Response | None = None
    _closing: bool = False

    def steps(self) -> list[str]:
        with self._lock:
            return [event.step for event in self.events]

    def of(self, step: str) -> list[Any]:
        with self._lock:
            return [event.data for event in self.events if event.step == step]

    def wait_for(self, step: str, timeout: float = 60.0) -> Any:
        """Block until an event with this step arrives; return its data."""
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            found = self.of(step)
            if found:
                return found[0]
            if self.finished and not self.of(step):
                break
            time.sleep(0.05)
        raise AssertionError(
            f"no '{step}' event within {timeout}s; got steps {self.steps()}"
            + (f"; stream error: {self.error!r}" if self.error else "")
        )

    def wait_until(
        self,
        predicate: Callable[[list[SseEvent]], bool],
        timeout: float = 60.0,
    ) -> None:
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            with self._lock:
                if predicate(self.events):
                    return
            time.sleep(0.05)
        raise AssertionError(
            f"condition not met in {timeout}s: {self.steps()}"
        )

    @property
    def finished(self) -> bool:
        return self._thread is not None and not self._thread.is_alive()

    def close(self) -> None:
        """Hang up like a closed tab. The Brain keeps a Session's stream open
        after ``end`` so follow-ups can reuse it, so tests close it themselves."""
        self._closing = True
        if self._response is not None:
            try:
                self._response.close()
            except Exception:  # noqa: BLE001 - already closed
                pass

    def finish(self, timeout: float = 60.0) -> Any:
        """Wait for the run's ``end`` (or ``error``) event, then close."""
        deadline = time.monotonic() + timeout
        try:
            while time.monotonic() < deadline:
                for step in ("end", "error"):
                    found = self.of(step)
                    if found:
                        return found[0]
                if self.finished:
                    break
                time.sleep(0.05)
            raise AssertionError(
                f"run did not end within {timeout}s; got steps {self.steps()}"
                + (f"; stream error: {self.error!r}" if self.error else "")
            )
        finally:
            self.close()

    def join(self, timeout: float = 60.0) -> None:
        assert self._thread is not None
        self._thread.join(timeout)
        if self._thread.is_alive():
            raise AssertionError(
                f"chat stream did not finish in {timeout}s: {self.steps()}"
            )
        if self.error:
            raise self.error


def parse_sse(lines: Iterator[str]) -> Iterator[SseEvent]:
    for line in lines:
        if not line.startswith("data:"):
            continue
        payload = json.loads(line[5:].strip())
        if isinstance(payload, dict) and "step" in payload:
            yield SseEvent(payload["step"], payload.get("data"))
        else:
            yield SseEvent("raw", payload)


class Brain:
    """One real Brain process with an isolated HOME."""

    def __init__(self, root: Path, model_base_url: str) -> None:
        self.root = root
        self.home = root / "home"
        self.workspace = root / "workspace"
        self.home.mkdir(parents=True, exist_ok=True)
        self.workspace.mkdir(parents=True, exist_ok=True)
        self.model_base_url = model_base_url
        self.port = _free_port()
        self.base_url = f"http://127.0.0.1:{self.port}"
        self.log_path = root / "brain.log"
        self._process: subprocess.Popen[bytes] | None = None
        self.client = httpx.Client(
            base_url=self.base_url,
            headers={CAPABILITY_HEADER: CAPABILITY},
            timeout=30,
        )

    # -- lifecycle ---------------------------------------------------------
    def start(self) -> Brain:
        env = {
            key: value
            for key, value in os.environ.items()
            if not key.startswith(_SCRUBBED_ENV_PREFIXES)
        }
        env.update(
            HOME=str(self.home),
            USERPROFILE=str(self.home),
            NORTHGTM_BRAIN_PORT=str(self.port),
            NORTHGTM_BRAIN_HOST="127.0.0.1",
            NORTHGTM_RUNTIME="electron",
            NORTHGTM_LOCAL_CONTROL_CAPABILITY=CAPABILITY,
            PYTHONUNBUFFERED="1",
            NORTHGTM_AGENT_MAX_ITERATIONS="12",
            # The GTM fetch tool refuses loopback by default; the test pages
            # live on localhost.
            NORTHGTM_GTM_ALLOW_PRIVATE_FETCH="1",
            # The fake model is on loopback; never route it through a proxy.
            NO_PROXY="127.0.0.1,localhost",
            no_proxy="127.0.0.1,localhost",
        )
        log = self.log_path.open("ab")
        self._process = subprocess.Popen(
            # The same command the desktop app runs (electron/main/init.ts).
            [
                sys.executable,
                "-m",
                "uvicorn",
                "main:api",
                "--host",
                "127.0.0.1",
                "--port",
                str(self.port),
                "--loop",
                "asyncio",
            ],
            cwd=BACKEND_ROOT,
            env=env,
            stdout=log,
            stderr=subprocess.STDOUT,
        )
        deadline = time.monotonic() + 90
        while time.monotonic() < deadline:
            if self._process.poll() is not None:
                raise RuntimeError(f"Brain exited early:\n{self.log_tail()}")
            try:
                if (
                    httpx.get(f"{self.base_url}/health", timeout=1).status_code
                    == 200
                ):
                    return self
            except httpx.HTTPError:
                time.sleep(0.2)
        raise RuntimeError(f"Brain did not become healthy:\n{self.log_tail()}")

    def restart(self, *, kill: bool = False) -> Brain:
        """Stop the process and start a new one on the same HOME and port.

        ``kill=True`` is a crash (SIGKILL: no shutdown handlers run).
        """
        self._halt(kill=kill)
        self.client = httpx.Client(
            base_url=self.base_url,
            headers={CAPABILITY_HEADER: CAPABILITY},
            timeout=30,
        )
        return self.start()

    def stop(self) -> None:
        self._halt(kill=False)

    def _halt(self, *, kill: bool) -> None:
        self.client.close()
        process = self._process
        if process is None or process.poll() is not None:
            return
        if kill:
            process.kill()
            process.wait(timeout=10)
            return
        process.terminate()
        try:
            process.wait(timeout=20)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=10)

    def log_tail(self, lines: int = 60) -> str:
        if not self.log_path.exists():
            return ""
        return "\n".join(
            self.log_path.read_text(errors="replace").splitlines()[-lines:]
        )

    # -- requests ----------------------------------------------------------
    def chat_body(self, question: str, **overrides: Any) -> dict[str, Any]:
        suffix = uuid.uuid4().hex[:8]
        body: dict[str, Any] = {
            "task_id": f"task-{suffix}",
            "project_id": f"project-{suffix}",
            "question": question,
            "email": "e2e@example.test",
            "model_platform": "openai-compatible-model",
            "model_type": "scripted-model",
            "api_key": "sk-scripted",
            "api_url": self.model_base_url,
            "session_mode": "single-agent",
            "space_root_path": str(self.workspace),
        }
        body.update(overrides)
        return body

    def start_chat(self, body: dict[str, Any]) -> ChatStream:
        """POST /chat and read its SSE stream in the background."""
        stream = ChatStream()

        def read() -> None:
            try:
                with httpx.stream(
                    "POST",
                    f"{self.base_url}/chat",
                    json=body,
                    headers={CAPABILITY_HEADER: CAPABILITY},
                    timeout=httpx.Timeout(120, connect=10),
                ) as response:
                    stream._response = response
                    stream.status_code = response.status_code
                    if response.status_code != 200:
                        raise AssertionError(
                            f"POST /chat -> {response.status_code}: "
                            f"{response.read().decode()[:500]}"
                        )
                    for event in parse_sse(response.iter_lines()):
                        with stream._lock:
                            stream.events.append(event)
            except BaseException as exc:  # noqa: BLE001 - surfaced via join()
                if not stream._closing:
                    stream.error = exc

        stream._thread = threading.Thread(target=read, daemon=True)
        stream._thread.start()
        return stream

    def run_chat(
        self, question: str, **overrides: Any
    ) -> tuple[dict[str, Any], ChatStream]:
        body = self.chat_body(question, **overrides)
        stream = self.start_chat(body)
        stream.finish()
        return body, stream

    def get(self, path: str, **params: Any) -> httpx.Response:
        return self.client.get(path, params=params or None)

    def runs_for_project(self, project_id: str) -> list[dict[str, Any]]:
        response = self.get("/runs", project_id=project_id)
        assert response.status_code == 200, response.text
        payload = response.json()
        return payload["runs"] if isinstance(payload, dict) else payload

    # -- human control -----------------------------------------------------
    def decide(
        self,
        run_id: str,
        interaction: dict[str, Any],
        *,
        approve: bool = True,
        scope: str = "once",
    ) -> dict[str, Any]:
        """Answer an ``ask`` event the way the desktop approval card does."""
        response = self.client.post(
            f"/runs/{run_id}/interactions/{interaction['interaction_id']}/decisions",
            json={
                "decision_request_id": f"decision-{uuid.uuid4().hex[:10]}",
                "decision": {
                    "decision": "approved" if approve else "rejected",
                    "scope": scope,
                },
                "expected_version": interaction.get("version", 0),
                "action_digest": interaction.get("action_digest"),
                "actor_type": "user",
                "source": "desktop",
                "continue_active_attempt": True,
            },
        )
        assert response.status_code == 200, response.text
        return response.json()

    def confirm_plan(
        self, project_id: str, sub_tasks: list[dict[str, Any]]
    ) -> None:
        """Approve the proposed plan like the Start button: PUT then start."""
        tasks = [
            {"id": item["id"], "content": item["content"]}
            for item in sub_tasks
        ]
        put = self.client.put(f"/task/{project_id}", json={"task": tasks})
        assert put.status_code == 201, put.text
        start = self.client.post(f"/task/{project_id}/start", json={})
        assert start.status_code == 201, start.text

    def new_workspace(self, name: str) -> Path:
        path = self.workspace / name
        path.mkdir(parents=True, exist_ok=True)
        return path

    def auto_approve(
        self, stream: ChatStream, run_id: str, *, approve: bool = True
    ) -> threading.Event:
        """Answer every approval card on ``stream`` until the returned event is set."""
        stop = threading.Event()

        def pump() -> None:
            seen = 0
            while not stop.is_set():
                asks = stream.of("ask")
                for interaction in asks[seen:]:
                    self.decide(run_id, interaction, approve=approve)
                seen = len(asks)
                time.sleep(0.05)

        threading.Thread(target=pump, daemon=True).start()
        return stop

    # -- durable run record ------------------------------------------------
    TERMINAL_RUN_EVENTS = frozenset(
        {"run.completed", "run.failed", "run.cancelled", "run.interrupted"}
    )

    def run_events(self, run_id: str) -> list[dict[str, Any]]:
        """Committed events from the durable journal (what a reload reads)."""
        response = self.get(f"/runs/{run_id}/events", limit=5000)
        assert response.status_code == 200, response.text
        return response.json()["events"]

    def replay(
        self, run_id: str, *, after_sequence: int = 0, timeout: float = 20.0
    ) -> list[dict[str, Any]]:
        """Read ``/runs/{id}/stream`` until the Run's terminal event arrives.

        The stream stays open after a Run ends (it is a live tail), so stop
        at the terminal event instead of waiting for the server to hang up.
        """
        events: list[dict[str, Any]] = []
        done = threading.Event()

        def read() -> None:
            try:
                with httpx.stream(
                    "GET",
                    f"{self.base_url}/runs/{run_id}/stream",
                    params={"after_sequence": after_sequence},
                    headers={CAPABILITY_HEADER: CAPABILITY},
                    timeout=httpx.Timeout(timeout, connect=10),
                ) as response:
                    assert response.status_code == 200, response.status_code
                    for line in response.iter_lines():
                        if not line.startswith("data:"):
                            continue
                        event = json.loads(line[5:].strip())
                        events.append(event)
                        if event.get("event_type") in self.TERMINAL_RUN_EVENTS:
                            break
            finally:
                done.set()

        threading.Thread(target=read, daemon=True).start()
        assert done.wait(timeout), f"replay of {run_id} never reached its end"
        return events
