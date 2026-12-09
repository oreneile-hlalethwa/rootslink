import { useState } from "react";
import { Link } from "react-router-dom";
import { Sprout, Compass, House } from "lucide-react";

const ROLES = [
  {
    id: "visitor",
    title: "I'm a visitor",
    text: "Explore, preview in VR, book and pay for local experiences.",
    Icon: Compass,
  },
  {
    id: "host",
    title: "I'm a host",
    text: "Share your culture, receive bookings and get paid by QR.",
    Icon: House,
  },
];

export default function Welcome() {
  const [role, setRole] = useState("visitor");

  return (
    <div className="auth">
      <div className="auth-top">
        <div className="logo-small">
          <Sprout size={32} />
        </div>
        <h1>RootsLink</h1>
        <p className="subtitle">
          Discover heritage experiences in rural and township communities.
        </p>
      </div>

      <div className="section-label">How will you use RootsLink?</div>

      <div className="role-list" role="radiogroup" aria-label="Account type">
        {ROLES.map(({ id, title, text, Icon }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={role === id}
            className={`role-card ${role === id ? "active" : ""}`}
            onClick={() => setRole(id)}
          >
            <div className="role-icon">
              <Icon size={24} />
            </div>
            <div style={{ flex: 1 }}>
              <div className="role-title">{title}</div>
              <div className="role-text">{text}</div>
            </div>
            <div className="radio-dot" />
          </button>
        ))}
      </div>

      <div className="spacer" />

      <Link to={`/login?role=${role}`} className="btn-primary">
        Log in as {role}
      </Link>
      <div className="footer-text">
        New to RootsLink? <Link to={`/signup/${role}`}>Sign up</Link>
      </div>
    </div>
  );
}