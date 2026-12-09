# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors
"""Detect a weak token-signing secret before the server starts serving.

The server signs login tokens with ``secret_key``. A value copied from an
example file, or a short one, lets anyone who can reach the server forge
tokens, so startup reports it loudly. Generate a key with
``python -c "import secrets; print(secrets.token_hex(32))"``.
"""

MIN_SECRET_LENGTH = 32

KNOWN_WEAK_SECRETS = frozenset(
    {
        "postgres",
        "change-me",
        "changeme",
        "secret",
        "put-your-secret-key-here",
    }
)


def weak_secret_reason(value: str | None) -> str | None:
    """Return why ``value`` is a weak signing secret, or None if it is fine."""
    secret = (value or "").strip()
    if not secret:
        return "secret_key is empty"
    if secret.lower() in KNOWN_WEAK_SECRETS:
        return "secret_key is a value from an example file"
    if len(secret) < MIN_SECRET_LENGTH:
        return f"secret_key is shorter than {MIN_SECRET_LENGTH} characters"
    return None
