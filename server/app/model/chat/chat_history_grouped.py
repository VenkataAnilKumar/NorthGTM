# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors


from pydantic import BaseModel, model_validator

from app.model.chat.chat_history import ChatHistoryOut


class ProjectGroup(BaseModel):
    """Project group response model for grouped history"""

    project_id: str
    space_id: str | None = None
    project_name: str | None = None
    total_tokens: int = 0
    task_count: int = 0
    latest_task_date: str
    last_prompt: str | None = None
    tasks: list[ChatHistoryOut] = []
    # Additional project-level metadata
    total_completed_tasks: int = 0
    total_ongoing_tasks: int = 0
    average_tokens_per_task: int = 0
    total_triggers: int = 0

    @model_validator(mode="after")
    def calculate_averages(self):
        """Calculate average tokens per task"""
        if self.task_count > 0:
            self.average_tokens_per_task = round(self.total_tokens / self.task_count)
        else:
            self.average_tokens_per_task = 0
        return self


class GroupedHistoryResponse(BaseModel):
    """Response model for grouped history data"""

    projects: list[ProjectGroup]
    total_projects: int = 0
    total_tasks: int = 0
    total_tokens: int = 0

    @model_validator(mode="after")
    def calculate_totals(self):
        """Calculate total projects, tasks, and tokens"""
        self.total_projects = len(self.projects)
        self.total_tasks = sum(project.task_count for project in self.projects)
        self.total_tokens = sum(project.total_tokens for project in self.projects)
        return self


class HistoryApiOptions(BaseModel):
    """Options for history API requests"""

    grouped: bool | None = False
    include_tasks: bool | None = True
