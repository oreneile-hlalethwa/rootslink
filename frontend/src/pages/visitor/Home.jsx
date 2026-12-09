import { useEffect, useState } from "react";
import { Heart, MessageCircle, Send, Eye, BadgeCheck, Ellipsis } from "lucide-react";
import TopBar from "../../components/TopBar.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import { api } from "../../lib/api.js";
import { rand, duration, initials, avatarColour } from "../../utils/format.js";

function Post({ exp }) {
  const [liked, setLiked] = useState(false);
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

      <div className="post-media">
        {exp.image_url ? <img src={exp.image_url} alt={exp.title} /> : "[EXPERIENCE PHOTO]"}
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
          aria-label="Like"
          aria-pressed={liked}
          onClick={() => setLiked(!liked)}
          style={{ color: liked ? "var(--terracotta)" : "var(--text)" }}
        >
          <Heart size={24} fill={liked ? "currentColor" : "none"} />
        </button>
        <button type="button" className="icon-btn" aria-label="Reviews">
          <MessageCircle size={24} />
        </button>
        <button type="button" className="icon-btn" aria-label="Share">
          <Send size={24} />
        </button>
        <div style={{ flex: 1 }} />
        <button type="button" className="book-btn">
          Book · {rand(exp.price)}
        </button>
      </div>

      <div className="post-caption">
        <div style={{ fontWeight: 600, marginBottom: 2 }}>
          {exp.title} · {duration(exp.duration_minutes)}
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
  const [experiences, setExperiences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/experiences")
      .then(setExperiences)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  // One story circle per host who has a live experience
  const hosts = [...new Map(experiences.map((e) => [e.host.id, e.host])).values()];

  return (
    <div className="screen">
      <TopBar role="visitor" />

      <main className="screen-body">
        {hosts.length > 0 && (
          <section className="stories" aria-label="Hosts">
            {hosts.map((h) => (
              <button key={h.id} type="button" className="story">
                <div className="story-ring">
                  <div className="story-avatar" style={{ background: avatarColour(h.full_name) }}>
                    {initials(h.full_name).slice(0, 1)}
                  </div>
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
          <div className="empty-state">Loading experiences...</div>
        ) : experiences.length === 0 && !error ? (
          <div className="empty-state">
            No experiences yet. When hosts publish their experiences, they'll appear here.
          </div>
        ) : (
          experiences.map((exp) => <Post key={exp.id} exp={exp} />)
        )}
      </main>

      <BottomNav role="visitor" />
    </div>
  );
}