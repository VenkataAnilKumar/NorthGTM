# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from typing import Annotated, Literal

from pydantic import HttpUrl
from pydantic.functional_serializers import PlainSerializer

HttpUrlStr = Annotated[HttpUrl | Literal[""], PlainSerializer(str)]
