"""add_active_profile_unique_index

Revision ID: ae373c0333e8
Revises: cad48fa3e34c
Create Date: 2026-12-12 15:46:06.778232
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'ae373c0333e8'
down_revision: Union[str, Sequence[str], None] = 'cad48fa3e34c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_index(
        "uq_patient_profiles_one_active_per_user",
        "patient_profiles",
        ["user_id"],
        unique=True,
        sqlite_where=sa.text("is_active = 1"),
        postgresql_where=sa.text("is_active IS TRUE"),
    )


def downgrade() -> None:
    op.drop_index("uq_patient_profiles_one_active_per_user", table_name="patient_profiles")
