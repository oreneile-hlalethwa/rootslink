"""direct messages, message requests, deleting, blocks, reports and notifications

Revision ID: 0006
Revises: 0005
Create Date: 2026-12-12

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0006"
down_revision: Union[str, None] = "0005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

UUID = postgresql.UUID(as_uuid=True)
TS = sa.DateTime(timezone=True)


def upgrade() -> None:
    op.create_table(
        "conversations",
        sa.Column("id", UUID, primary_key=True),
        sa.Column("user_a", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_b", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("status", sa.String(10), nullable=False),
        sa.Column("started_by", UUID, nullable=False),
        sa.Column("last_message_at", TS, nullable=True),
        sa.Column("last_sender_id", UUID, nullable=True),
        sa.Column("last_preview", sa.String(120), nullable=False),
        sa.Column("a_read_at", TS, nullable=True),
        sa.Column("b_read_at", TS, nullable=True),
        sa.Column("a_cleared_at", TS, nullable=True),
        sa.Column("b_cleared_at", TS, nullable=True),
        sa.Column("a_hidden", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("b_hidden", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", TS, server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("user_a", "user_b", name="uq_conversations_pair"),
    )
    op.create_index("ix_conversations_user_a", "conversations", ["user_a"])
    op.create_index("ix_conversations_user_b", "conversations", ["user_b"])
    op.create_index("ix_conversations_last_message_at", "conversations", ["last_message_at"])

    op.create_table(
        "messages",
        sa.Column("id", UUID, primary_key=True),
        sa.Column("conversation_id", UUID, sa.ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sender_id", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("post_id", UUID, sa.ForeignKey("posts.id", ondelete="SET NULL"), nullable=True),
        sa.Column("experience_id", UUID, sa.ForeignKey("experiences.id", ondelete="SET NULL"), nullable=True),
        sa.Column("deleted", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", TS, server_default=sa.func.now(), nullable=False),
    )
    op.create_table(
        "hidden_messages",
        sa.Column("message_id", UUID, sa.ForeignKey("messages.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("user_id", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), primary_key=True),
    )
    op.create_index("ix_messages_conversation_id", "messages", ["conversation_id"])
    op.create_index("ix_messages_created_at", "messages", ["created_at"])

    op.create_table(
        "blocks",
        sa.Column("blocker_id", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("blocked_id", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("created_at", TS, server_default=sa.func.now(), nullable=False),
    )

    op.create_table(
        "reports",
        sa.Column("id", UUID, primary_key=True),
        sa.Column("reporter_id", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("reported_id", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("reason", sa.String(500), nullable=False),
        sa.Column("created_at", TS, server_default=sa.func.now(), nullable=False),
    )

    op.create_table(
        "notifications",
        sa.Column("id", UUID, primary_key=True),
        sa.Column("user_id", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("actor_id", UUID, sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=True),
        sa.Column("kind", sa.String(20), nullable=False),
        sa.Column("text", sa.String(200), nullable=False),
        sa.Column("post_id", UUID, sa.ForeignKey("posts.id", ondelete="CASCADE"), nullable=True),
        sa.Column("read", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", TS, server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_notifications_user_id", "notifications", ["user_id"])
    op.create_index("ix_notifications_created_at", "notifications", ["created_at"])

    # Only FastAPI reads these tables, never the browser directly
    for table in ("conversations", "messages", "hidden_messages", "blocks", "reports", "notifications"):
        op.execute(f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("notifications")
    op.drop_table("reports")
    op.drop_table("blocks")
    op.drop_table("hidden_messages")
    op.drop_table("messages")
    op.drop_table("conversations")