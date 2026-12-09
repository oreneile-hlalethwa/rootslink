"""create profiles table

Revision ID: 0001
Revises:
Create Date: 2026-12-09

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "profiles",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("role", sa.String(20), nullable=False),
        sa.Column("full_name", sa.String(120), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("phone", sa.String(30), nullable=False),
        sa.Column("country", sa.String(80), nullable=True),
        sa.Column("interests", postgresql.JSONB(), nullable=False),
        sa.Column("province", sa.String(40), nullable=True),
        sa.Column("community", sa.String(120), nullable=True),
        sa.Column("offerings", postgresql.JSONB(), nullable=False),
        sa.Column("languages", sa.String(200), nullable=True),
        sa.Column("verification_status", sa.String(20), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    # If the login account is deleted in Supabase, delete the profile too
    op.create_foreign_key(
        "profiles_id_fkey", "profiles", "users", ["id"], ["id"], referent_schema="auth", ondelete="CASCADE"
    )
    # Block direct browser access to this table: only FastAPI (the database owner) can read it
    op.execute("ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("profiles")
