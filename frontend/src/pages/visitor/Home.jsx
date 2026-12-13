import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Heart, MessageCircle, Send, Eye, BadgeCheck, Ellipsis, MessageSquareText } from "lucide-react";
import TopBar from "../../components/TopBar.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import PostCard from "../../components/PostCard.jsx";
import Avatar from "../../components/Avatar.jsx";
import { api } from "../../lib/api.js";
import { rand, duration, initials, avatarColour } from "../../utils/format.js";
import { RatingBadge } from "../../components/Stars.jsx";
import { useToast } from "../../context/ToastContext.jsx";

// A bookable experience card (for experiences that hosts listed)
function ExperienceCard({ exp, saved, onToggleSave }) {
  const navigate = useNavigate();
  const host = exp.host;
  const place = [host.community, host.province].filter(Boolean).join(", ");

  return (
    <article>
      <div className="post-head">
        <div className="avatar" style={{ background: avatarColour(host.full_name) }}>
          {initials(host.full_name)}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="post-name">
            {host.full_name}
            {host.verification_status === "verified" && (
              <BadgeCheck size={16} fill="#2F5D46" color="#FFFFFF" aria-label="Verified host" />
            )}
          </div>
          {place && <div className="post-place">{place}</div>}
        </div>
        <button type="button" className="icon-btn" aria-label="More options">
          <Ellipsis size={20} />
        </button>
      </div>

      <div className="post-media" onClick={() => navigate(`/experience/${exp.id}`)} style={{ cursor: "pointer" }}>
        {exp.image_url ? <img src={exp.image_url} alt={exp.title} /> : exp.category}
        {exp.vr_url && (
          <a href={exp.vr_url} target="_blank" rel="noreferrer" className="vr-chip">
            <Eye size={16} />
            Free VR preview
          </a>
        )}
        <span className="tag-chip">{exp.category}</span>
      </div>

      <div className="post-actions">
        <button
          type="button"
          className="icon-btn"
          aria-label={saved ? "Remove from saved" : "Save"}
          aria-pressed={saved}
          onClick={onToggleSave}
          style={{ color: saved ? "var(--terracotta)" : "var(--text)" }}
        >
          <Heart size={24} fill={saved ? "currentColor" : "none"} />
        </button>
        <div style={{ flex: 1 }} />
        <button type="button" className="msg-host-btn" onClick={() => navigate(`/messages/${host.id}?experience=${exp.id}`)}>
          <MessageSquareText size={16} />
          Ask host
        </button>
        <button type="button" className="book-btn" onClick={() => navigate(`/experience/${exp.id}`)}>
          {exp.kind === "online" ? "Watch lessons" : `Book · ${rand(exp.price)}`}
        </button>
      </div>

      <div className="post-caption">
        <div style={{ fontWeight: 600, marginBottom: 2, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <span>
            {exp.title}
            {exp.kind !== "online" && ` · ${duration(exp.duration_minutes)}`}
          </span>
          {exp.rating && <RatingBadge rating={exp.rating} count={exp.rating_count} size={13} />}
        </div>
        {exp.description && (
          <div>
            <b>{host.full_name}</b> {exp.description}
          </div>
        )}
      </div>
    </article>
  );
}

export default function VisitorHome() {
  const [posts, setPosts] = useState([]);
  const [experiences, setExperiences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savedIds, setSavedIds] = useState(() => new Set());
  const toast = useToast();

  useEffect(() => {
    Promise.all([api("/posts"), api("/experiences")])
      .then(([p, e]) => {
        setPosts(p);
        setExperiences(e);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
    api("/me/saved/ids")
      .then((ids) => setSavedIds(new Set(ids)))
      .catch(() => {});
  }, []);

  async function toggleSave(id) {
    const next = !savedIds.has(id);
    const flip = (on) =>
      setSavedIds((s) => {
        const copy = new Set(s);
        if (on) copy.add(id);
        else copy.delete(id);
        return copy;
      });
    flip(next);
    try {
      await api(`/me/saved/${id}`, { method: next ? "PUT" : "DELETE" });
      if (next) toast({ title: "Saved", detail: "Find it under Profile, Saved experiences" });
    } catch (err) {
      flip(!next);
      toast({ title: "Couldn't save", detail: err.message });
    }
  }

  // Posts and experiences in one feed, newest first
  const feed = [
    ...posts.map((p) => ({ kind: "post", at: p.created_at, item: p })),
    ...experiences.map((e) => ({ kind: "exp", at: e.created_at, item: e })),
  ].sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));

  // One story circle per host who has posted or listed something
  const hosts = [
    ...new Map(
      [...posts.map((p) => p.author), ...experiences.map((e) => e.host)].map((h) => [h.id, h])
    ).values(),
  ];

  return (
    <div className="screen">
      <TopBar role="visitor" />

      <main className="screen-body">
        {hosts.length > 0 && (
          <section className="stories" aria-label="Hosts">
            {hosts.map((h) => (
              <button key={h.id} type="button" className="story">
                <div className="story-ring">
                  <Avatar name={h.full_name} url={h.avatar_url} size={58} className="story-avatar" />
                </div>
                <span className="story-name">{h.full_name.split(" ")[0]}</span>
              </button>
            ))}
          </section>
        )}

        {error && (
          <div className="form-message error" role="alert" style={{ margin: 16 }}>
            {error}
          </div>
        )}

        {loading ? (
          <div className="empty-state">Loading your feed...</div>
        ) : feed.length === 0 && !error ? (
          <div className="empty-state">Nothing here yet. When hosts share posts and experiences, they'll appear here.</div>
        ) : (
          feed.map(({ kind, item }) =>
            kind === "post" ? (
              <PostCard key={`p${item.id}`} post={item} onDeleted={(id) => setPosts((list) => list.filter((x) => x.id !== id))} />
            ) : (
              <ExperienceCard key={`e${item.id}`} exp={item} saved={savedIds.has(item.id)} onToggleSave={() => toggleSave(item.id)} />
            )
          )
        )}
      </main>

      <BottomNav role="visitor" />
    </div>
  );
}