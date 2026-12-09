# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from pathlib import Path

from fastapi_babel import Babel, BabelConfigs

babel_configs = BabelConfigs(
    ROOT_DIR=Path(__file__).parent.parent,
    BABEL_DEFAULT_LOCALE="en_US",
    BABEL_TRANSLATION_DIRECTORY="lang",
)

babel = Babel(configs=babel_configs)
