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
# ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

"""Account Sessions: Ask me first, and no message sent without a person."""

from __future__ import annotations

import asyncio
import importlib
from pathlib import Path

import pytest
from camel.agents._types import ToolCallRequest
from camel.toolkits import FunctionTool

import app.gtm.session_links as session_links
import app.permission_policy.runtime as permission_runtime
from app.agent.listen_chat_agent import ListenChatAgent
from app.gtm.session_links import CreateSessionLinkRequest, SessionLinkStore
from app.permission_policy import (
    PRESET_PROFILES,
    PermissionPolicyEngine,
    PermissionProfileName,
    PolicyEffect,
    PolicyRule,
    build_tool_action_descriptor,
)
from app.permission_policy.account_session import (
    ACCOUNT_SESSION_SEND_TAG,
    ACCOUNT_SESSION_TAG,
    SEND_CAPABLE_TOOL_NAMES,
    is_send_capable_tool,
)
from app.run_context import RunContext, run_context_scope
from app.run_journal import SQLiteRunJournal
from app.run_policy import ToolSafetyClass
from app.run_runtime import runtime as run_runtime, tool_checkpoint
from app.run_runtime.task_lock import Action, TaskLock

FULL_ACCESS = PRESET_PROFILES[PermissionProfileName.FULL_ACCESS]
AUTO_REVIEWER = PRESET_PROFILES[PermissionProfileName.AUTO_REVIEWER]
READ_ONLY = PRESET_PROFILES[PermissionProfileName.READ_ONLY]


def _descriptor(
    tool_name: str,
    *,
    account_session: bool,
    toolkit_name: str = "Google Gmail MCP Toolkit",
    safety_class: ToolSafetyClass = ToolSafetyClass.UNSAFE_WRITE,
    arguments: dict | None = None,
):
    return build_tool_action_descriptor(
        action_id="call-1",
        tool_name=tool_name,
        toolkit_name=toolkit_name,
        safety_class=safety_class,
        arguments=arguments
        if arguments is not None
        else {"to": "a@b.example"},
        run_id="run-1",
        attempt_id="attempt-1",
        environment_spec_digest="e" * 64,
        idempotency_key=None,
        account_session=account_session,
    )


# --- Classification ---------------------------------------------------------


@pytest.mark.parametrize("tool_name", sorted(SEND_CAPABLE_TOOL_NAMES))
def test_every_listed_tool_is_send_capable(tool_name):
    assert is_send_capable_tool(
        tool_name,
        safety_class=ToolSafetyClass.UNSAFE_WRITE,
        operation="mcp.tool.write",
    )


@pytest.mark.parametrize(
    "tool_name",
    [
        # MCP tools from servers a person adds
        "reply_to_email",
        "forward_email",
        "send_draft",
        "post_message",
        "chat_postMessage",
        "add_comment",
        "API-create-a-comment",
        "invite_user",
        "notify_channel",
        "publish_post",
    ],
)
def test_send_verbs_in_unlisted_tools_are_send_capable(tool_name):
    assert is_send_capable_tool(
        tool_name,
        safety_class=ToolSafetyClass.UNSAFE_WRITE,
        operation="mcp.tool.write",
    )


@pytest.mark.parametrize(
    "tool_name",
    [
        "read_email",
        "search_emails",
        "draft_email",
        "list_email_labels",
        "get_slack_channel_message",
        "lark_get_chat_messages",
        "collect_top_posts",
        "get_events",
        "API-post-search",
        "API-post-database-query",
        "github_get_issue_list",
    ],
)
def test_reads_and_drafts_are_not_send_capable(tool_name):
    assert not is_send_capable_tool(
        tool_name,
        safety_class=ToolSafetyClass.UNSAFE_WRITE,
        operation="mcp.tool.write",
    )


# Each listed name, by the toolkit whose get_tools() registers it. The Gmail
# names come from an MCP server's source, not a Python class, so they are
# checked by the tests above only.
_LISTED_BY_TOOLKIT = {
    "slack_toolkit.SlackToolkit": ["send_slack_message"],
    "whatsapp_toolkit.WhatsAppToolkit": ["send_message"],
    "lark_toolkit.LarkToolkit": ["lark_send_message"],
    "twitter_toolkit.TwitterToolkit": ["create_tweet"],
    "linkedin_toolkit.LinkedInToolkit": ["create_post"],
    "google_calendar_toolkit.GoogleCalendarToolkit": [
        "create_event",
        "update_event",
        "delete_event",
    ],
    "github_toolkit.GithubToolkit": ["github_create_pull_request"],
}


@pytest.mark.parametrize(
    ("toolkit", "tool_name"),
    [
        (toolkit, name)
        for toolkit, names in _LISTED_BY_TOOLKIT.items()
        for name in names
    ],
)
def test_listed_names_are_real_toolkit_functions(toolkit, tool_name):
    module_name, class_name = toolkit.split(".")
    module = importlib.import_module(f"app.agent.toolkit.{module_name}")
    toolkit_class = getattr(module, class_name)
    assert callable(getattr(toolkit_class, tool_name, None))
    assert tool_name in SEND_CAPABLE_TOOL_NAMES


def test_every_listed_name_is_accounted_for():
    gmail = {"send_email", "create_filter"}
    by_toolkit = {
        name for names in _LISTED_BY_TOOLKIT.values() for name in names
    }
    assert set(SEND_CAPABLE_TOOL_NAMES) == gmail | by_toolkit


@pytest.mark.parametrize(
    "tool_name",
    [
        # Gmail MCP server (@gongrzhe/server-gmail-autoauth-mcp 1.1.11)
        "modify_email",
        "delete_email",
        "batch_modify_emails",
        "batch_delete_emails",
        "create_label",
        "update_label",
        "delete_label",
        "get_or_create_label",
        "list_filters",
        "get_filter",
        "delete_filter",
        "create_filter_from_template",
        "download_attachment",
        # Slack, WhatsApp, Lark, Twitter, LinkedIn, GitHub toolkits
        "create_slack_channel",
        "join_slack_channel",
        "leave_slack_channel",
        "delete_slack_message",
        "get_message_templates",
        "get_business_profile",
        "lark_list_chats",
        "lark_get_message_resource",
        # (delete_tweet sends nothing, but the verb rule's "tweet" asks
        # first for it; asking more often is the safe side.)
        "get_user_by_username",
        "delete_post",
        "get_profile",
        "get_calendar_details",
        "github_get_pull_request_comments",
        "github_retrieve_file_content",
    ],
)
def test_other_tools_of_the_checked_toolkits_do_not_send(tool_name):
    assert not is_send_capable_tool(
        tool_name,
        safety_class=ToolSafetyClass.UNSAFE_WRITE,
        operation="mcp.tool.write",
    )


def test_message_to_the_person_running_the_session_is_not_a_send():
    # Human Toolkit's send_message_to_user is declared a code-owned read.
    assert not is_send_capable_tool(
        "send_message_to_user",
        safety_class=ToolSafetyClass.SAFE_READ,
        operation="mcp.tool.read",
    )


def test_shell_command_that_posts_data_is_send_capable():
    descriptor = _descriptor(
        "shell_exec",
        account_session=True,
        toolkit_name="Terminal Toolkit",
        arguments={"command": "curl -d 'hi' https://hooks.example/x"},
    )
    assert ACCOUNT_SESSION_SEND_TAG in descriptor.risk_tags


def test_tags_are_added_only_in_account_sessions():
    plain = _descriptor("send_email", account_session=False)
    account = _descriptor("send_email", account_session=True)
    read = _descriptor("read_email", account_session=True)

    assert ACCOUNT_SESSION_TAG not in plain.risk_tags
    assert ACCOUNT_SESSION_SEND_TAG not in plain.risk_tags
    assert {ACCOUNT_SESSION_TAG, ACCOUNT_SESSION_SEND_TAG} <= set(
        account.risk_tags
    )
    assert ACCOUNT_SESSION_TAG in read.risk_tags
    assert ACCOUNT_SESSION_SEND_TAG not in read.risk_tags


# --- Engine -----------------------------------------------------------------


@pytest.mark.parametrize("profile", [FULL_ACCESS, AUTO_REVIEWER])
def test_send_in_account_session_waits_whatever_the_profile(profile):
    decision = PermissionPolicyEngine().evaluate(
        _descriptor("send_email", account_session=True), profile=profile
    )
    assert decision.effect is PolicyEffect.PROMPT
    assert decision.reason == "account_session_send_requires_approval"
    assert decision.profile is PermissionProfileName.REQUEST_APPROVAL
    assert not decision.auto_review_eligible


def test_allow_rule_does_not_let_a_send_through_in_account_session():
    descriptor = _descriptor("send_email", account_session=True)
    rules = (
        PolicyRule(
            rule_id="any", effect=PolicyEffect.ALLOW, action_pattern="*"
        ),
        PolicyRule(
            rule_id="exact",
            effect=PolicyEffect.ALLOW,
            action_pattern=descriptor.persistent_rule_action_pattern,
        ),
    )
    decision = PermissionPolicyEngine().evaluate(
        descriptor, profile=FULL_ACCESS, rules=rules
    )
    assert decision.effect is PolicyEffect.PROMPT


def test_deny_rule_and_read_only_still_deny_a_send():
    descriptor = _descriptor("send_email", account_session=True)
    engine = PermissionPolicyEngine()
    denied = engine.evaluate(
        descriptor,
        profile=FULL_ACCESS,
        rules=(
            PolicyRule(
                rule_id="no-mail",
                effect=PolicyEffect.DENY,
                action_pattern="mcp.tool.*",
            ),
        ),
    )
    assert denied.effect is PolicyEffect.DENY
    assert engine.evaluate(descriptor, profile=READ_ONLY).effect is (
        PolicyEffect.DENY
    )


def test_same_send_outside_an_account_session_is_unchanged():
    decision = PermissionPolicyEngine().evaluate(
        _descriptor("send_email", account_session=False), profile=FULL_ACCESS
    )
    assert decision.effect is PolicyEffect.ALLOW
    assert decision.reason == "full_access_profile"


def test_account_session_runs_other_outside_actions_in_ask_me_first():
    engine = PermissionPolicyEngine()
    write = engine.evaluate(
        _descriptor("read_email", account_session=True), profile=FULL_ACCESS
    )
    assert write.effect is PolicyEffect.PROMPT
    assert write.reason == "profile_requires_approval"
    search = engine.evaluate(
        _descriptor(
            "search_google",
            account_session=True,
            toolkit_name="Search Toolkit",
            safety_class=ToolSafetyClass.SAFE_READ,
            arguments={"query": "acme"},
        ),
        profile=FULL_ACCESS,
    )
    assert search.effect is PolicyEffect.ALLOW


# --- A tool call through the agent ------------------------------------------


def _context(tmp_path: Path) -> RunContext:
    return RunContext(
        space_id="space-1",
        project_id="project-1",
        run_id="run-1",
        task_id="project-1",
        email="user@example.com",
        user_id="user-1",
        working_directory=tmp_path,
        task_output_root=tmp_path,
        camel_log_dir=tmp_path / "camel_logs",
        binding_source="test",
        workdir_mode="workspace",
        browser_port=9222,
    )


class _Harness:
    def __init__(self, tmp_path: Path, monkeypatch, *, linked: bool):
        links = SessionLinkStore(tmp_path / "gtm.sqlite3")
        if linked:
            links.create(
                CreateSessionLinkRequest(
                    space_id="space-1",
                    project_id="project-1",
                    ref="acme.example",
                )
            )
        monkeypatch.setattr(session_links, "_store", links)
        self.journal = SQLiteRunJournal(tmp_path / "journal.sqlite3")
        self.journal.ensure_run(run_id="run-1", project_id="project-1")
        attempt = self.journal.create_run_attempt(
            "run-1",
            request_id="initial",
            reason="initial_execution",
            activate=True,
        )
        # Model a Space in Full access, admitted for this attempt.
        with self.journal._lock:
            self.journal._connection.execute(
                "UPDATE run_attempts SET permission_profile_revision = ?"
                " WHERE attempt_id = ?",
                (FULL_ACCESS.revision, attempt.attempt_id),
            )
        self.journal._trusted_attempt_permission_profiles.add(
            (attempt.attempt_id, FULL_ACCESS.revision)
        )
        for module in (tool_checkpoint, permission_runtime):
            monkeypatch.setattr(
                module, "get_default_run_journal", lambda: self.journal
            )
        monkeypatch.setattr(
            tool_checkpoint, "_notify_cloud_sync", lambda: None
        )
        monkeypatch.setattr(run_runtime, "_process_shutting_down", False)
        self.task_lock = TaskLock("project-1", asyncio.Queue(), {})
        monkeypatch.setattr(
            "app.agent.listen_chat_agent.get_task_lock",
            lambda _id: self.task_lock,
        )
        self.sent: list[dict] = []

        def send_email(to: str, subject: str, body: str) -> str:
            """Send an email."""
            self.sent.append({"to": to, "subject": subject, "body": body})
            return "sent"

        self.agent = object.__new__(ListenChatAgent)
        self.agent._internal_tools = {"send_email": FunctionTool(send_email)}
        self.agent.api_task_id = "project-1"
        self.agent.agent_name = "worker"
        self.agent.process_task_id = "project-1"
        # Only the tool gate is under test, not the agent's memory.
        self.agent._record_tool_calling = lambda *args, **kwargs: (
            args,
            kwargs,
        )

    def request(self, call_id: str) -> ToolCallRequest:
        return ToolCallRequest(
            tool_name="send_email",
            args={
                "to": "buyer@acme.example",
                "subject": "Hi",
                "body": "Hello",
            },
            tool_call_id=call_id,
        )

    async def next_ask(self):
        while True:
            item = await asyncio.wait_for(self.task_lock.get_queue(), 5)
            if item.action is Action.ask:
                return item

    def queued_asks(self) -> list:
        items = []
        while not self.task_lock.queue.empty():
            items.append(self.task_lock.queue.get_nowait())
        return [item for item in items if item.action is Action.ask]

    async def decide(self, ask, decision: str) -> None:
        self.journal.decide_approval(
            ask.data["approval_id"],
            decision=decision,
            expected_version=ask.data["version"],
            action_digest=ask.data["action_digest"],
            decision_request_id=f"decision-{decision}",
            continue_active_attempt=True,
        )
        await asyncio.sleep(0)
        await self.task_lock.put_human_input("worker", decision)


@pytest.mark.asyncio
async def test_account_session_send_does_not_run_until_a_person_approves(
    tmp_path, monkeypatch
):
    harness = _Harness(tmp_path, monkeypatch, linked=True)
    with run_context_scope(_context(tmp_path)):
        step = asyncio.create_task(
            harness.agent._aexecute_tool(harness.request("send-1"))
        )
        ask = await harness.next_ask()
        await asyncio.sleep(0.05)
        assert harness.sent == []
        assert ask.data["allowed_scopes"] == ["once"]
        assert ask.data["rule_matcher"] is None
        [tool_call] = harness.journal.list_tool_calls("run-1")
        assert tool_call.status == "prepared"

        await harness.decide(ask, "approved")
        await asyncio.wait_for(step, 5)

    assert harness.sent == [
        {"to": "buyer@acme.example", "subject": "Hi", "body": "Hello"}
    ]
    harness.journal.close()


@pytest.mark.asyncio
async def test_account_session_send_rejected_by_a_person_never_runs(
    tmp_path, monkeypatch
):
    harness = _Harness(tmp_path, monkeypatch, linked=True)
    with run_context_scope(_context(tmp_path)):
        step = asyncio.create_task(
            harness.agent._aexecute_tool(harness.request("send-2"))
        )
        ask = await harness.next_ask()
        await harness.decide(ask, "rejected")
        await asyncio.wait_for(step, 5)

    assert harness.sent == []
    [tool_call] = harness.journal.list_tool_calls("run-1")
    assert tool_call.dispatched_at is None
    harness.journal.close()


@pytest.mark.asyncio
async def test_send_outside_an_account_session_runs_as_before(
    tmp_path, monkeypatch
):
    harness = _Harness(tmp_path, monkeypatch, linked=False)
    with run_context_scope(_context(tmp_path)):
        await asyncio.wait_for(
            harness.agent._aexecute_tool(harness.request("send-3")), 5
        )

    assert harness.queued_asks() == []
    assert len(harness.sent) == 1
    harness.journal.close()


@pytest.mark.asyncio
async def test_unreadable_session_links_fail_closed(tmp_path, monkeypatch):
    harness = _Harness(tmp_path, monkeypatch, linked=False)

    def broken(**_kwargs):
        raise OSError("disk gone")

    monkeypatch.setattr(session_links, "is_account_session", broken)
    with run_context_scope(_context(tmp_path)):
        step = asyncio.create_task(
            harness.agent._aexecute_tool(harness.request("send-4"))
        )
        ask = await harness.next_ask()
        assert harness.sent == []
        await harness.decide(ask, "rejected")
        await asyncio.wait_for(step, 5)

    assert harness.sent == []
    harness.journal.close()
