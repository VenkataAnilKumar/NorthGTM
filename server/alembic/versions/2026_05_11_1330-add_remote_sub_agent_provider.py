# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors
"""add remote sub agent provider

Revision ID: add_remote_sub_agent_provider
Revises: 9464b9d89de7
Create Date: 2026-05-11 13:30:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "add_remote_sub_agent_provider"
down_revision: str | None = "9464b9d89de7"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "remote_sub_agent_provider",
        sa.Column("deleted_at", sa.DateTime(), nullable=True),
        sa.Column(
            "created_at",
            sa.TIMESTAMP(),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=True,
        ),
        sa.Column(
            "updated_at",
            sa.TIMESTAMP(),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=True,
        ),
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("provider_name", sa.String(), nullable=False),
        sa.Column(
            "enabled",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=True,
        ),
        sa.Column("api_key", sa.String(), nullable=False),
        sa.Column("endpoint_url", sa.String(), nullable=False),
        sa.Column("agent_name", sa.String(), nullable=False),
        sa.Column("model_name", sa.String(), nullable=False),
        sa.Column("config", sa.JSON(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_remote_sub_agent_provider_provider_name"),
        "remote_sub_agent_provider",
        ["provider_name"],
        unique=False,
    )
    op.create_index(
        op.f("ix_remote_sub_agent_provider_user_id"),
        "remote_sub_agent_provider",
        ["user_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        op.f("ix_remote_sub_agent_provider_user_id"),
        table_name="remote_sub_agent_provider",
    )
    op.drop_index(
        op.f("ix_remote_sub_agent_provider_provider_name"),
        table_name="remote_sub_agent_provider",
    )
    op.drop_table("remote_sub_agent_provider")
