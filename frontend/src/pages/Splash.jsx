
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sprout } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import "../styles/splash.css";

export default function Splash() {
  const [progress, setProgress] = useState(0);
  const { session, role } = useAuth();
  const navigate = useNavigate();

  const next = session
    ? role
      ? `/${role}/home`
      : null
    : "/welcome";

  useEffect(() => {
    let currentProgress = 0;

    const timer = setInterval(() => {
      currentProgress = Math.min(currentProgress + 2, 100);
      setProgress(currentProgress);

      if (currentProgress >= 100) {
        clearInterval(timer);
      }
    }, 50);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (progress < 100 || !next) {
      return;
    }

    const navigationTimer = setTimeout(() => {
      navigate(next, { replace: true });
    }, 500);

    return () => clearTimeout(navigationTimer);
  }, [progress, next, navigate]);

  const message =
    progress < 35
      ? "Connecting to communities..."
      : progress < 70
        ? "Discovering your heritage..."
        : progress < 100
          ? "Preparing your journey..."
          : session && !role
            ? "Preparing your account..."
            : "Welcome to RootsLink";

  return (
    <main className="splash">
      <div className="splash-glow splash-glow-one" />
      <div className="splash-glow splash-glow-two" />

      <section className="splash-center">
        <div className="splash-logo">
          <div className="splash-logo-box">
            <Sprout size={43} strokeWidth={1.7} />
          </div>
          <span className="splash-logo-orbit" />
        </div>

        <h1 className="splash-title">
          Roots<span>Link</span>
        </h1>

        <p className="splash-tagline">Return to your roots.</p>

        <div className="splash-divider">
          <span />
          <Sprout size={15} />
          <span />
        </div>

        <p className="splash-description">
          Discover heritage. Experience culture. Connect communities.
        </p>
      </section>

      <footer className="splash-bottom">
        <div
          className="splash-progress-track"
          role="progressbar"
          aria-label="Loading RootsLink"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div
            className="splash-progress-fill"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="splash-progress-text">
          <span>{message}</span>
          <span>{progress}%</span>
        </div>

        <p className="splash-footer-text">
          ROOTED IN TRADITION · CONNECTED THROUGH TECHNOLOGY
        </p>
      </footer>
    </main>
  );
}
