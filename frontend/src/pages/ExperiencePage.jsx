import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, Image, Globe, RotateCw, MapPin, BadgeCheck, MessageSquareText, Clock, Users, CalendarDays, Pencil } from "lucide-react";
import Avatar from "../components/Avatar.jsx";
import { api } from "../lib/api.js";
import { sized } from "../lib/upload.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { rand, duration } from "../utils/format.js";

const dayName = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-ZA", { weekday: "short", day: "numeric", month: "short" });

// The hub for one experience: media tabs, host, details and the Book bar
export default function ExperiencePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { profile, role } = useAuth();
  const [exp, setExp] = useState(null);
  const [nextDate, setNextDate] = useState(null);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/experiences/${id}`)
      .then(setExp)
      .catch((err) => setError(err.message));
    api(`/experiences/${id}/availability?days=30`)
      .then((a) => setNextDate(a.days.find((d) => d.open)?.date || ""))
      .catch(() => setNextDate(""));
  }, [id]);

  if (error) {
    return (
      <div className="screen">
        <div className="empty-state" style={{ paddingTop: 80 }}>
          {error}
        </div>
      </div>
    );
  }
  if (!exp) return <div className="empty-state" style={{ paddingTop: 80 }}>Loading...</div>;

  const host = exp.host;
  const mine = profile?.id === host.id;
  const place = [host.community, host.province].filter(Boolean).join(", ");
  const soon = (what) => toast({ title: what, detail: "Coming in the next update" });
  const photos = exp.photos?.length ? exp.photos : exp.image_url ? [exp.image_url] : [];
  const open4D = () => (exp.story ? navigate(`/experience/${exp.id}/story`) : toast({ title: "No 4D Story yet", detail: "This host hasn't made one" }));

  return (
    <div className="exp-screen">
      <section className="exp-hero" aria-label="Experience media">
        {photos.length ? (
          <div className="exp-photos" onScroll={(e) => setPhotoIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
            {photos.map((p, i) => (
              <img key={p} src={sized(p, 900)} alt={i === 0 ? exp.title : `${exp.title}, photo ${i + 1}`} loading={i ? "lazy" : "eager"} />
            ))}
          </div>
        ) : (
          <div className="exp-hero-empty">
            <Image size={40} />
            <span>{exp.category}</span>
          </div>
        )}
        <button type="button" className="exp-round" style={{ left: 14 }} aria-label="Back" onClick={() => navigate(-1)}>
          <ChevronLeft size={22} />
        </button>
        {photos.length > 1 && (
          <span className="exp-count">
            {photoIndex + 1} / {photos.length}
          </span>
        )}
        <nav className="exp-tabs" aria-label="Media">
          <button type="button" className="on" aria-current="true">
            <Image size={15} />
            Photos
          </button>
          <button type="button" onClick={() => soon("360 VR tour")}>
            <Globe size={15} />
            360 VR
          </button>
          <button type="button" onClick={open4D}>
            <RotateCw size={15} />
            4D Story
          </button>
        </nav>
      </section>

      <main className="exp-body">
        <div>
          <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
            <span className="pill ochre">{exp.category}</span>
            <span className="pill green">Visit in person</span>
          </div>
          <h1 className="exp-title">{exp.title}</h1>
          {place && (
            <div className="exp-place">
              <MapPin size={14} />
              {place}
            </div>
          )}
        </div>

        <div className="exp-host">
          <Avatar name={host.full_name} url={host.avatar_url} size={44} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="mention-name" style={{ fontSize: 15 }}>
              {host.full_name}
              {host.verification_status === "verified" && <BadgeCheck size={16} fill="#2F5D46" color="#FFFFFF" aria-label="Verified host" />}
            </span>
            <span className="mention-role">{host.verification_status === "verified" ? "Verified host" : "Host"}</span>
          </span>
          {!mine && (
            <button type="button" className="msg-host-btn" style={{ margin: 0 }} onClick={() => navigate(`/messages/${host.id}?experience=${exp.id}`)}>
              <MessageSquareText size={15} />
              Ask
            </button>
          )}
        </div>

        <div className="exp-facts">
          <div>
            <Clock size={16} />
            <span>Duration</span>
            <b>{duration(exp.duration_minutes)}</b>
          </div>
          <div>
            <Users size={16} />
            <span>Group</span>
            <b>Up to {exp.max_guests}</b>
          </div>
          <div>
            <CalendarDays size={16} />
            <span>Next date</span>
            <b>{nextDate === null ? "..." : nextDate ? dayName(nextDate) : "None yet"}</b>
          </div>
        </div>

        {exp.description && (
          <section>
            <h2 style={{ margin: "0 0 6px", fontSize: 15 }}>What you'll do</h2>
            <p className="exp-desc">{exp.description}</p>
          </section>
        )}
      </main>

      <footer className="exp-bar">
        <span style={{ flex: 1 }}>
          <span className="exp-price">{rand(exp.price)}</span>
          <span className="mention-role">per person</span>
        </span>
        {mine ? (
          <button type="button" className="exp-book" onClick={() => navigate(`/host/listings/${exp.id}/edit`)}>
            <Pencil size={18} />
            Edit
          </button>
        ) : role === "visitor" ? (
          <button type="button" className="exp-book" onClick={() => navigate(`/experience/${exp.id}/book`)} disabled={nextDate === ""}>
            {nextDate === "" ? "No dates yet" : "Book"}
          </button>
        ) : null}
      </footer>
    </div>
  );
}