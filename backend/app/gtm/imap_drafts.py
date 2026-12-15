# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Save emails to a mailbox's drafts folder over IMAP.

This module only stores drafts. It has no way to send mail: there is no SMTP
here, and an IMAP ``APPEND`` to a drafts folder sends nothing. Certificates
are always verified, and each network step has a 20-second limit.
"""

from __future__ import annotations

import base64
import imaplib
import re
import ssl
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum
from typing import Literal

STEP_TIMEOUT_SECONDS = 20.0

Security = Literal["tls", "starttls"]


class Step(StrEnum):
    CONNECT = "connect"
    TLS = "tls"
    LOGIN = "login"
    DRAFTS_FOLDER = "drafts_folder"
    SAVE = "save"


class ImapStepError(Exception):
    """A step failed. ``detail`` is safe to show and store: it never holds
    the password or message text."""

    def __init__(self, step: Step, detail: str) -> None:
        super().__init__(f"{step.value}: {detail}")
        self.step = step
        self.detail = detail


@dataclass(frozen=True)
class MailboxServer:
    host: str
    port: int
    security: Security
    username: str
    drafts_folder: str = ""


def encode_folder_name(name: str) -> str:
    """A folder name in IMAP's modified UTF-7 (RFC 3501, 5.1.3)."""
    out: list[str] = []
    pending: list[str] = []

    def flush() -> None:
        if pending:
            raw = "".join(pending).encode("utf-16-be")
            out.append(
                "&"
                + base64.b64encode(raw)
                .decode("ascii")
                .rstrip("=")
                .replace("/", ",")
                + "-"
            )
            pending.clear()

    for char in name:
        if 0x20 <= ord(char) <= 0x7E:
            flush()
            out.append("&-" if char == "&" else char)
        else:
            pending.append(char)
    flush()
    return "".join(out)


def _quoted(name: str) -> str:
    return '"' + name.replace("\\", "\\\\").replace('"', '\\"') + '"'


_FLAGS = re.compile(rb"^\((?P<flags>[^)]*)\)")
_NAME = re.compile(rb'^\([^)]*\) (?:"(?:[^"\\]|\\.)*"|NIL) (?P<name>.+)$')


def decode_folder_name(name: str) -> str:
    """A folder name from IMAP's modified UTF-7 back to text."""

    def decode(match: re.Match[str]) -> str:
        if not match[1]:
            return "&"
        padded = match[1].replace(",", "/") + "=" * (-len(match[1]) % 4)
        try:
            return base64.b64decode(padded).decode("utf-16-be")
        except (ValueError, UnicodeDecodeError):
            return match[0]

    return re.sub(r"&([A-Za-z0-9+,]*)-", decode, name)


def find_drafts_folder(lines: list[object]) -> tuple[str, str] | None:
    """The folder flagged ``\\Drafts`` (RFC 6154), else one named ``Drafts``
    (any case, at any level), from a ``LIST`` response, as (wire form, name
    to show). A name sent as a literal arrives as a (head, name) pair."""
    named: tuple[str, str] | None = None
    for line in lines:
        if isinstance(line, tuple) and len(line) == 2:
            head, plain_bytes = line
            plain = plain_bytes.decode("utf-8", "replace")
            wire = _quoted(plain)
        elif isinstance(line, bytes):
            head = line
            name = _NAME.match(line)
            if name is None:
                continue
            wire = name["name"].decode("utf-8", "replace")
            plain = wire[1:-1] if wire.startswith('"') else wire
        else:
            continue
        flags = _FLAGS.match(head)
        if flags is None:
            continue
        found = (wire, decode_folder_name(plain))
        if b"\\drafts" in flags["flags"].lower().split():
            return found
        leaf = re.split(r"[/.]", plain)[-1].lower()
        if named is None and leaf == "drafts":
            named = found
    return named


Opener = Callable[[MailboxServer, ssl.SSLContext], imaplib.IMAP4]


def _open(server: MailboxServer, context: ssl.SSLContext) -> imaplib.IMAP4:
    try:
        if server.security == "tls":
            return imaplib.IMAP4_SSL(
                server.host,
                server.port,
                ssl_context=context,
                timeout=STEP_TIMEOUT_SECONDS,
            )
        client = imaplib.IMAP4(
            server.host, server.port, timeout=STEP_TIMEOUT_SECONDS
        )
    except ssl.SSLError as error:
        raise ImapStepError(Step.TLS, _tls_detail(error)) from error
    except TimeoutError as error:
        raise ImapStepError(
            Step.CONNECT, "no answer within 20 seconds"
        ) from error
    except (OSError, imaplib.IMAP4.error) as error:
        raise ImapStepError(Step.CONNECT, _detail(error)) from error
    try:
        client.starttls(ssl_context=context)
    except (ssl.SSLError, imaplib.IMAP4.error, OSError) as error:
        _close(client)
        raise ImapStepError(Step.TLS, _tls_detail(error)) from error
    return client


def _detail(error: BaseException) -> str:
    text = " ".join(str(error).split())
    return (text or type(error).__name__)[:200]


def _tls_detail(error: BaseException) -> str:
    if isinstance(error, ssl.SSLCertVerificationError):
        return f"certificate not trusted: {error.verify_message}"
    return _detail(error)


def _close(client: imaplib.IMAP4) -> None:
    try:
        client.logout()
    except Exception:  # noqa: BLE001 - closing must not hide the real error
        pass


@dataclass(frozen=True)
class DraftsSession:
    """An open, logged-in connection with its drafts folder found."""

    client: imaplib.IMAP4
    folder: str  # as sent to the server
    name: str = ""

    def append(self, message: bytes, at: datetime) -> None:
        try:
            status, data = self.client.append(
                self.folder,
                "(\\Draft)",
                imaplib.Time2Internaldate(at),
                message,
            )
        except TimeoutError as error:
            raise ImapStepError(
                Step.SAVE, "no answer within 20 seconds"
            ) from error
        except (imaplib.IMAP4.error, OSError) as error:
            raise ImapStepError(Step.SAVE, _detail(error)) from error
        if status != "OK":
            raise ImapStepError(Step.SAVE, _detail(Exception(_text(data))))

    def close(self) -> None:
        _close(self.client)


def _text(data: object) -> str:
    if isinstance(data, list):
        return " ".join(
            item.decode("utf-8", "replace")
            if isinstance(item, bytes)
            else str(item)
            for item in data
        )
    return str(data)


def open_drafts(
    server: MailboxServer,
    password: str,
    *,
    context: ssl.SSLContext | None = None,
    opener: Opener = _open,
) -> DraftsSession:
    """Connect with TLS, log in and find the drafts folder. Raises
    ImapStepError naming the step that failed; the connection is closed."""
    client = opener(server, context or ssl.create_default_context())
    try:
        try:
            client.login(server.username, password)
        except TimeoutError as error:
            raise ImapStepError(
                Step.LOGIN, "no answer within 20 seconds"
            ) from error
        except (imaplib.IMAP4.error, UnicodeEncodeError) as error:
            raise ImapStepError(
                Step.LOGIN, "the server refused the login"
            ) from error
        except OSError as error:
            raise ImapStepError(Step.LOGIN, _detail(error)) from error
        if server.drafts_folder:
            folder = _quoted(encode_folder_name(server.drafts_folder))
            name = server.drafts_folder
            try:
                status, _ = client.select(folder, readonly=True)
            except (imaplib.IMAP4.error, OSError) as error:
                raise ImapStepError(
                    Step.DRAFTS_FOLDER, _detail(error)
                ) from error
            if status != "OK":
                raise ImapStepError(
                    Step.DRAFTS_FOLDER,
                    f"no folder named {server.drafts_folder}",
                )
        else:
            try:
                status, lines = client.list()
            except (imaplib.IMAP4.error, OSError) as error:
                raise ImapStepError(
                    Step.DRAFTS_FOLDER, _detail(error)
                ) from error
            found = find_drafts_folder(lines or []) if status == "OK" else None
            if found is None:
                raise ImapStepError(
                    Step.DRAFTS_FOLDER,
                    "no folder marked Drafts or named Drafts",
                )
            folder, name = found
    except BaseException:
        _close(client)
        raise
    return DraftsSession(client=client, folder=folder, name=name)
