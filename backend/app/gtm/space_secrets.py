# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Read a Space's secret (the mailbox password, the HubSpot key) from the
desktop secret store through its loopback broker.

The app stores each value under a revision and slot and gives the Brain only
its reference; the value is read for one call and never stored by the Brain
(ADR 0007, ADR 0008).
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Literal

from app.workspace_bundle.secrets import (
    WorkspaceSecretBroker,
    WorkspaceSecretBrokerError,
    WorkspaceSecretIdentity,
)

SecretState = Literal["available", "missing", "needs_rebind", "unknown"]


class SecretUnavailableError(RuntimeError):
    """The secret store can't give the Brain the value."""


@dataclass(frozen=True)
class SpaceSecret:
    """Where one kind of Space secret sits in the secret store."""

    revision_id: str
    slot_id: str


MAILBOX_PASSWORD = SpaceSecret("gtm-mailbox", "imap-password")
HUBSPOT_KEY = SpaceSecret("gtm-hubspot", "service-key")


class SpaceSecrets:
    def __init__(
        self,
        broker: Callable[[], WorkspaceSecretBroker] = (
            WorkspaceSecretBroker.from_environment
        ),
    ) -> None:
        self._broker = broker

    @staticmethod
    def _identity(
        kind: SpaceSecret, space_id: str, secret_ref: str, digest: str
    ) -> WorkspaceSecretIdentity:
        return WorkspaceSecretIdentity(
            secret_ref=secret_ref,
            account_scope_digest=digest,
            space_id=space_id,
            revision_id=kind.revision_id,
            slot_id=kind.slot_id,
        )

    def value(
        self, kind: SpaceSecret, space_id: str, secret_ref: str, digest: str
    ) -> str:
        """The stored value. Raises SecretUnavailableError."""
        try:
            (resolution,) = self._broker().resolve_many(
                (self._identity(kind, space_id, secret_ref, digest),)
            )
        except WorkspaceSecretBrokerError as error:
            raise SecretUnavailableError(str(error)) from error
        return resolution.value

    def state(
        self, kind: SpaceSecret, space_id: str, secret_ref: str, digest: str
    ) -> SecretState:
        """Whether the value can be read, without reading it."""
        try:
            (verification,) = self._broker().verify_many(
                (self._identity(kind, space_id, secret_ref, digest),)
            )
        except WorkspaceSecretBrokerError:
            return "unknown"
        return verification.state


__all__ = [
    "HUBSPOT_KEY",
    "MAILBOX_PASSWORD",
    "SecretState",
    "SecretUnavailableError",
    "SpaceSecret",
    "SpaceSecrets",
]
