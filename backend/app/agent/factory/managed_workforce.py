# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Production construction for the registered private-file Workforce profile."""

from app.agent.agent_model import agent_model
from app.agent.workforce.managed_workforce import (
    ManagedFileWorker,
    ManagedWorkforce,
)
from app.run_runtime.task_lock import Agents
from app.workspace_runtime.agent_adapter import ManagedAgentExecution


def construct_managed_workforce(options, execution):
    execution.authorize()
    root = execution.runtime.binding.workspace.local_root
    constraint = (
        f"Work only in the private workspace {root}. "
        "Only the supplied read_file/write_to_file tools are available. "
        "No terminal, browser, MCP, external delegation, skills or human interaction. "
        "Use existing parent directories; coordinate dependencies before reading another worker's output."
    )

    def create(name, role, files=False):
        resources = execution.create_resources()
        tools = (
            ManagedAgentExecution(
                execution.runtime, resources, options.project_id
            )
            .assemble(options)
            .tools
            if files
            else []
        )
        agent = agent_model(
            name,
            role + "\n" + constraint,
            options,
            tools,
            managed_resources=resources,
        )
        agent.process_task_id = options.task_id
        execution.agents.append(agent)
        return agent

    coordinator = create(
        Agents.coordinator_agent,
        "Coordinate only the two declared file workers.",
    )
    planner = create(
        Agents.task_agent,
        "Decompose the requested private-file task into at most 16 concrete tasks.",
    )
    workers = [
        ManagedFileWorker(
            description,
            create(name, description, files=True),
            execution,
        )
        for name, description in (
            (
                "managed_file_author",
                "File author: read and write UTF-8 files using the supplied tools.",
            ),
            (
                "managed_file_editor",
                "File editor: read, verify and revise UTF-8 files using the supplied tools.",
            ),
        )
    ]
    return ManagedWorkforce(options, execution, coordinator, planner, workers)
