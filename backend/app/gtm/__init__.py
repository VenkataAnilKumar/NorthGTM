# ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

"""GTM playbook runs and the human review queue, hosted by the local Brain.

Everything here is read-only toward the outside world: research tools only
fetch pages, and an approval records a decision without sending anything.
"""

from app.gtm.fetch_tool import OpenedUrls, build_fetch_tool
from app.gtm.service import (
    GtmService,
    ModelSettings,
    StartRunRequest,
    get_gtm_service,
)
from app.gtm.store import GtmStore, RunRecord, RunState

__all__ = [
    "GtmService",
    "GtmStore",
    "ModelSettings",
    "OpenedUrls",
    "RunRecord",
    "RunState",
    "StartRunRequest",
    "build_fetch_tool",
    "get_gtm_service",
]
