# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""Connect a Space to HubSpot and import its companies and contacts.

An import runs in a thread in the Brain, so closing the app's dialog doesn't
stop it. It reads a page of companies, adds their accounts, then reads and
stores their contacts, and records its counts after each page (ADR 0008).
"""

from __future__ import annotations

import logging
import threading
from collections.abc import Callable

import httpx
from northgtm_gtm import domain_or_reason
from northgtm_gtm.mail import valid_email

from app.gtm.hubspot import (
    HubSpotClient,
    HubSpotError,
    HubSpotErrorCode,
    ImportCancelled,
)
from app.gtm.hubspot_store import (
    HubSpotConnection,
    HubSpotImport,
    HubSpotStore,
    ImportState,
    NewContact,
    SkippedCompany,
)
from app.gtm.space_secrets import (
    HUBSPOT_KEY,
    SecretState,
    SecretUnavailableError,
    SpaceSecrets,
)
from app.gtm.store import GtmStore

logger = logging.getLogger(__name__)

MAX_COMPANIES = 10_000
MAX_CONTACTS = 50_000
MAX_CONTACTS_PER_COMPANY = 100
SHOWN_VALUE_CHARS = 100


class NotConnectedError(LookupError):
    """The Space has no HubSpot connection."""


class KeyUnavailableError(RuntimeError):
    """The secret store can't give the Brain the HubSpot key."""


ClientFactory = Callable[..., HubSpotClient]


class HubSpotService:
    def __init__(
        self,
        store: GtmStore,
        *,
        secrets: SpaceSecrets | None = None,
        client: ClientFactory = HubSpotClient,
        transport: Callable[[], httpx.BaseTransport | None] = lambda: None,
    ) -> None:
        self.hubspot = HubSpotStore(store)
        self._secrets = secrets or SpaceSecrets()
        self._client = client
        self._transport = transport
        self._cancel: dict[str, threading.Event] = {}
        self._threads: dict[str, threading.Thread] = {}
        self._lock = threading.Lock()
        interrupted = self.hubspot.interrupt_running()
        if interrupted:
            logger.warning(
                "marked %d HubSpot import(s) interrupted", interrupted
            )

    def _key(self, space_id: str, secret_ref: str, digest: str) -> str:
        try:
            return self._secrets.value(
                HUBSPOT_KEY, space_id, secret_ref, digest
            )
        except SecretUnavailableError as error:
            raise KeyUnavailableError(str(error)) from error

    def _open(self, key: str, cancelled=lambda: False) -> HubSpotClient:
        return self._client(
            key, transport=self._transport(), cancelled=cancelled
        )

    def open_for_space(
        self, space_id: str, cancelled: Callable[[], bool]
    ) -> HubSpotClient:
        """A client with the Space's saved key, for a deals load (ADR 0010).
        Raises NotConnectedError or KeyUnavailableError."""
        connection = self.hubspot.get_connection(space_id)
        if connection is None:
            raise NotConnectedError(space_id)
        key = self._key(
            space_id, connection.secret_ref, connection.account_scope_digest
        )
        return self._open(key, cancelled)

    # -- connection ----------------------------------------------------
    def key_state(self, connection: HubSpotConnection) -> SecretState:
        return self._secrets.state(
            HUBSPOT_KEY,
            connection.space_id,
            connection.secret_ref,
            connection.account_scope_digest,
        )

    def test_and_save(
        self, space_id: str, secret_ref: str, digest: str
    ) -> tuple[HubSpotConnection, str | None]:
        """Test the key the app just stored and save the connection only if
        both reads pass. Raises HubSpotError or KeyUnavailableError."""
        with self._open(self._key(space_id, secret_ref, digest)) as client:
            client.test()
        return self.hubspot.save_connection(space_id, secret_ref, digest)

    def remove(self, space_id: str) -> HubSpotConnection | None:
        """Cancel a running import first, then delete the connection."""
        running = self.hubspot.last_import(space_id)
        if running is not None and running.state == "running":
            self.cancel(running.id)
        return self.hubspot.delete_connection(space_id)

    # -- imports -------------------------------------------------------
    def start(self, space_id: str, started_by: str) -> HubSpotImport:
        """Start an import in a thread. Raises NotConnectedError,
        KeyUnavailableError or ImportRunningError."""
        connection = self.hubspot.get_connection(space_id)
        if connection is None:
            raise NotConnectedError(space_id)
        key = self._key(
            space_id, connection.secret_ref, connection.account_scope_digest
        )
        record = self.hubspot.start_import(space_id, started_by)
        cancel = threading.Event()
        thread = threading.Thread(
            target=self._run,
            args=(record, key, cancel),
            name=f"hubspot-import-{record.id}",
            daemon=True,
        )
        with self._lock:
            self._cancel[record.id] = cancel
            self._threads[record.id] = thread
        thread.start()
        return record

    def cancel(self, import_id: str) -> HubSpotImport:
        """Ask the import to stop before its next request."""
        record = self.hubspot.get_import(import_id)  # ImportNotFoundError
        with self._lock:
            event = self._cancel.get(import_id)
        if event is not None:
            event.set()
        return record

    def wait(self, import_id: str, timeout: float | None = None) -> None:
        """Wait for an import's thread to end (tests and shutdown)."""
        with self._lock:
            thread = self._threads.get(import_id)
        if thread is not None:
            thread.join(timeout)

    def _run(
        self, record: HubSpotImport, key: str, cancel: threading.Event
    ) -> None:
        state: ImportState = "finished"
        reason: str | None = None
        try:
            with self._open(key, cancel.is_set) as client:
                state = _import(client, self.hubspot, record)
        except ImportCancelled:
            state = "cancelled"
        except HubSpotError as error:
            if error.code in (
                HubSpotErrorCode.BAD_KEY,
                HubSpotErrorCode.MISSING_SCOPE,
            ):
                state = "key_rejected"
            elif error.code is HubSpotErrorCode.RATE_LIMITED:
                state = "rate_limited"
            else:
                state = "failed"
            reason = error.detail
        except Exception as error:  # the import must always end recorded
            logger.exception("HubSpot import %s failed", record.id)
            state, reason = "failed", type(error).__name__
        finally:
            self.hubspot.finish_import(record, state, reason)
            with self._lock:
                self._cancel.pop(record.id, None)
                self._threads.pop(record.id, None)


def _name(first: str, last: str) -> str:
    return " ".join(part for part in (first, last) if part)


def _import(
    client: HubSpotClient, hubspot: HubSpotStore, record: HubSpotImport
) -> ImportState:
    """Read every page of companies into ``record``'s Space. Returns the
    ending state; raises HubSpotError or ImportCancelled."""
    after: str | None = None
    while True:
        companies, after = client.companies(after)
        room = MAX_COMPANIES - record.companies_read
        limited = len(companies) > room or (
            after is not None and room == len(companies)
        )
        companies = companies[:room]
        record.companies_read += len(companies)

        domain_of: dict[str, str] = {}
        names: dict[str, str] = {}
        for company in companies:
            domain, why = domain_or_reason(company.domain)
            if domain is None:
                record.skipped.append(
                    SkippedCompany(
                        hubspot_id=company.id,
                        name=company.name,
                        reason=why.value,
                        value=company.domain[:SHOWN_VALUE_CHARS] or None,
                    )
                )
            else:
                domain_of[company.id] = domain
                if company.name.strip():
                    names[domain] = company.name.strip()
        domains = list(dict.fromkeys(domain_of.values()))
        added, existing = hubspot.add_accounts(
            record.space_id, record.id, domains
        )
        hubspot.save_names(record.space_id, names)
        record.added += added
        record.existing += existing

        contact_limited = False
        if domain_of:
            linked = client.company_contacts(list(domain_of))
            wanted: dict[str, list[str]] = {}
            # Counted once the contacts are stored, so an import stopped
            # before then doesn't say a company's first 100 were kept.
            over_100 = 0
            for company_id, found in linked.items():
                if company_id not in domain_of:
                    continue
                ids = list(found.contact_ids)
                if found.more or len(ids) > MAX_CONTACTS_PER_COMPANY:
                    over_100 += 1
                wanted[company_id] = ids[:MAX_CONTACTS_PER_COMPANY]
            room_left = MAX_CONTACTS - record.contacts
            all_ids = list(
                dict.fromkeys(i for ids in wanted.values() for i in ids)
            )
            if len(all_ids) > room_left:
                contact_limited = True
                all_ids = all_ids[:room_left]
            by_id = {c.id: c for c in client.contacts(all_ids)}
            # A domain whose contacts were read is replaced even when none are
            # left, so a contact removed in HubSpot goes here too. A domain the
            # contact limit cut off entirely keeps what it had.
            included = set(all_ids)
            stored: dict[str, list[NewContact]] = {}
            for company_id, domain in domain_of.items():
                ids = wanted.get(company_id, [])
                if not ids or any(i in included for i in ids):
                    stored.setdefault(domain, [])
            for company_id, ids in wanted.items():
                for contact_id in ids:
                    contact = by_id.get(contact_id)
                    if contact is None:
                        continue
                    name = _name(contact.first_name, contact.last_name)
                    if not name:
                        continue
                    stored.setdefault(domain_of[company_id], []).append(
                        NewContact(
                            hubspot_id=contact.id,
                            name=name,
                            title=contact.title or None,
                            email=contact.email
                            if valid_email(contact.email)
                            else None,
                        )
                    )
            record.contacts += hubspot.write_contacts(
                record.space_id, record.id, stored
            )
            record.over_100 += over_100
        hubspot.save_progress(record)
        if contact_limited:
            return "contact_limit"
        if limited:
            return "company_limit"
        if after is None:
            return "finished"


__all__ = [
    "HubSpotService",
    "KeyUnavailableError",
    "NotConnectedError",
    "get_hubspot_service",
]


_services: dict[int, HubSpotService] = {}
_services_lock = threading.Lock()


def get_hubspot_service() -> HubSpotService:
    """The service for the Brain's GTM store, made once: its cancel flags
    must be shared by every request."""
    from app.gtm.service import get_gtm_service

    store = get_gtm_service().store
    with _services_lock:
        service = _services.get(id(store))
        if service is None or service.hubspot._store is not store:
            service = HubSpotService(store)
            _services[id(store)] = service
        return service
