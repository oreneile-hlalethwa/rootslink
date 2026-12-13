import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, Heart, Image, Globe, RotateCw, MapPin, BadgeCheck, MessageSquareText, Clock, Users, CalendarDays, Pencil, Lock, PlayCircle, Crown } from "lucide-react";
import GoPremiumSheet from "../components/GoPremiumSheet.jsx";
import { RatingBadge } from "../components/Stars.jsx";
import { ReviewItem, ReviewSummary } from "../components/ReviewList.jsx";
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
  const [lessons, setLessons] = useState(null);
  const [premiumSheet, setPremiumSheet] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [reviews, setReviews] = useState(null);
  const [allReviews, setAllReviews] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);

  useEffect(() => {
    api(`/experiences/${id}`)
      .then((e) => {
        setExp(e);
        if (e.kind === "online") loadLessons();
      })
      .catch((err) => setError(err.message));
    api(`/experiences/${id}/reviews?limit=3`)
      .then(setReviews)
      .catch(() => setReviews(null));
    api(`/experiences/${id}/availability?days=30`)
      .then((a) => setNextDate(a.days.find((d) => d.open)?.date || ""))
      .catch(() => setNextDate(""));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (role !== "visitor") return;
    api("/me/saved/ids")
      .then((ids) => setSaved(ids.includes(id)))
      .catch(() => {});
  }, [id, role]);

  function showAllReviews() {
    setAllReviews(true);
    api(`/experiences/${id}/reviews?limit=50`)
      .then(setReviews)
      .catch(() => {});
  }

  async function toggleSave() {
    const next = !saved;
    setSaved(next);
    try {
      await api(`/me/saved/${id}`, { method: next ? "PUT" : "DELETE" });
      toast({ title: next ? "Saved" : "Removed from saved", detail: next ? "Find it under Profile, Saved experiences" : "" });
    } catch (err) {
      setSaved(!next);
      toast({ title: "Couldn't save", detail: err.message });
    }
  }

  function loadLessons() {
    api(`/experiences/${id}/lessons`)
      .then(setLessons)
      .catch(() => setLessons([]));
  }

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
  const soon = (what) => toast({ title: what, detail: "This host hasn't added one" });
  const online = exp.kind === "online";
  const premium = Boolean(profile?.premium_until && new Date(profile.premium_until) > new Date());
  const firstOpen = lessons?.find((l) => !l.locked);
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
        {role === "visitor" && !mine && (
          <button type="button" className={`exp-round ${saved ? "saved" : ""}`} style={{ right: 14 }} aria-label={saved ? "Remove from saved" : "Save"} aria-pressed={saved} onClick={toggleSave}>
            <Heart size={20} fill={saved ? "currentColor" : "none"} />
          </button>
        )}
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
          <button type="button" onClick={() => (exp.vr_url ? navigate(`/experience/${exp.id}/vr`) : soon("No 360 tour yet"))}>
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
            <span className="pill green">{online ? "Learn online" : "Visit in person"}</span>
          </div>
          <h1 className="exp-title">{exp.title}</h1>
          <div className="exp-place">
            <a href="#reviews" className="exp-rating-link" aria-label="See reviews">
              <RatingBadge rating={exp.rating} count={exp.rating_count} />
            </a>
            {place && (
              <>
                <span aria-hidden="true">·</span>
                <MapPin size={14} />
                {place}
              </>
            )}
          </div>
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

        {online ? (
          <section aria-label="Lessons" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: 15 }}>Lessons</h2>
            {lessons === null && <div className="mention-role">Loading lessons...</div>}
            {lessons?.length === 0 && <div className="mention-role">No lessons yet.</div>}
            {lessons?.map((l, i) => (
              <button key={l.id} type="button" className="lesson-row" onClick={() => (l.locked ? setPremiumSheet(true) : navigate(`/lesson/${l.id}`))}>
                <span className="lesson-num">{i + 1}</span>
                <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                  <b>{l.title}</b>
                  <span className="mention-role">{l.duration_seconds >= 60 ? `${Math.round(l.duration_seconds / 60)} min` : `${l.duration_seconds} sec`}</span>
                </span>
                {l.is_free ? <span className="pill green">Free</span> : l.locked ? <span className="lock-pill"><Lock size={12} />Premium</span> : <PlayCircle size={22} color="#B04E26" />}
              </button>
            ))}
          </section>
        ) : (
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
        )}

        {exp.description && (
          <section>
            <h2 style={{ margin: "0 0 6px", fontSize: 15 }}>What you'll do</h2>
            <p className="exp-desc">{exp.description}</p>
          </section>
        )}

        {(host.community_story || host.community_photos?.length > 0) && (
          <section className="community-block" aria-label="Community history">
            <h2 style={{ margin: 0, fontSize: 15 }}>The story of {host.community || "this community"}</h2>
            {host.community_photos?.length > 0 && (
              <div className="community-photos">
                {host.community_photos.map((p) => (
                  <img key={p} src={sized(p, 400)} alt="" loading="lazy" />
                ))}
              </div>
            )}
            {host.community_story && (
              <>
                <p className={`exp-desc ${storyOpen ? "" : "clamp"}`}>{host.community_story}</p>
                {host.community_story.length > 280 && (
                  <button type="button" className="link" style={{ border: 0, background: "none", padding: 0, fontSize: 13, alignSelf: "flex-start" }} onClick={() => setStoryOpen(!storyOpen)}>
                    {storyOpen ? "Show less" : "Read more"}
                  </button>
                )}
              </>
            )}
          </section>
        )}

        <section id="reviews" aria-label="Reviews" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 15 }}>Reviews</h2>
          {reviews && reviews.count > 0 ? (
            <>
              <ReviewSummary page={reviews} />
              {reviews.reviews.map((r) => (
                <ReviewItem key={r.id} review={r} hostName={host.full_name.split(" ")[0]} />
              ))}
              {!allReviews && reviews.count > reviews.reviews.length && (
                <button type="button" className="btn-outline" onClick={showAllReviews}>
                  See all {reviews.count} reviews
                </button>
              )}
            </>
          ) : (
            <div className="mention-role">{online ? "No reviews yet." : "No reviews yet. Visitors can rate it after their visit."}</div>
          )}
        </section>
      </main>

      <footer className="exp-bar">
        <span style={{ flex: 1 }}>
          {online ? (
            <>
              <span className="exp-price">{premium ? "Premium" : firstOpen ? "Free to start" : "R49 / month"}</span>
              <span className="mention-role">{premium ? "Every lesson unlocked" : "All lessons with Premium"}</span>
            </>
          ) : (
            <>
              <span className="exp-price">{rand(exp.price)}</span>
              <span className="mention-role">per person</span>
            </>
          )}
        </span>
        {mine ? (
          <>
            {online && (
              <button type="button" className="vr-ghost" style={{ background: "var(--cream)", color: "var(--text)" }} onClick={() => navigate(`/host/listings/${exp.id}/lessons`)}>
                Lessons
              </button>
            )}
          <button type="button" className="exp-book" onClick={() => navigate(`/host/listings/${exp.id}/edit`)}>
            <Pencil size={18} />
            Edit
          </button>
          </>
        ) : online ? (
          firstOpen ? (
            <button type="button" className="exp-book" onClick={() => navigate(`/lesson/${firstOpen.id}`)}>
              <PlayCircle size={18} />
              {premium ? "Start learning" : "Watch free lesson"}
            </button>
          ) : (
            <button type="button" className="exp-book" onClick={() => setPremiumSheet(true)}>
              <Crown size={18} />
              Go Premium
            </button>
          )
        ) : role === "visitor" ? (
          <button type="button" className="exp-book" onClick={() => navigate(`/experience/${exp.id}/book`)} disabled={nextDate === ""}>
            {nextDate === "" ? "No dates yet" : "Book"}
          </button>
        ) : null}
      </footer>

      {premiumSheet && (
        <GoPremiumSheet
          onClose={() => setPremiumSheet(false)}
          onDone={() => {
            setPremiumSheet(false);
            loadLessons();
          }}
        />
      )}
    </div>
  );
}