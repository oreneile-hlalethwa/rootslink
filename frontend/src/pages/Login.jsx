
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  Sprout,
} from "lucide-react";
import PasswordInput from "../components/PasswordInput.jsx";
import { supabase, supabaseReady } from "../lib/supabase.js";
import { api } from "../lib/api.js";
import "../styles/login.css";

function friendlyError(message = "") {
  if (message.includes("Invalid login credentials")) {
    return "Wrong email or password. Please try again.";
  }

  if (message.includes("Email not confirmed")) {
    return "Please confirm your email first. Check your inbox for the link.";
  }

  return "Something went wrong. Please try again.";
}

export default function Login() {
  const navigate = useNavigate();

  const [status, setStatus] = useState("idle");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function handleLogin(e) {
    e.preventDefault();

    if (status !== "idle") return;

    setError("");
    setNotice("");

    if (!supabaseReady || !supabase) {
      setError("Login is temporarily unavailable. Please try again later.");
      return;
    }

    setStatus("loading");

    try {
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (loginError) {
        setError(friendlyError(loginError.message));
        return;
      }

      if (!data.user) {
        setError("We couldn't verify your account. Please try again.");
        return;
      }

      const profile = await api("/me");

      if (!["host", "visitor"].includes(profile?.role)) {
        await supabase.auth.signOut();
        setError(
          "We couldn't verify your account type. Please contact support."
        );
        return;
      }

      navigate(`/${profile.role}/home`, { replace: true });
    } catch (err) {
      console.error("Login or profile lookup failed:", err);

      setError(
        err.message === "Failed to fetch"
          ? "We couldn't connect to the server. Please check that the backend is running and try again."
          : err.message || "Something went wrong. Please try again."
      );
    } finally {
      setStatus("idle");
    }
  }

  async function handleForgotPassword(e) {
    e.preventDefault();
    setError("");
    setNotice("");

    if (!supabaseReady || !supabase) {
      setError("Password reset is temporarily unavailable.");
      return;
    }

    if (!email.trim()) {
      setError("Enter your email address first, then select Forgot password.");
      return;
    }

    try {
      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/login`,
        });

      if (resetError) {
        setError("We couldn't send the reset email. Please try again.");
      } else {
        setNotice(
          "If that email has an account, a reset link is on its way."
        );
      }
    } catch {
      setError("Something went wrong. Please try again.");
    }
  }

  return (
    <main className="login-page">
      <button
        type="button"
        className="login-back"
        aria-label="Back to welcome page"
        onClick={() => navigate("/welcome")}
      >
        <ChevronLeft size={20} />
        <span>Back to welcome</span>
      </button>

      <section className="login-card">
        <Link to="/welcome" className="login-brand" aria-label="RootsLink home">
          <span className="login-brand-icon">
            <Sprout size={30} strokeWidth={1.8} />
          </span>

          <span className="login-brand-name">
            Roots<span>Link</span>
          </span>
        </Link>

        <div className="login-heading">
          <span className="login-eyebrow">WELCOME BACK TO ROOTSLINK</span>
          <h1>Welcome back.</h1>
          <p>
            Sign in to continue your journey and reconnect with the
            experiences that matter to you.
          </p>
        </div>

        <form className="login-form" onSubmit={handleLogin}>
          <div className="login-field">
            <label htmlFor="login-email">Email address</label>
            <input
              id="login-email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="login-password-field">
            <PasswordInput
              id="login-password"
              label="Password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <div className="login-forgot-row">
            <button
              type="button"
              className="login-forgot"
              onClick={handleForgotPassword}
            >
              Forgot password?
            </button>
          </div>

          {error && (
            <div className="login-message login-error" role="alert">
              {error}
            </div>
          )}

          {notice && (
            <div className="login-message login-success" role="status">
              {notice}
            </div>
          )}

          <button
            type="submit"
            className="login-submit"
            disabled={status === "loading"}
            aria-busy={status === "loading"}
          >
            {status === "loading" ? (
              <>
                <span className="login-spinner" aria-hidden="true" />
                Signing you in...
              </>
            ) : (
              <>
                Sign in to RootsLink
                <ArrowRight size={19} />
              </>
            )}
          </button>
        </form>

        <div className="login-divider">
          <span>NEW TO ROOTSLINK?</span>
        </div>

        <div className="login-signup-links">
          <Link to="/signup-visitor" className="login-signup-link">
            <span className="login-signup-icon">
              <Sprout size={20} />
            </span>

            <span className="login-signup-copy">
              <strong>Join as a visitor</strong>
              <small>Discover and experience local culture.</small>
            </span>

            <ArrowRight size={18} className="login-signup-arrow" />
          </Link>

          <Link to="/signup-host" className="login-signup-link">
            <span className="login-signup-icon">
              <Check size={20} />
            </span>

            <span className="login-signup-copy">
              <strong>Register as a host</strong>
              <small>Share your culture and local experiences.</small>
            </span>

            <ArrowRight size={18} className="login-signup-arrow" />
          </Link>
        </div>

        <div className="login-trust-note">
          <Sprout size={17} />
          <p>
            Rooted in tradition. Connected through technology.
          </p>
        </div>
      </section>

      <footer className="login-footer">
        <span>© 2026 RootsLink</span>
        <span>Discover · Experience · Connect</span>
      </footer>
    </main>
  );
}
