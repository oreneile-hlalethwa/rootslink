import { useNavigate } from "react-router-dom";
import { MapPin, ShieldAlert, ShieldCheck, ChevronRight, BookOpen, Landmark, Star, PiggyBank, CalendarCheck, CircleHelp, LogOut } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import MenuRow from "../../components/MenuRow.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useEffect, useState } from "react";
import AvatarPicker from "../../components/AvatarPicker.jsx";
import { api } from "../../lib/api.js";
import { sized } from "../../lib/upload.js";

export default function HostProfile() {
  const navigate = useNavigate();
  const { profile, fullName, signOut } = useAuth();
  const verified = profile?.verification_status === "verified";
  const place = [profile?.community, profile?.province].filter(Boolean).join(", ");
  const [posts, setPosts] = useState(null);

  useEffect(() => {
    if (!profile?.id) return;
    api(`/posts?author_id=${profile.id}&limit=30`)
      .then(setPosts)
      .catch(() => setPosts([]));
  }, [profile?.id]);

  async function handleLogout() {
    await signOut();
    navigate("/welcome", { replace: true });
  }

  return (
    <div className="screen">
      <PageHeader title="Profile" />

      <main className="screen-body host-body" style={{ gap: 14 }}>
        <section className="card profile-card">
          <AvatarPicker />
          <div>
            <div className="greeting" style={{ fontSize: 19 }}>{fullName || "Your profile"}</div>
            {place && (
              <div className="booking-detail" style={{ marginTop: 2, display: "flex", alignItems: "center", gap: 4, justifyContent: "center" }}>
                <MapPin size={14} />
                {place}
              </div>
            )}
          </div>
          {profile?.bio && <p className="profile-bio">{profile.bio}</p>}
          {profile?.offerings?.length > 0 && (
            <div className="tag-list">
              {profile.offerings.map((t) => (
                <span key={t} className="tag green">
                  {t}
                </span>
              ))}
            </div>
          )}
          <button type="button" className="link" style={{ border: 0, background: "none", fontSize: 13 }} onClick={() => navigate("/profile/edit")}>
            Edit profile
          </button>
        </section>

        {verified ? (
          <div className="banner" style={{ background: "var(--green-soft)", color: "var(--green)" }}>
            <ShieldCheck size={22} />
            <span style={{ flex: 1 }}>
              <b>Verified host</b>
              <br />
              You can receive payments from visitors
            </span>
          </div>
        ) : (
          <button type="button" className="banner warning">
            <ShieldAlert size={22} />
            <span style={{ flex: 1 }}>
              <b>Verification pending</b>
              <br />
              Add your ID and payout details to receive payments
            </span>
            <ChevronRight size={18} />
          </button>
        )}

        <section aria-label="Your posts" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="section-head">
            <h2>Your posts</h2>
            <button type="button" className="link" style={{ border: 0, background: "none", fontSize: 13 }} onClick={() => navigate("/host/posts/new")}>
              + New post
            </button>
          </div>
          {posts?.length === 0 && <div className="booking-detail">No posts yet. Share a photo or video so visitors can see what you offer.</div>}
          {posts?.length > 0 && (
            <div className="post-grid">
              {posts.map((p) => (
                <button key={p.id} type="button" className="post-grid-item" onClick={() => navigate(`/post/${p.id}`)} aria-label="Open post">
                  {p.media_type === "video" ? <video src={p.media_url} muted playsInline preload="metadata" /> : <img src={sized(p.media_url, 300)} alt="" loading="lazy" />}
                  {p.like_count > 0 && <span className="grid-likes">{p.like_count}</span>}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="menu-card">
          <MenuRow Icon={CalendarCheck} label="Bookings" onClick={() => navigate("/host/bookings")} />
          <MenuRow Icon={BookOpen} label="Community history" detail={profile?.community_story ? "Edit" : "Add"} onClick={() => navigate("/host/community")} />
          <MenuRow Icon={PiggyBank} label="Money hub" detail="Statements" onClick={() => navigate("/host/money")} />
          <MenuRow Icon={Landmark} label="Payout details" onClick={() => navigate("/host/payout")} />
          <MenuRow Icon={Star} label="Reviews" onClick={() => navigate("/host/reviews")} />
          <MenuRow Icon={CircleHelp} label="Help and support" detail="Ask Rootsie" onClick={() => navigate("/help")} />
        </section>

        <section className="menu-card">
          <MenuRow Icon={LogOut} label="Log out" danger onClick={handleLogout} />
        </section>
      </main>

      <BottomNav role="host" />
    </div>
  );
}