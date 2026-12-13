"""experience photos and 4D Story

Revision ID: 0008
Revises: 0007
Create Date: 2026-12-13

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0008"
down_revision: Union[str, None] = "0007"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("experiences", sa.Column("photos", postgresql.JSONB(), nullable=False, server_default="[]"))
    op.add_column("experiences", sa.Column("story", postgresql.JSONB(), nullable=True))


def downgrade() -> None:
    op.drop_column("experiences", "story")
    op.drop_column("experiences", "photos")