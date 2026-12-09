# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from passlib.context import CryptContext

password = CryptContext(schemes=["bcrypt"], deprecated="auto")


def password_hash(password_value: str):
    return password.hash(password_value)


def password_verify(password_value: str, password_hash: str | None):
    if not password_hash:
        return False
    return password.verify(password_value, password_hash)
