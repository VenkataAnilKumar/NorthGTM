# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from app.agent.agent_model import agent_model
from app.agent.prompt import (
    QUESTION_CONFIRM_SYS_PROMPT,
    append_connected_app_mcp_notice,
)
from app.agent.utils import agent_current_time
from app.model.chat import Chat


def question_confirm_agent(options: Chat):
    return agent_model(
        "question_confirm_agent",
        append_connected_app_mcp_notice(
            QUESTION_CONFIRM_SYS_PROMPT.format(
                now_str=agent_current_time(options)
            )
        ),
        options,
    )
