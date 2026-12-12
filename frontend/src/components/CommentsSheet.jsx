import { useEffect, useRef, useState } from "react";
import { SendHorizontal, Trash2 } from "lucide-react";
import BottomSheet from "./BottomSheet.jsx";
import Avatar from "./Avatar.jsx";
import RichText from "./RichText.jsx";
import MentionInput, { activeMentions } from "./MentionInput.jsx";
import { api } from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { timeAgo } from "../utils/format.js";

// Comments under a post. Type @ and a name to tag someone.
export default function CommentsSheet({ post, onClose, onCountChange }) {
  const { profile } = useAuth();
  const [comments, setComments] = useState(null);
  const [text, setText] = useState("");
  const [mentions, setMentions] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const listEnd = useRef(null);

  useEffect(() => {
    api(`/posts/${post.id}/comments`)
      .then(setComments)
      .catch((err) => setError(err.message));
  }, [post.id]);

  useEffect(() => {
    listEnd.current?.scrollIntoView({ block: "end" });
  }, [comments]);

  async function send(e) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError("");
    try {
      const comment = await api(`/posts/${post.id}/comments`, {
        method: "POST",
        body: { body, mentions: activeMentions(body, mentions) },
      });
      const next = [...(comments || []), comment];
      setComments(next);
      onCountChange?.(next.length);
      setText("");
      setMentions([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  async function remove(id) {
    await api(`/comments/${id}`, { method: "DELETE" }).catch(() => {});
    const next = comments.filter((c) => c.id !== id);
    setComments(next);
    onCountChange?.(next.length);
  }

  return (
    <BottomSheet title="Comments" onClose={onClose}>
      <div className="comment-list">
        {comments === null && !error && <div className="empty-state">Loading comments...</div>}
        {comments?.length === 0 && <div className="empty-state">No comments yet. Be the first.</div>}
        {comments?.map((c) => (
          <div key={c.id} className="comment">
            <Avatar name={c.author.full_name} url={c.author.avatar_url} size={34} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="comment-body">
                <b>{c.author.full_name}</b> <RichText text={c.body} mentions={c.mentions} />
              </div>
              <div className="comment-time">{timeAgo(c.created_at)}</div>
            </div>
            {(c.author.id === profile?.id || post.author.id === profile?.id) && (
              <button type="button" className="icon-btn" aria-label="Delete comment" onClick={() => remove(c.id)} style={{ width: 32, height: 32 }}>
                <Trash2 size={16} color="#9A9A9A" />
              </button>
            )}
          </div>
        ))}
        <div ref={listEnd} />
      </div>

      {error && <div className="form-message error">{error}</div>}

      <form className="comment-form" onSubmit={send}>
        <Avatar name={profile?.full_name} url={profile?.avatar_url} size={34} />
        <MentionInput
          value={text}
          onChange={setText}
          mentions={mentions}
          onMentionsChange={setMentions}
          placeholder="Add a comment... type @ to tag"
          maxLength={1000}
          aria-label="Write a comment"
          className="comment-input"
        />
        <button type="submit" className="icon-btn send-btn" aria-label="Post comment" disabled={!text.trim() || sending}>
          <SendHorizontal size={20} />
        </button>
      </form>
    </BottomSheet>
  );
}