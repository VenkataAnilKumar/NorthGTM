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

"""A scripted, OpenAI-compatible ``/v1/chat/completions`` server for tests.

It runs on a real localhost socket in a background thread, so the Brain under
test makes ordinary HTTP calls and no code is mocked on the model side.
Responses come from routing rules (see ``FakeOpenAI.when``), and every request is recorded so tests can assert on what the Brain sent.
"""

from __future__ import annotations

import asyncio
import json
import socket
import threading
import time
import uuid
from collections.abc import Callable
from dataclasses import dataclass, field, replace
from typing import Any

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, StreamingResponse


@dataclass
class ToolCall:
    name: str
    arguments: dict[str, Any]
    id: str = field(default_factory=lambda: f"call_{uuid.uuid4().hex[:12]}")


@dataclass
class Reply:
    """One scripted model turn: text, tool calls, or both."""

    content: str | None = None
    tool_calls: list[ToolCall] = field(default_factory=list)
    # Block the response until this event is set (to hold a run "mid-flight").
    gate: threading.Event | None = None
    # Seconds to wait before answering.
    delay: float = 0.0


def say(text: str, **kwargs: Any) -> Reply:
    return Reply(content=text, **kwargs)


def json_block(payload: Any) -> Reply:
    """A reply holding one fenced JSON block, the shape workforce agents parse."""
    return say("```json\n" + json.dumps(payload) + "\n```")


def call(name: str, **arguments: Any) -> Reply:
    return Reply(tool_calls=[ToolCall(name, arguments)])


@dataclass
class _Rule:
    match: Callable[[dict[str, Any]], bool]
    replies: list[Reply]
    fallback: Reply
    respond: Callable[[dict[str, Any]], Reply] | None = None


def tool_names(body: dict[str, Any]) -> list[str]:
    return [tool["function"]["name"] for tool in body.get("tools") or []]


def has_tool(name: str) -> Callable[[dict[str, Any]], bool]:
    """Match requests from an agent that was given the tool ``name``."""
    return lambda body: name in tool_names(body)


def no_tools(body: dict[str, Any]) -> bool:
    return not body.get("tools")


def system_contains(text: str) -> Callable[[dict[str, Any]], bool]:
    def match(body: dict[str, Any]) -> bool:
        first = next(iter(body.get("messages") or []), {})
        return first.get("role") == "system" and text in str(
            first.get("content")
        )

    return match


class FakeOpenAI:
    """Local OpenAI-compatible server. Use as a context manager."""

    def __init__(self) -> None:
        self.requests: list[dict[str, Any]] = []
        self.rules: list[_Rule] = []
        # Requests no rule claimed (answered with a bland default).
        self.unmatched: list[dict[str, Any]] = []
        self._lock = threading.Lock()
        self._server: uvicorn.Server | None = None
        self._thread: threading.Thread | None = None
        self.port = 0
        self.app = self._build_app()

    @property
    def base_url(self) -> str:
        return f"http://127.0.0.1:{self.port}/v1"

    def script(
        self, replies: list[Reply], *, then: Reply | None = None
    ) -> None:
        """Answer every request in order (single-agent, no other callers)."""
        self.rules = []
        self.when(lambda body: True, replies, then=then)

    def when(
        self,
        match: Callable[[dict[str, Any]], bool],
        replies: list[Reply],
        *,
        then: Reply | None = None,
    ) -> None:
        """Route requests matching ``match`` to their own ordered replies.

        One Brain run makes requests from several agents at once (the agent
        itself, a task summariser, workers), so tests route by what the
        request looks like instead of by arrival order. First matching rule
        wins; unmatched requests get a short text reply.
        """
        self.rules.append(_Rule(match, list(replies), then or say("Done.")))

    def respond(
        self,
        match: Callable[[dict[str, Any]], bool],
        responder: Callable[[dict[str, Any]], Reply],
    ) -> None:
        """Compute the reply from the request itself (for multi-step agents)."""
        self.rules.append(_Rule(match, [], say("Done."), responder))

    def reset(self) -> None:
        """Forget rules and recorded requests between tests."""
        with self._lock:
            self.rules = []
            self.requests = []
            self.unmatched = []

    def _next_reply(self, body: dict[str, Any]) -> Reply:
        with self._lock:
            for rule in self.rules:
                if rule.match(body):
                    if rule.respond is not None:
                        return rule.respond(body)
                    if rule.replies:
                        return rule.replies.pop(0)
                    # The fallback repeats; each repeat needs fresh call ids.
                    return replace(
                        rule.fallback,
                        tool_calls=[
                            replace(tc, id=f"call_{uuid.uuid4().hex[:12]}")
                            for tc in rule.fallback.tool_calls
                        ],
                    )
        self.unmatched.append(body)
        return say("Done.")

    def _build_app(self) -> FastAPI:
        app = FastAPI()

        @app.get("/v1/models")
        async def models() -> dict[str, Any]:
            return {
                "object": "list",
                "data": [{"id": "scripted", "object": "model"}],
            }

        @app.post("/v1/chat/completions")
        async def completions(request: Request):
            body = await request.json()
            with self._lock:
                self.requests.append(body)
            reply = self._next_reply(body)
            if reply.delay:
                await asyncio.sleep(reply.delay)
            if reply.gate is not None:
                while not reply.gate.is_set():
                    await asyncio.sleep(0.02)
            if body.get("stream"):
                return StreamingResponse(
                    self._stream(body, reply), media_type="text/event-stream"
                )
            return JSONResponse(self._completion(body, reply))

        return app

    @staticmethod
    def _message(reply: Reply) -> dict[str, Any]:
        message: dict[str, Any] = {
            "role": "assistant",
            "content": reply.content,
        }
        if reply.tool_calls:
            message["tool_calls"] = [
                {
                    "id": item.id,
                    "type": "function",
                    "function": {
                        "name": item.name,
                        "arguments": json.dumps(item.arguments),
                    },
                }
                for item in reply.tool_calls
            ]
        return message

    def _completion(
        self, body: dict[str, Any], reply: Reply
    ) -> dict[str, Any]:
        finish = "tool_calls" if reply.tool_calls else "stop"
        return {
            "id": f"chatcmpl-{uuid.uuid4().hex[:12]}",
            "object": "chat.completion",
            "created": int(time.time()),
            "model": body.get("model", "scripted"),
            "choices": [
                {
                    "index": 0,
                    "message": self._message(reply),
                    "finish_reason": finish,
                }
            ],
            "usage": {
                "prompt_tokens": 10,
                "completion_tokens": 5,
                "total_tokens": 15,
            },
        }

    async def _stream(self, body: dict[str, Any], reply: Reply):
        base = {
            "id": f"chatcmpl-{uuid.uuid4().hex[:12]}",
            "object": "chat.completion.chunk",
            "created": int(time.time()),
            "model": body.get("model", "scripted"),
        }

        def chunk(delta: dict[str, Any], finish: str | None = None) -> str:
            payload = {
                **base,
                "choices": [
                    {"index": 0, "delta": delta, "finish_reason": finish}
                ],
            }
            return f"data: {json.dumps(payload)}\n\n"

        yield chunk({"role": "assistant", "content": ""})
        if reply.content:
            midpoint = max(1, len(reply.content) // 2)
            yield chunk({"content": reply.content[:midpoint]})
            yield chunk({"content": reply.content[midpoint:]})
        for position, item in enumerate(reply.tool_calls):
            yield chunk(
                {
                    "tool_calls": [
                        {
                            "index": position,
                            "id": item.id,
                            "type": "function",
                            "function": {
                                "name": item.name,
                                "arguments": json.dumps(item.arguments),
                            },
                        }
                    ]
                }
            )
        yield chunk({}, "tool_calls" if reply.tool_calls else "stop")
        if (body.get("stream_options") or {}).get("include_usage"):
            usage = {
                **base,
                "choices": [],
                "usage": {
                    "prompt_tokens": 10,
                    "completion_tokens": 5,
                    "total_tokens": 15,
                },
            }
            yield f"data: {json.dumps(usage)}\n\n"
        yield "data: [DONE]\n\n"

    def __enter__(self) -> FakeOpenAI:
        sock = socket.socket()
        sock.bind(("127.0.0.1", 0))
        self.port = sock.getsockname()[1]
        config = uvicorn.Config(self.app, log_level="warning")
        self._server = uvicorn.Server(config)
        self._thread = threading.Thread(
            target=lambda: asyncio.run(self._server.serve(sockets=[sock])),
            daemon=True,
        )
        self._thread.start()
        deadline = time.time() + 10
        while not self._server.started and time.time() < deadline:
            time.sleep(0.02)
        if not self._server.started:
            raise RuntimeError("fake model server did not start")
        return self

    def __exit__(self, *exc: object) -> None:
        if self._server is not None:
            self._server.should_exit = True
        if self._thread is not None:
            self._thread.join(timeout=10)


def last_user_text(body: dict[str, Any]) -> str:
    for message in reversed(body.get("messages") or []):
        if message.get("role") == "user":
            return str(message.get("content"))
    return ""


def has_tool_result(body: dict[str, Any]) -> bool:
    """True once the agent has received at least one tool result."""
    return any(m.get("role") == "tool" for m in body.get("messages") or [])
