"""learn online: experience kind, lessons and watch time

Revision ID: 0009
Revises: 0008
Create Date: 2026-12-13

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0009"
down_revision: Union[str, None] = "0008"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

UUID = postgresql.UUID(as_uuid=True)
TS = sa.DateTime(timezone=True)


def upgrade() -> None:
    op.add_column("experiences", sa.Column("kind", sa.String(10), nullable=False, server_default="visit"))

    op.create_table(
        "lessons",
        sa.Column("id", UUID, primary_key=True),
        sa.Column("experience_id", UUID, sa.ForeignKey("experiences.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(120), nullable=False),
        sa.Column("needs", sa.String(300), nullable=False, server_default=""),
        sa.Column("video_url", sa.String(500), nullable=False),
        sa.Column("duration_seconds", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("position", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("is_free", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", TS, server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_lessons_experience_id", "lessons", ["experience_id"])

    op.create_table(
        "lesson_watches",
        sa.Column("user_id", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("lesson_id", UUID, sa.ForeignKey("lessons.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("month", sa.String(7), primary_key=True),
        sa.Column("seconds", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("updated_at", TS, server_default=sa.func.now(), nullable=False),
    )

    # Only FastAPI reads these tables, never the browser directly
    for table in ("lessons", "lesson_watches"):
        op.execute(f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("lesson_watches")
    op.drop_table("lessons")
    op.drop_column("experiences", "kind")