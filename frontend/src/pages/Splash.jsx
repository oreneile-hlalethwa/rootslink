import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Sprout } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";

export default function Splash() {
  const [progress, setProgress] = useState(0);
  const { session, role } = useAuth();
  // Already logged in? Skip straight to the right home screen
  const next = session && role ? `/${role}/home` : "/welcome";

  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          clearInterval(timer);
          return 100;
        }
        return p + 2;
      });
    }, 60);
    return () => clearInterval(timer);
  }, []);

  const message =
    progress < 35
      ? "Connecting to communities..."
      : progress < 70
      ? "Loading heritage experiences..."
      : "Almost there...";

  return (
    <div className="splash">
      <div className="splash-center">
        <div className="logo-box">
          <Sprout size={44} />
        </div>
        <h1>RootsLink</h1>
        <p>Return to your roots</p>
      </div>

      <div className="splash-bottom">
        {progress < 100 ? (
          <>
            <div
              className="progress-track"
              role="progressbar"
              aria-label="Loading RootsLink"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
            <div className="progress-text">
              <span>{message}</span>
              <span>{progress}%</span>
            </div>
          </>
        ) : (
          <Link to={next} className="btn-primary">
            Get started
          </Link>
        )}
      </div>
    </div>
  );
}