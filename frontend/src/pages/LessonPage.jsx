import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Lock, Crown, BadgeCheck, MessageSquareText, Package } from "lucide-react";
import PageHeader from "../components/PageHeader.jsx";
import Avatar from "../components/Avatar.jsx";
import GoPremiumSheet from "../components/GoPremiumSheet.jsx";
import { api } from "../lib/api.js";

const minutes = (s) => (s >= 60 ? `${Math.round(s / 60)} min` : `${s} sec`);
const REPORT_EVERY = 15; // seconds of watching between reports

// Watch one lesson. Locked lessons show the Premium offer instead of the video.
export default function LessonPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [lesson, setLesson] = useState(null);
  const [others, setOthers] = useState([]);
  const [error, setError] = useState("");
  const [premiumSheet, setPremiumSheet] = useState(false);
  const watched = useRef(0);
  const lastTime = useRef(0);

  function load() {
    api(`/lessons/${id}`)
      .then((l) => {
        setLesson(l);
        return api(`/experiences/${l.experience_id}/lessons`).then(setOthers);
      })
      .catch((err) => setError(err.message));
  }

  useEffect(() => {
    watched.current = 0;
    lastTime.current = 0;
    load();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Count real watching time (not skipping) and report it, so hosts are paid fairly
  function onTime(e) {
    const t = e.currentTarget.currentTime;
    const step = t - lastTime.current;
    lastTime.current = t;
    if (step > 0 && step < 2) {
      watched.current += step;
      if (watched.current >= REPORT_EVERY) {
        const seconds = Math.floor(watched.current);
        watched.current -= seconds;
        api(`/lessons/${id}/watch`, { method: "POST", body: { seconds } }).catch(() => {});
      }
    }
  }

  if (error) return <div className="empty-state" style={{ paddingTop: 80 }}>{error}</div>;
  if (!lesson) return <div className="empty-state" style={{ paddingTop: 80 }}>Loading lesson...</div>;

  const next = others.find((l) => l.position > lesson.position);

  return (
    <div className="screen">
      <PageHeader title="Lesson" onBack={() => navigate(-1)} />
      <main className="screen-body" style={{ padding: 0 }}>
        {lesson.locked ? (
          <div className="lesson-locked">
            <Lock size={30} />
            <b>This lesson is for Premium members</b>
            <span>Watch every lesson from every host for R49 a month. Hosts earn each time you watch.</span>
            <button type="button" className="vr-gold" onClick={() => setPremiumSheet(true)}>
              <Crown size={18} />
              Go Premium
            </button>
          </div>
        ) : (
          <video key={lesson.id} className="lesson-video" src={lesson.video_url} controls playsInline preload="metadata" onTimeUpdate={onTime} />
        )}

        <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <div className="mention-role">
              {lesson.experience_title} · {minutes(lesson.duration_seconds)}
              {lesson.is_free && " · Free"}
            </div>
            <h1 className="exp-title" style={{ fontSize: 22, marginTop: 4 }}>
              {lesson.title}
            </h1>
          </div>

          {lesson.needs && (
            <div className="file-row" style={{ alignItems: "flex-start" }}>
              <Package size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <b style={{ display: "block", fontSize: 13 }}>What you need</b>
                {lesson.needs}
              </span>
            </div>
          )}

          <div className="exp-host">
            <Avatar name={lesson.host.full_name} url={lesson.host.avatar_url} size={40} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="mention-name" style={{ fontSize: 14 }}>
                {lesson.host.full_name}
                {lesson.host.verification_status === "verified" && <BadgeCheck size={15} fill="#2F5D46" color="#FFFFFF" />}
              </span>
              <span className="mention-role">Your teacher</span>
            </span>
            <button type="button" className="msg-host-btn" style={{ margin: 0 }} onClick={() => navigate(`/messages/${lesson.host.id}?experience=${lesson.experience_id}`)}>
              <MessageSquareText size={15} />
              Ask
            </button>
          </div>

          {next && (
            <button type="button" className="btn-dark" onClick={() => navigate(`/lesson/${next.id}`, { replace: true })}>
              Next lesson: {next.title}
            </button>
          )}
        </div>
      </main>

      {premiumSheet && (
        <GoPremiumSheet
          onClose={() => setPremiumSheet(false)}
          onDone={() => {
            setPremiumSheet(false);
            load();
          }}
        />
      )}
    </div>
  );
}