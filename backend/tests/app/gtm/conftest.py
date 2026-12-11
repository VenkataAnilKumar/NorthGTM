# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors

import pytest

from app.gtm import site_rules


@pytest.fixture(autouse=True)
def fresh_site_rules(monkeypatch):
    """Each test starts with no cached robots.txt and no wait between
    requests to one host; the spacing has its own tests."""
    monkeypatch.setattr(
        site_rules, "_shared", site_rules.SiteRules(min_interval=0)
    )
