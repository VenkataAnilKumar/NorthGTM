# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""CamelRunner against a local OpenAI-compatible stub server (no network)."""

import json
import os
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest
from pydantic import BaseModel

if os.environ.get("NORTHGTM_REQUIRE_CAMEL"):
    import camel  # noqa: F401  (fail, do not skip, when the extra is missing)
else:
    pytest.importorskip("camel")

from camel.models import ModelFactory  # noqa: E402
from camel.toolkits import FunctionTool  # noqa: E402
from camel.types import ModelPlatformType  # noqa: E402

from northgtm_engine import AgentSpec, EngineError  # noqa: E402
from northgtm_engine.camel_adapter import CamelRunner  # noqa: E402


class Brief(BaseModel):
    company: str
    signals: list[str]


class _Server:
    """Replays queued chat-completion replies; records requests."""

    def __init__(self) -> None:
        self.replies: list[dict] = []
        self.requests: list[dict] = []
        outer = self

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):  # noqa: N802
                body = self.rfile.read(int(self.headers["Content-Length"]))
                outer.requests.append(json.loads(body))
                # CAMEL retries invalid structured output: repeat the last reply.
                message = dict(
                    outer.replies.pop(0) if len(outer.replies) > 1 else outer.replies[0]
                )
                finish = message.pop("finish_reason", "stop")
                payload = json.dumps(
                    {
                        "id": "chatcmpl-1",
                        "object": "chat.completion",
                        "created": 0,
                        "model": "stub",
                        "choices": [
                            {"index": 0, "message": message, "finish_reason": finish}
                        ],
                        "usage": {
                            "prompt_tokens": 11,
                            "completion_tokens": 7,
                            "total_tokens": 18,
                        },
                    }
                ).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)

            def log_message(self, *args):
                pass

        self.httpd = HTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.httpd.server_port}/v1"
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def close(self) -> None:
        self.httpd.shutdown()


@pytest.fixture
def server():
    s = _Server()
    yield s
    s.close()


def _model(url: str):
    return ModelFactory.create(
        model_platform=ModelPlatformType.OPENAI_COMPATIBLE_MODEL,
        model_type="scripted-model",
        api_key="sk-test",
        url=url,
    )


SPEC = AgentSpec(name="researcher", version="1", instructions="Research the account.")


async def test_returns_validated_output_and_usage(server):
    server.replies.append(
        {
            "role": "assistant",
            "content": json.dumps(
                {"company": "Ledgerline", "signals": ["6 SDR roles"]}
            ),
        }
    )
    runner = CamelRunner(lambda spec: _model(server.url))
    result = await runner.run(SPEC, "Research Ledgerline", Brief)

    assert result.output == Brief(company="Ledgerline", signals=["6 SDR roles"])
    assert result.agent == "researcher" and result.agent_version == "1"
    assert (result.usage.input_tokens, result.usage.output_tokens) == (11, 7)
    system = server.requests[0]["messages"][0]
    assert system["role"] == "system" and "Research the account." in str(
        system["content"]
    )


async def test_invalid_output_raises_engine_error(server):
    server.replies.append({"role": "assistant", "content": '{"company": 3}'})
    runner = CamelRunner(lambda spec: _model(server.url))
    with pytest.raises(EngineError, match="not a valid Brief") as raised:
        await runner.run(SPEC, "x", Brief)
    # The reason names the field, never the value the model returned.
    assert "company: Input should be a valid string" in str(raised.value)
    assert "input_value" not in str(raised.value)


async def test_tool_call_runs_the_registered_tool(server):
    calls: list[str] = []

    def lookup_company(name: str) -> str:
        """Look up a company by name.

        Args:
            name (str): Company name.
        """
        calls.append(name)
        return "6 SDR roles open"

    server.replies.extend(
        [
            {
                "role": "assistant",
                "content": None,
                "tool_calls": [
                    {
                        "id": "call_1",
                        "type": "function",
                        "function": {
                            "name": "lookup_company",
                            "arguments": json.dumps({"name": "Ledgerline"}),
                        },
                    }
                ],
            },
            {
                "role": "assistant",
                "content": json.dumps(
                    {"company": "Ledgerline", "signals": ["6 SDR roles open"]}
                ),
            },
        ]
    )
    spec = SPEC.model_copy(update={"tools": ["lookup_company"]})
    runner = CamelRunner(
        lambda s: _model(server.url),
        tools={"lookup_company": FunctionTool(lookup_company)},
    )
    result = await runner.run(spec, "Research Ledgerline", Brief)

    assert calls == ["Ledgerline"]
    assert result.output.signals == ["6 SDR roles open"]


async def test_unregistered_tool_is_an_engine_error(server):
    spec = SPEC.model_copy(update={"tools": ["missing"]})
    runner = CamelRunner(lambda s: _model(server.url))
    with pytest.raises(EngineError, match="not registered: missing"):
        await runner.run(spec, "x", Brief)


async def test_framework_failure_becomes_engine_error():
    runner = CamelRunner(lambda s: _model("http://127.0.0.1:9/v1"))
    with pytest.raises(EngineError, match="failed"):
        await runner.run(SPEC, "x", Brief)


async def test_fenced_json_is_unwrapped(server):
    server.replies.append(
        {
            "role": "assistant",
            "content": '```json\n{"company": "Ledgerline", "signals": []}\n```',
        }
    )
    runner = CamelRunner(lambda s: _model(server.url))
    result = await runner.run(SPEC, "x", Brief)
    assert result.output.company == "Ledgerline"


async def test_empty_answer_is_a_clear_engine_error(server):
    server.replies.append({"role": "assistant", "content": ""})
    runner = CamelRunner(lambda s: _model(server.url))
    with pytest.raises(EngineError, match="produced no answer"):
        await runner.run(SPEC, "x", Brief)


def _lookup_tool(calls: list[str]) -> FunctionTool:
    def lookup_company(name: str) -> str:
        """Look up a company by name.

        Args:
            name (str): Company name.
        """
        calls.append(name)
        return "6 SDR roles open"

    return FunctionTool(lookup_company)


async def test_agent_without_tools_asks_for_structured_output(server):
    server.replies.append(
        {"role": "assistant", "content": '{"company": "Ledgerline", "signals": []}'}
    )
    runner = CamelRunner(lambda s: _model(server.url))
    await runner.run(SPEC, "x", Brief)
    assert "response_format" in server.requests[0]


async def test_tool_turn_sends_no_response_format(server):
    # Ollama and other llama.cpp servers constrain the whole reply to a
    # response_format schema, which rules out tool calls: the tool turn asks
    # for JSON in the prompt instead.
    server.replies.append(
        {"role": "assistant", "content": '{"company": "Ledgerline", "signals": []}'}
    )
    spec = SPEC.model_copy(update={"tools": ["lookup_company"]})
    runner = CamelRunner(
        lambda s: _model(server.url), tools={"lookup_company": _lookup_tool([])}
    )
    result = await runner.run(spec, "Research Ledgerline", Brief)

    assert result.output.company == "Ledgerline"
    assert len(server.requests) == 1
    request = server.requests[0]
    assert "response_format" not in request and request["tools"]
    assert '"signals"' in str(request["messages"][-1]["content"])


async def test_tool_turn_answer_that_is_not_valid_gets_one_formatting_call(server):
    server.replies.extend(
        [
            {"role": "assistant", "content": "Ledgerline has 6 SDR roles open."},
            {
                "role": "assistant",
                "content": '{"company": "Ledgerline", "signals": ["6 SDR roles"]}',
            },
        ]
    )
    spec = SPEC.model_copy(update={"tools": ["lookup_company"]})
    runner = CamelRunner(
        lambda s: _model(server.url), tools={"lookup_company": _lookup_tool([])}
    )
    result = await runner.run(spec, "Research Ledgerline", Brief)

    assert result.output.signals == ["6 SDR roles"]
    assert len(server.requests) == 2
    assert "response_format" not in server.requests[0]
    assert "response_format" in server.requests[1]
    assert (result.usage.input_tokens, result.usage.output_tokens) == (22, 14)


async def test_schema_already_in_the_prompt_is_not_sent_twice(server):
    server.replies.append(
        {"role": "assistant", "content": '{"company": "Ledgerline", "signals": []}'}
    )
    spec = SPEC.model_copy(update={"tools": ["lookup_company"]})
    runner = CamelRunner(
        lambda s: _model(server.url), tools={"lookup_company": _lookup_tool([])}
    )
    schema = json.dumps(Brief.model_json_schema())
    await runner.run(spec, f"Research Ledgerline. Schema: {schema}", Brief)

    sent = str(server.requests[0]["messages"][-1]["content"])
    assert sent.count(schema) == 1
    assert "matches the JSON schema above" in sent


async def test_a_length_stop_is_retried_once_without_response_format(server):
    # A small local model constrained to the schema can run into its token
    # cap; the retry asks for the JSON in the prompt only.
    server.replies.extend(
        [
            {
                "role": "assistant",
                "content": '{"company": "Led',
                "finish_reason": "length",
            },
            {
                "role": "assistant",
                "content": '{"company": "Ledgerline", "signals": []}',
            },
        ]
    )
    runner = CamelRunner(lambda spec: _model(server.url))
    result = await runner.run(SPEC, "Research Ledgerline", Brief)
    assert result.output == Brief(company="Ledgerline", signals=[])
    assert "response_format" in server.requests[0]
    retry = server.requests[-1]
    assert "response_format" not in retry
    assert "JSON schema" in str(retry["messages"][-1]["content"])


async def test_a_second_length_stop_is_an_engine_error(server):
    server.replies.append(
        {"role": "assistant", "content": '{"company": "Led', "finish_reason": "length"}
    )
    runner = CamelRunner(lambda spec: _model(server.url))
    with pytest.raises(EngineError):
        await runner.run(SPEC, "x", Brief)


async def test_a_length_stop_in_the_formatting_call_is_retried_once(server):
    # Research with tools: the formatting call is constrained to the schema
    # and can run into the token cap, like a structured step.
    server.replies.extend(
        [
            {"role": "assistant", "content": "Ledgerline has 6 SDR roles open."},
            {
                "role": "assistant",
                "content": '{"company": "Led',
                "finish_reason": "length",
            },
            {
                "role": "assistant",
                "content": '{"company": "Ledgerline", "signals": ["6 SDR roles"]}',
            },
        ]
    )
    spec = SPEC.model_copy(update={"tools": ["lookup_company"]})
    runner = CamelRunner(
        lambda s: _model(server.url), tools={"lookup_company": _lookup_tool([])}
    )
    result = await runner.run(spec, "Research Ledgerline", Brief)

    assert result.output.signals == ["6 SDR roles"]
    assert "response_format" in server.requests[1]
    retry = server.requests[-1]
    assert "response_format" not in retry
    assert "JSON schema" in str(retry["messages"][-1]["content"])
    # The retry keeps the conversation, so the model still sees what it found.
    assert "6 SDR roles open" in str(retry["messages"])


async def test_a_second_length_stop_in_the_formatting_call_is_an_error(server):
    server.replies.extend(
        [
            {"role": "assistant", "content": "Ledgerline has 6 SDR roles open."},
            {
                "role": "assistant",
                "content": '{"company": "Led',
                "finish_reason": "length",
            },
            {
                "role": "assistant",
                "content": '{"company": "Led',
                "finish_reason": "length",
            },
        ]
    )
    spec = SPEC.model_copy(update={"tools": ["lookup_company"]})
    runner = CamelRunner(
        lambda s: _model(server.url), tools={"lookup_company": _lookup_tool([])}
    )
    with pytest.raises(EngineError):
        await runner.run(spec, "Research Ledgerline", Brief)
