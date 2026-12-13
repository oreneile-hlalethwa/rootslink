"""reviews, community history and experience views

Revision ID: 0012
Revises: 0011
Create Date: 2026-12-13

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0012"
down_revision: Union[str, None] = "0011"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

UUID = postgresql.UUID(as_uuid=True)
TS = sa.DateTime(timezone=True)


def upgrade() -> None:
    op.add_column("profiles", sa.Column("community_story", sa.Text(), nullable=False, server_default=""))
    op.add_column("profiles", sa.Column("community_photos", postgresql.JSONB(), nullable=False, server_default="[]"))
    op.add_column("experiences", sa.Column("rating_total", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("experiences", sa.Column("rating_count", sa.Integer(), nullable=False, server_default="0"))

    op.create_table(
        "reviews",
        sa.Column("id", UUID, primary_key=True),
        sa.Column("booking_id", UUID, sa.ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("experience_id", UUID, sa.ForeignKey("experiences.id", ondelete="CASCADE"), nullable=False),
        sa.Column("host_id", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("visitor_id", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("rating", sa.Integer(), nullable=False),
        sa.Column("comment", sa.Text(), nullable=False, server_default=""),
        sa.Column("reply", sa.Text(), nullable=True),
        sa.Column("replied_at", TS, nullable=True),
        sa.Column("created_at", TS, server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("rating BETWEEN 1 AND 5", name="ck_reviews_rating"),
    )
    op.create_index("ix_reviews_experience_id", "reviews", ["experience_id"])
    op.create_index("ix_reviews_host_id", "reviews", ["host_id"])
    op.create_index("ix_reviews_created_at", "reviews", ["created_at"])

    op.create_table(
        "experience_views",
        sa.Column("experience_id", UUID, sa.ForeignKey("experiences.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("viewer_id", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("day", sa.Date(), primary_key=True),
    )
    op.create_index("ix_experience_views_day", "experience_views", ["day"])

    # Only FastAPI reads these tables, never the browser directly
    for table in ("reviews", "experience_views"):
        op.execute(f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("experience_views")
    op.drop_table("reviews")
    op.drop_column("experiences", "rating_count")
    op.drop_column("experiences", "rating_total")
    op.drop_column("profiles", "community_photos")
    op.drop_column("profiles", "community_story")