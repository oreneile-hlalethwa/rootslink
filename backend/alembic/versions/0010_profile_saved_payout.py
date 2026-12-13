"""profile bio, saved experiences and payout details

Revision ID: 0010
Revises: 0009
Create Date: 2026-12-13

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0010"
down_revision: Union[str, None] = "0009"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

UUID = postgresql.UUID(as_uuid=True)
TS = sa.DateTime(timezone=True)


def upgrade() -> None:
    op.add_column("profiles", sa.Column("bio", sa.Text(), nullable=False, server_default=""))

    op.create_table(
        "saved_experiences",
        sa.Column("user_id", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("experience_id", UUID, sa.ForeignKey("experiences.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("created_at", TS, server_default=sa.func.now(), nullable=False),
    )

    op.create_table(
        "payout_accounts",
        sa.Column("user_id", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("bank", sa.String(40), nullable=False),
        sa.Column("holder", sa.String(120), nullable=False),
        sa.Column("account_type", sa.String(20), nullable=False),
        sa.Column("account_number", sa.String(20), nullable=False),
        sa.Column("branch_code", sa.String(10), nullable=False),
        sa.Column("updated_at", TS, server_default=sa.func.now(), nullable=False),
    )

    # Only FastAPI reads these tables, never the browser directly
    for table in ("saved_experiences", "payout_accounts"):
        op.execute(f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("payout_accounts")
    op.drop_table("saved_experiences")
    op.drop_column("profiles", "bio")