# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""The installed app's proof that a sign-in request comes from its own window."""

import hmac
import os

from fastapi import HTTPException, Request

CAPABILITY_ENV = "NORTHGTM_LOCAL_CONTROL_CAPABILITY"
CAPABILITY_HEADER = "X-NorthGTM-Local-Capability"


def require_local_capability(request: Request) -> None:
    """Refuse a caller without the app's capability. Without one configured, as from source, allow."""
    expected = os.environ.get(CAPABILITY_ENV, "")
    if expected and not hmac.compare_digest(request.headers.get(CAPABILITY_HEADER, "").encode(), expected.encode()):
        raise HTTPException(status_code=401, detail="A valid Desktop capability is required.")
