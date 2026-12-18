# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

"""A GTM schedule belongs to a Space, not a Session, so trigger.project_id may be empty.

Revision ID: trigger_project_optional
Revises: provider_execution_revision
"""

import sqlalchemy as sa

from alembic import op

revision = "trigger_project_optional"
down_revision = "provider_execution_revision"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("trigger") as batch:
        batch.alter_column("project_id", existing_type=sa.String(), nullable=True)


def downgrade():
    # GTM schedules have no Session to fall back to, so they go with the downgrade.
    op.execute(
        "DELETE FROM trigger_execution WHERE trigger_id IN (SELECT id FROM trigger WHERE project_id IS NULL)"
    )
    op.execute("DELETE FROM trigger WHERE project_id IS NULL")
    with op.batch_alter_table("trigger") as batch:
        batch.alter_column("project_id", existing_type=sa.String(), nullable=False)
