# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors
"""add_timestamp_to_chat_step

Revision ID: add_timestamp_to_chat_step
Revises: eec7242b3a9b
Create Date: 2025-11-13 17:31:51.692506

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "add_timestamp_to_chat_step"
down_revision: str | None = "eec7242b3a9b"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add timestamp column to chat_step table."""
    op.add_column("chat_step", sa.Column("timestamp", sa.Float(), nullable=True))


def downgrade() -> None:
    """Remove timestamp column from chat_step table."""
    op.drop_column("chat_step", "timestamp")
