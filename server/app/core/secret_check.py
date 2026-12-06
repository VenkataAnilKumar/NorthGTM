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
