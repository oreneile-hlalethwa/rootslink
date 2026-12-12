import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ProgressSteps from "../components/ProgressSteps.jsx";
import PasswordInput from "../components/PasswordInput.jsx";
import CheckEmail from "../components/CheckEmail.jsx";
import { supabase } from "../lib/supabase.js";

const INTERESTS = [
  "Traditional food",
  "Crafts & beadwork",
  "History & stories",
  "Music & dance",
  "Nature walks",
  "Homestays",
  "Languages",
  "Township tours",
];

const COUNTRIES = ["South Africa", "United Kingdom", "Germany", "United States", "Other"];

export default function SignupVisitor() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ name: "", email: "", phone: "", country: "", password: "", confirm: "" });
  const [triedNext, setTriedNext] = useState(false);
  const mismatch = (triedNext || form.confirm.length >= form.password.length) && form.confirm !== "" && form.confirm !== form.password;
  const [interests, setInterests] = useState([]);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [checkEmail, setCheckEmail] = useState(false);

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  function toggleInterest(item) {
    setInterests((list) =>
      list.includes(item) ? list.filter((i) => i !== item) : [...list, item]
    );
  }

  function goBack() {
    if (step === 1) navigate("/welcome");
    else setStep(1);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (step === 1) {
      setTriedNext(true);
      if (form.password !== form.confirm) return;
      setStep(2);
      return;
    }

    setError("");
    setSaving(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        emailRedirectTo: `${window.location.origin}/login?role=visitor`,
        // Saved on the account; the backend copies it into the profiles table
        data: {
          role: "visitor",
          full_name: form.name,
          phone: form.phone,
          country: form.country,
          interests,
        },
      },
    });
    setSaving(false);

    if (signUpError) {
      setError(
        signUpError.message.includes("already registered")
          ? "An account with this email already exists. Try logging in."
          : "We couldn't create your account. Please try again."
      );
      return;
    }

    // Supabase doesn't return an error for an email that is already used (so strangers can't check
    // which emails have accounts). Instead the user comes back with no identities.
    if (data.user && data.user.identities?.length === 0) {
      setError("This email already has a RootsLink account. Log in instead, or use a different email.");
      return;
    }

    // With email confirmation on, there is no session yet: ask them to check their inbox
    if (!data.session) {
      setCheckEmail(true);
      return;
    }
    setDone(true);
    setTimeout(() => navigate("/visitor/home", { replace: true }), 700);
  }

  const noInterest = step === 2 && interests.length === 0;
  const buttonLabel = done
    ? "Account created"
    : saving
    ? "Creating account..."
    : step === 1
    ? "Continue"
    : noInterest
    ? "Choose an interest to continue"
    : "Create account";

  if (checkEmail) return <CheckEmail email={form.email} role="visitor" />;

  return (
    <form className="auth" onSubmit={handleSubmit}>
      <ProgressSteps step={step} total={2} onBack={goBack} />

      {step === 1 ? (
        <>
          <h1 className="step-title">Create your account</h1>
          <p className="subtitle">Join as a visitor and discover local heritage.</p>

          <div className="form">
            <div className="field">
              <label htmlFor="v-name">Full name</label>
              <input id="v-name" type="text" placeholder="Enter your full name" value={form.name} onChange={update("name")} required />
            </div>
            <div className="field">
              <label htmlFor="v-email">Email</label>
              <input id="v-email" type="email" placeholder="Enter your email" value={form.email} onChange={update("email")} required />
            </div>
            <div className="field">
              <label htmlFor="v-phone">Phone number</label>
              <input id="v-phone" type="tel" placeholder="Phone number" value={form.phone} onChange={update("phone")} required />
            </div>
            <div className="field">
              <label htmlFor="v-country">Country</label>
              <select id="v-country" value={form.country} onChange={update("country")} required>
                <option value="">Select your country</option>
                {COUNTRIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <PasswordInput
              id="v-pass"
              label="Password"
              placeholder="Create a password"
              minLength={8}
              hint="Must be at least 8 characters"
              value={form.password}
              onChange={update("password")}
            />
            <PasswordInput
              id="v-pass2"
              label="Confirm password"
              placeholder="Type your password again"
              value={form.confirm}
              onChange={update("confirm")}
              error={mismatch ? "Passwords don't match" : ""}
            />
          </div>
        </>
      ) : (
        <>
          <h1 className="step-title">What are you interested in?</h1>
          <p className="subtitle">Pick at least 1 so we can suggest experiences you will love.</p>

          <div className="chips" style={{ marginTop: 24 }}>
            {INTERESTS.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={interests.includes(item)}
                className={`chip ${interests.includes(item) ? "active" : ""}`}
                onClick={() => toggleInterest(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="spacer" style={{ minHeight: 24 }} />

      {error && (
        <div className="form-message error" role="alert" style={{ marginBottom: 12 }}>
          {error}
        </div>
      )}

      <button
        type="submit"
        className={`btn-primary ${done ? "done" : ""}`}
        disabled={noInterest || saving}
        aria-busy={saving}
      >
        {saving && <span className="spinner" aria-hidden="true" />}
        {buttonLabel}
      </button>
      <div className="footer-text">
        Already have an account? <Link to="/login?role=visitor">Log in</Link>
      </div>
    </form>
  );
}