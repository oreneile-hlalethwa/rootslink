"""bookings and experience availability (days and start times)

Revision ID: 0007
Revises: 0006
Create Date: 2026-12-13

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0007"
down_revision: Union[str, None] = "0006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

UUID = postgresql.UUID(as_uuid=True)
TS = sa.DateTime(timezone=True)


def upgrade() -> None:
    op.add_column("experiences", sa.Column("weekdays", postgresql.JSONB(), nullable=False, server_default="[0,1,2,3,4,5,6]"))
    op.add_column("experiences", sa.Column("slot_times", postgresql.JSONB(), nullable=False, server_default='["09:00"]'))

    op.create_table(
        "bookings",
        sa.Column("id", UUID, primary_key=True),
        sa.Column("experience_id", UUID, sa.ForeignKey("experiences.id", ondelete="CASCADE"), nullable=False),
        sa.Column("visitor_id", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("host_id", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("time", sa.String(5), nullable=False),
        sa.Column("guests", sa.Integer(), nullable=False),
        sa.Column("unit_price_cents", sa.BigInteger(), nullable=False),
        sa.Column("subtotal_cents", sa.BigInteger(), nullable=False),
        sa.Column("booking_fee_cents", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("total_cents", sa.BigInteger(), nullable=False),
        sa.Column("method", sa.String(10), nullable=False),
        sa.Column("card_label", sa.String(40), nullable=True),
        sa.Column("status", sa.String(12), nullable=False),
        sa.Column("reference", sa.String(20), nullable=False),
        sa.Column("created_at", TS, server_default=sa.func.now(), nullable=False),
        sa.Column("decided_at", TS, nullable=True),
    )
    for col in ("experience_id", "visitor_id", "host_id", "date"):
        op.create_index(f"ix_bookings_{col}", "bookings", [col])

    # Only FastAPI reads this table, never the browser directly
    op.execute("ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("bookings")
    op.drop_column("experiences", "slot_times")
    op.drop_column("experiences", "weekdays")