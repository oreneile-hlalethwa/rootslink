import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, Check } from "lucide-react";
import PasswordInput from "../components/PasswordInput.jsx";
import { supabase } from "../lib/supabase.js";

// Turns Supabase error messages into plain words for users
function friendlyError(message = "") {
  if (message.includes("Invalid login credentials")) return "Wrong email or password. Please try again.";
  if (message.includes("Email not confirmed")) return "Please confirm your email first. Check your inbox for the link.";
  return "Something went wrong. Please try again.";
}

export default function Login() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [role, setRole] = useState(params.get("role") === "host" ? "host" : "visitor");
  const [status, setStatus] = useState("idle"); // idle | loading | done
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function handleLogin(e) {
    e.preventDefault();
    if (status !== "idle") return;
    setError("");
    setNotice("");
    setStatus("loading");

    const { data, error: loginError } = await supabase.auth.signInWithPassword({ email, password });

    if (loginError) {
      setStatus("idle");
      setError(friendlyError(loginError.message));
      return;
    }

    // Send the user to the home screen of the role they signed up with
    const accountRole = data.user?.user_metadata?.role === "host" ? "host" : "visitor";

    // One email = one account type. Stop a visitor logging in on the Host tab (and the other way round).
    if (accountRole !== role) {
      await supabase.auth.signOut();
      setStatus("idle");
      setError(
        `This email is registered as a ${accountRole}. Switch to the ${accountRole === "host" ? "Host" : "Visitor"} tab to log in, or sign up as a ${role} with a different email.`
      );
      return;
    }

    setStatus("done");
    setTimeout(() => navigate(`/${accountRole}/home`, { replace: true }), 700);
  }

  async function handleForgotPassword(e) {
    e.preventDefault();
    setError("");
    if (!email) {
      setError("Enter your email above first, then tap Forgot password.");
      return;
    }
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (resetError) setError("We couldn't send the reset email. Please try again.");
    else setNotice("If that email has an account, a reset link is on its way.");
  }

  const label =
    status === "loading" ? "Logging in..." : status === "done" ? "Welcome!" : `Log in as ${role}`;

  return (
    <div className="auth">
      <button type="button" className="back-btn" aria-label="Back" onClick={() => navigate("/welcome")}>
        <ChevronLeft size={24} />
      </button>

      <h1 style={{ marginTop: 24 }}>Welcome back</h1>
      <p className="subtitle">Log in to continue to RootsLink.</p>

      <div className="tabs" role="tablist" aria-label="Account type">
        {["visitor", "host"].map((r) => (
          <button
            key={r}
            type="button"
            role="tab"
            aria-selected={role === r}
            className={`tab ${role === r ? "active" : ""}`}
            onClick={() => setRole(r)}
          >
            {r === "visitor" ? "Visitor" : "Host"}
          </button>
        ))}
      </div>

      <form className="form" onSubmit={handleLogin}>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            placeholder="Enter your email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <PasswordInput
          id="password"
          label="Password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <a href="#" className="link" style={{ alignSelf: "flex-end", fontSize: 13 }} onClick={handleForgotPassword}>
          Forgot password?
        </a>

        {error && (
          <div className="form-message error" role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className="form-message success" role="status">
            {notice}
          </div>
        )}

        <button
          type="submit"
          className={`btn-primary ${status === "done" ? "done" : ""}`}
          aria-busy={status === "loading"}
        >
          {status === "loading" && <span className="spinner" aria-hidden="true" />}
          {status === "done" && <Check size={20} />}
          {label}
        </button>
      </form>

      <div className="spacer" />
      <div className="footer-text">
        New to RootsLink? <Link to={`/signup/${role}`}>Sign up</Link>
      </div>
    </div>
  );
}