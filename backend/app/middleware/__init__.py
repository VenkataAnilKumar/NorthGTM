# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from fastapi_babel import BabelMiddleware

from app import api
from app.component.babel import babel_configs

api.add_middleware(BabelMiddleware, babel_configs=babel_configs)
