# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

"""A small plain-text IMAP server for tests: LOGIN, LIST, SELECT, APPEND
and LOGOUT, enough for saving drafts. It keeps every appended message."""

from __future__ import annotations

import re
import socketserver
import threading
from dataclasses import dataclass, field


@dataclass
class Mailbox:
    username: str = "ana@northwind.example"
    password: str = "app-password-1"
    folders: list[tuple[str, str]] = field(
        default_factory=lambda: [
            ("\\HasNoChildren", "INBOX"),
            ("\\HasNoChildren \\Drafts", "Drafts"),
        ]
    )
    appended: list[tuple[str, str, bytes]] = field(default_factory=list)
    fail_append_at: int | None = None  # 1-based append that fails
    hang_append_at: int | None = None
    appends: int = 0
    hang: threading.Event = field(default_factory=threading.Event)


class _Handler(socketserver.StreamRequestHandler):
    def send(self, line: str) -> None:
        self.wfile.write(line.encode() + b"\r\n")
        self.wfile.flush()

    def handle(self) -> None:
        box: Mailbox = self.server.box  # type: ignore[attr-defined]
        self.send("* OK fake IMAP ready")
        logged_in = False
        while True:
            raw = self.rfile.readline()
            if not raw:
                return
            line = raw.decode().rstrip("\r\n")
            tag, _, rest = line.partition(" ")
            command, _, args = rest.partition(" ")
            command = command.upper()
            if command == "CAPABILITY":
                self.send("* CAPABILITY IMAP4rev1 SPECIAL-USE")
                self.send(f"{tag} OK done")
            elif command == "LOGIN":
                user, password = (
                    part.strip('"') for part in args.split(" ", 1)
                )
                if (user, password) == (box.username, box.password):
                    logged_in = True
                    self.send(f"{tag} OK logged in")
                else:
                    self.send(f"{tag} NO [AUTHENTICATIONFAILED] invalid")
            elif command == "LIST" and logged_in:
                for flags, name in box.folders:
                    self.send(f'* LIST ({flags}) "/" "{name}"')
                self.send(f"{tag} OK listed")
            elif command in {"SELECT", "EXAMINE"} and logged_in:
                name = args.strip().strip('"')
                if any(name == folder for _, folder in box.folders):
                    self.send("* 0 EXISTS")
                    self.send(f"{tag} OK [READ-ONLY] selected")
                else:
                    self.send(f"{tag} NO no such folder")
            elif command == "APPEND" and logged_in:
                match = re.match(
                    r'^("[^"]*"|\S+) (\([^)]*\)) ("[^"]*") \{(\d+)\}$', args
                )
                assert match, args
                folder, flags, _date, size = match.groups()
                self.send("+ ready")
                data = self.rfile.read(int(size))
                self.rfile.readline()
                box.appends += 1
                if box.hang_append_at == box.appends:
                    box.hang.wait(5)
                    return
                if box.fail_append_at == box.appends:
                    self.send(f"{tag} NO [OVERQUOTA] mailbox full")
                    continue
                box.appended.append((folder.strip('"'), flags, data))
                self.send(f"{tag} OK appended")
            elif command == "LOGOUT":
                self.send("* BYE")
                self.send(f"{tag} OK bye")
                return
            else:
                self.send(f"{tag} BAD unexpected {command}")


class FakeImapServer:
    def __init__(self, box: Mailbox | None = None) -> None:
        self.box = box or Mailbox()
        self._server = socketserver.ThreadingTCPServer(
            ("127.0.0.1", 0), _Handler
        )
        self._server.daemon_threads = True
        self._server.box = self.box  # type: ignore[attr-defined]
        self.port = self._server.server_address[1]
        self._thread = threading.Thread(
            target=self._server.serve_forever, daemon=True
        )

    def __enter__(self) -> FakeImapServer:
        self._thread.start()
        return self

    def __exit__(self, *_: object) -> None:
        self.box.hang.set()
        self._server.shutdown()
        self._server.server_close()
