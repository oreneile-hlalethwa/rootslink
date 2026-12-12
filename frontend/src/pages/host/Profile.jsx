import { useNavigate } from "react-router-dom";
import { Settings, MapPin, ShieldAlert, ShieldCheck, ChevronRight, BookOpen, Landmark, Star, PiggyBank, CircleHelp, LogOut } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import MenuRow from "../../components/MenuRow.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { initials, avatarColour } from "../../utils/format.js";

export default function HostProfile() {
  const navigate = useNavigate();
  const { profile, fullName, signOut } = useAuth();
  const verified = profile?.verification_status === "verified";
  const place = [profile?.community, profile?.province].filter(Boolean).join(", ");

  async function handleLogout() {
    await signOut();
    navigate("/welcome", { replace: true });
  }

  return (
    <div className="screen">
      <PageHeader title="Profile">
        <button type="button" className="icon-btn" aria-label="Settings">
          <Settings size={22} />
        </button>
      </PageHeader>

      <main className="screen-body host-body" style={{ gap: 14 }}>
        <section className="card profile-card">
          <div className="avatar-lg" style={{ background: avatarColour(fullName) }}>
            {initials(fullName) || "?"}
          </div>
          <div>
            <div className="greeting" style={{ fontSize: 19 }}>{fullName || "Your profile"}</div>
            {place && (
              <div className="booking-detail" style={{ marginTop: 2, display: "flex", alignItems: "center", gap: 4, justifyContent: "center" }}>
                <MapPin size={14} />
                {place}
              </div>
            )}
          </div>
          {profile?.offerings?.length > 0 && (
            <div className="tag-list">
              {profile.offerings.map((t) => (
                <span key={t} className="tag green">
                  {t}
                </span>
              ))}
            </div>
          )}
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

        <section className="menu-card">
          <MenuRow Icon={BookOpen} label="Community history" />
          <MenuRow Icon={PiggyBank} label="Money hub" detail="Statements" onClick={() => navigate("/host/money")} />
          <MenuRow Icon={Landmark} label="Payout details" />
          <MenuRow Icon={Star} label="Reviews" />
          <MenuRow Icon={CircleHelp} label="Help and support" />
        </section>

        <section className="menu-card">
          <MenuRow Icon={LogOut} label="Log out" danger onClick={handleLogout} />
        </section>
      </main>

      <BottomNav role="host" />
    </div>
  );
}