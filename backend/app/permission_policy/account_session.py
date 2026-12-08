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

"""Policy for Sessions linked to an account (account Sessions).

An account Session always runs in **Ask me first** (``request_approval``) or
stricter, whatever the Space's approval mode. Inside one, a tool action that
can send a message to another person always waits for a person's approval:
no profile, auto reviewer or saved "always allow" rule lets it through, and
the approval is for that one action only.

The classification is code-owned. It never reads the model's description of
a tool, only its registered function name and the trusted risk tags the
descriptor builder computed.
"""

from __future__ import annotations

import re
from dataclasses import replace

from app.permission_policy.models import (
    PRESET_PROFILES,
    PermissionProfile,
    PermissionProfileName,
)
from app.run_policy import ToolSafetyClass

# Context tag on every action descriptor built inside an account Session. It
# also scopes saved "always allow" rules: a rule saved in a Session that is
# not about an account does not match an action in an account Session.
ACCOUNT_SESSION_TAG = "account_session"
# Risk tag on an account-Session action that can send a message to a person.
ACCOUNT_SESSION_SEND_TAG = "account_session_send"

# Tools NorthGTM ships that can send a message to another person. Matched on
# the exact registered function name, in any toolkit.
#
# Checked 2026-12-08 against each server's or toolkit's source:
# - Gmail: @gongrzhe/server-gmail-autoauth-mcp 1.1.11 (the npm latest; the
#   toolkit runs it unpinned with ``bun x -y``). Of its 19 tools only
#   send_email sends, and create_filter takes a ``forward`` address.
#   draft_email only saves a draft; create_filter_from_template's templates
#   add or remove labels and never forward.
# - Slack, WhatsApp, Lark, LinkedIn, Google Calendar, GitHub: get_tools() of
#   the camel-ai 0.2.91a7 toolkits (backend/uv.lock), which NorthGTM's
#   wrappers in app/agent/toolkit use unchanged. Twitter: NorthGTM's own
#   TwitterToolkit.get_tools(). No other tool in them sends, posts or
#   invites: Slack's create_slack_channel creates and archives a channel,
#   and join or leave only change membership.
SEND_CAPABLE_TOOL_NAMES: dict[str, str] = {
    # Gmail (MCP server started by GoogleGmailMCPToolkit)
    "send_email": "Gmail: sends an email",
    "create_filter": "Gmail: a filter can forward incoming mail",
    # Slack (SlackToolkit)
    "send_slack_message": "Slack: posts a message to a channel or person",
    # WhatsApp (WhatsAppToolkit)
    "send_message": "WhatsApp: sends a message",
    # Lark (LarkToolkit)
    "lark_send_message": "Lark: sends a chat message",
    # Twitter / X (TwitterToolkit)
    "create_tweet": "Twitter: posts a tweet, reply or quote",
    # LinkedIn (LinkedInToolkit)
    "create_post": "LinkedIn: publishes a post",
    # Google Calendar (GoogleCalendarToolkit): the event shows on each
    # attendee's calendar
    "create_event": "Google Calendar: invites attendees",
    "update_event": "Google Calendar: changes an event attendees see",
    "delete_event": "Google Calendar: cancels an event attendees see",
    # GitHub (GithubToolkit)
    "github_create_pull_request": (
        "GitHub: opens a pull request that notifies maintainers"
    ),
}

# For tools that are not in the list above (mostly MCP servers the person
# adds), a function name that contains one of these verbs can send.
_SEND_VERBS = frozenset(
    {
        "broadcast",
        "dm",
        "forward",
        "invite",
        "notify",
        "publish",
        "reply",
        "retweet",
        "send",
        "sms",
        "tweet",
    }
)
# A create-like verb together with one of these objects can send, as in
# ``add_comment``, ``create_post`` or ``API-create-a-comment``.
_CREATE_VERBS = frozenset(
    {"add", "compose", "create", "new", "submit", "write"}
)
_MESSAGE_OBJECTS = frozenset(
    {
        "comment",
        "dm",
        "email",
        "invitation",
        "invite",
        "mail",
        "message",
        "post",
        "reply",
        "sms",
        "tweet",
    }
)


def _name_tokens(tool_name: str) -> list[str]:
    spaced = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", "_", tool_name)
    return [
        token for token in re.split(r"[^a-z0-9]+", spaced.lower()) if token
    ]


def is_send_capable_tool(
    tool_name: str,
    *,
    safety_class: ToolSafetyClass,
    operation: str,
    risk_tags: tuple[str, ...] = (),
) -> bool:
    """Whether a tool call can send a message to another person."""

    name = tool_name.strip()
    if name.lower() in SEND_CAPABLE_TOOL_NAMES:
        return True
    if safety_class in {
        ToolSafetyClass.SAFE_READ,
        ToolSafetyClass.INTERNAL_CONTROL,
    }:
        # Code-owned reads and NorthGTM's own task UI (for example
        # send_message_to_user, which only reaches the person running it).
        return False
    if operation == "terminal.execute":
        # A shell command that posts data (curl -d, http POST) is tagged by
        # the terminal classifier.
        return "external_send" in risk_tags
    if operation not in {"mcp.tool.write", "connector.write"}:
        return False
    tokens = _name_tokens(name)
    if set(tokens) & _SEND_VERBS:
        return True
    token_set = set(tokens)
    if tokens and tokens[0] == "post":
        # ``post_message``; not ``API-post-search``, where POST is the
        # HTTP method of a read.
        return True
    if "post" in token_set and token_set & (_MESSAGE_OBJECTS - {"post"}):
        # ``chat_postMessage``
        return True
    return bool(token_set & _CREATE_VERBS and token_set & _MESSAGE_OBJECTS)


def account_session_profile(profile: PermissionProfile) -> PermissionProfile:
    """Cap a profile at Ask me first for an account Session.

    Read only stays read only; Approve for me and Full access become Ask me
    first.
    """

    if profile.name in {
        PermissionProfileName.READ_ONLY,
        PermissionProfileName.REQUEST_APPROVAL,
    }:
        return profile
    return replace(
        PRESET_PROFILES[PermissionProfileName.REQUEST_APPROVAL],
        revision=f"account_session:{profile.revision}",
    )
