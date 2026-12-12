import { useNavigate } from "react-router-dom";
import { Settings, Ticket, Heart, Receipt, Crown, CircleHelp, LogOut } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import MenuRow from "../../components/MenuRow.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { initials, avatarColour, shortDate } from "../../utils/format.js";

export default function VisitorProfile() {
  const navigate = useNavigate();
  const { user, profile, fullName, signOut } = useAuth();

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

      <main className="screen-body host-body">
        <section className="card profile-card">
          <div className="avatar-lg" style={{ background: avatarColour(fullName) }}>
            {initials(fullName) || "?"}
          </div>
          <div>
            <div className="greeting" style={{ fontSize: 19 }}>{fullName || "Your profile"}</div>
            <div className="booking-detail" style={{ marginTop: 2 }}>{user?.email}</div>
          </div>
          {profile?.interests?.length > 0 && (
            <div className="tag-list">
              {profile.interests.map((t) => (
                <span key={t} className="tag">
                  {t}
                </span>
              ))}
            </div>
          )}
          <button type="button" className="link" style={{ border: 0, background: "none", fontSize: 13 }}>
            Edit profile
          </button>
        </section>

        <section className="menu-card">
          <MenuRow Icon={Ticket} label="My trips" />
          <MenuRow Icon={Heart} label="Saved experiences" />
          <MenuRow Icon={Receipt} label="Payment history" onClick={() => navigate("/visitor/wallet")} />
          <MenuRow
            Icon={Crown}
            label="RootsLink Premium"
            detail={profile?.premium_until && new Date(profile.premium_until) > new Date() ? `Active until ${shortDate(profile.premium_until)}` : "Not active"}
            onClick={() => navigate("/visitor/wallet")}
          />
          <MenuRow Icon={CircleHelp} label="Help and support" />
        </section>

        <section className="menu-card">
          <MenuRow Icon={LogOut} label="Log out" danger onClick={handleLogout} />
        </section>
      </main>

      <BottomNav role="visitor" />
    </div>
  );
}