# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""v1 ChatService request/response schemas."""

from pydantic import BaseModel


class TaskOwnershipCheckReq(BaseModel):
    task_id: str
    user_id: int


class FileValidationReq(BaseModel):
    filename: str
    file_size: int


class FileValidationResult(BaseModel):
    valid: bool
    error: str | None = None
