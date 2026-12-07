# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
"""NorthGTM GTM domain library.

Plain Python models and rules for the GTM product, independent of the agent
framework, the local runtime and the hosted platform.
"""

from .accounts import Account, Contact, FitScore, Seniority, Signal, SignalKind
from .evidence import (
    Claim,
    Provenance,
    ResearchBrief,
    Source,
    SourceOrigin,
    Unknown,
    normalize_url,
    restrict_to_opened_sources,
)
from .outreach import (
    Channel,
    CheckResult,
    Draft,
    SendPolicy,
    all_passed,
    check_draft,
)
from .playbooks import (
    Capability,
    InputType,
    OutputKind,
    Playbook,
    PlaybookInput,
    PlaybookOutput,
    PlaybookScan,
    PlaybookStep,
    load_playbook,
    load_playbooks,
    scan_playbooks,
)
from .review import (
    ActionKind,
    ReviewError,
    ReviewItem,
    ReviewStatus,
    approve,
    reject,
)
from .runner import (
    MissingCapabilityError,
    PlaybookConfigError,
    PlaybookInputError,
    PlaybookRun,
    RunStatus,
    check_capabilities,
    recheck_draft,
    run_playbook,
)
from .space import (
    MAX_WORD_LIMIT,
    MIN_WORD_LIMIT,
    BrandVoice,
    IdealCustomerProfile,
    SpaceSettings,
)

__all__ = [
    "Account",
    "BrandVoice",
    "IdealCustomerProfile",
    "MAX_WORD_LIMIT",
    "MIN_WORD_LIMIT",
    "SpaceSettings",
    "recheck_draft",
    "ActionKind",
    "Capability",
    "Channel",
    "CheckResult",
    "Claim",
    "Contact",
    "Draft",
    "FitScore",
    "InputType",
    "MissingCapabilityError",
    "OutputKind",
    "Playbook",
    "PlaybookConfigError",
    "PlaybookInput",
    "PlaybookInputError",
    "PlaybookOutput",
    "PlaybookRun",
    "PlaybookScan",
    "PlaybookStep",
    "Provenance",
    "normalize_url",
    "restrict_to_opened_sources",
    "ResearchBrief",
    "ReviewError",
    "ReviewItem",
    "ReviewStatus",
    "RunStatus",
    "SendPolicy",
    "Seniority",
    "Signal",
    "SignalKind",
    "Source",
    "SourceOrigin",
    "Unknown",
    "all_passed",
    "approve",
    "check_capabilities",
    "check_draft",
    "load_playbook",
    "load_playbooks",
    "reject",
    "run_playbook",
    "scan_playbooks",
]
