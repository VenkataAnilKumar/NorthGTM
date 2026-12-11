# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 NorthGTM contributors
from app.model.config.config import ConfigInfo


def test_search_group_accepts_the_searxng_address():
    assert ConfigInfo.is_valid_env_var("Search", "SEARXNG_URL")


def test_search_group_accepts_every_name_the_settings_panel_saves():
    for name in ("GOOGLE_API_KEY", "SEARCH_ENGINE_ID", "QUERIT_API_KEY", "QUERIT_ENABLED"):
        assert ConfigInfo.is_valid_env_var("Search", name)
