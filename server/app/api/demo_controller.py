# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""Demo endpoint - uses v1 auth."""

from fastapi import APIRouter, Depends
from fastapi_babel import _

from app.shared.auth import auth_optional

router = APIRouter(tags=["demo"])


@router.get("/demo")
def get(user=Depends(auth_optional)):
    return {"message": user.id if user else _("no auth"), "content": _("hello")}
