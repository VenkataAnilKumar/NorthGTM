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
# ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
import pytest

from app.core.secret_check import MIN_SECRET_LENGTH, weak_secret_reason


@pytest.mark.parametrize("value", [None, "", "   "])
def test_empty_secret_is_weak(value):
    assert weak_secret_reason(value) == "secret_key is empty"


@pytest.mark.parametrize("value", ["postgres", "Change-Me", "put-your-secret-key-here"])
def test_example_values_are_weak(value):
    assert weak_secret_reason(value) == "secret_key is a value from an example file"


def test_short_secret_is_weak():
    reason = weak_secret_reason("a" * (MIN_SECRET_LENGTH - 1))
    assert reason == f"secret_key is shorter than {MIN_SECRET_LENGTH} characters"


def test_generated_secret_is_accepted():
    assert weak_secret_reason("0123456789abcdef" * 4) is None
