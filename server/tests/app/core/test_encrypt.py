# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from app.core.encrypt import password_hash, password_verify


def test_hash_returns_string():
    result = password_hash("test_password")
    assert isinstance(result, str)
    assert len(result) > 0


def test_hash_differs_from_plaintext():
    plaintext = "my_secret_password"
    hashed = password_hash(plaintext)
    assert hashed != plaintext


def test_hash_produces_unique_results():
    password = "same_password"
    hash1 = password_hash(password)
    hash2 = password_hash(password)
    assert hash1 != hash2


def test_hash_bcrypt_format():
    hashed = password_hash("test")
    assert hashed.startswith("$2b$")


def test_hash_empty_password():
    hashed = password_hash("")
    assert isinstance(hashed, str)
    assert len(hashed) > 0


def test_verify_correct_password():
    password = "correct_password"
    hashed = password_hash(password)
    assert password_verify(password, hashed) is True


def test_verify_wrong_password():
    hashed = password_hash("original_password")
    assert password_verify("wrong_password", hashed) is False


def test_verify_none_hash():
    assert password_verify("any_password", None) is False


def test_verify_empty_hash_returns_false():
    assert password_verify("password", "") is False


def test_verify_case_sensitive():
    hashed = password_hash("Password123")
    assert password_verify("Password123", hashed) is True
    assert password_verify("password123", hashed) is False
    assert password_verify("PASSWORD123", hashed) is False


def test_verify_special_chars():
    special_password = "p@$$w0rd!#%^&*()"
    hashed = password_hash(special_password)
    assert password_verify(special_password, hashed) is True


def test_verify_unicode():
    unicode_password = "密码🔐パスワード"
    hashed = password_hash(unicode_password)
    assert password_verify(unicode_password, hashed) is True


def test_verify_long_password():
    long_password = "a" * 100
    hashed = password_hash(long_password)
    assert password_verify(long_password, hashed) is True
