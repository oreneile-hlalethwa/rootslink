
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ProgressSteps from "../components/ProgressSteps.jsx";
import PasswordInput from "../components/PasswordInput.jsx";
import CheckEmail from "../components/CheckEmail.jsx";
import { supabase } from "../lib/supabase.js";
import "../styles/signup-visitor.css";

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

const COUNTRIES = [
  "South Africa",
  "United Kingdom",
  "Germany",
  "United States",
  "Other",
];

export default function SignupVisitor() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    country: "",
    password: "",
    confirm: "",
  });
  const [triedNext, setTriedNext] = useState(false);
  const [interests, setInterests] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [checkEmail, setCheckEmail] = useState(false);
  const [done, setDone] = useState(false);

  const mismatch =
    form.confirm !== "" && form.confirm !== form.password;

  const update = (key) => (event) => {
    setForm((current) => ({
      ...current,
      [key]: event.target.value,
    }));
  };

  function toggleInterest(item) {
    setInterests((current) =>
      current.includes(item)
        ? current.filter((interest) => interest !== item)
        : [...current, item]
    );
  }

  function goBack() {
    if (step === 1) {
      navigate("/welcome");
      return;
    }

    setStep(1);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (step === 1) {
      setTriedNext(true);

      if (form.password !== form.confirm) {
        setError("Your passwords do not match.");
        return;
      }

      if (form.password.length < 8) {
        setError("Your password must be at least 8 characters.");
        return;
      }

      setStep(2);
      return;
    }

    if (interests.length === 0) {
      setError("Please choose at least one interest.");
      return;
    }

    setSaving(true);

    try {
      const { data, error: signUpError } =
        await supabase.auth.signUp({
          email: form.email.trim(),
          password: form.password,
          options: {
            emailRedirectTo: `${window.location.origin}/login`,
            data: {
              account_type: "visitor",
              full_name: form.name.trim(),
              phone: form.phone.trim(),
              country: form.country,
              interests,
            },
          },
        });

      if (signUpError) {
        setError(
          signUpError.message.toLowerCase().includes("already registered")
            ? "An account with this email already exists. Please log in instead."
            : signUpError.message
        );
        return;
      }

      if (!data.user) {
        setError("We couldn't create your account. Please try again.");
        return;
      }

      if (!data.session) {
        setCheckEmail(true);
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .single();

      if (profileError || profile?.role !== "visitor") {
        await supabase.auth.signOut();
        setError(
          "Your account was created, but we couldn't confirm your profile. Please log in to continue."
        );
        return;
      }

      setDone(true);
      navigate("/visitor/home", { replace: true });
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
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

  if (checkEmail) {
    return <CheckEmail email={form.email} role="visitor" />;
  }

  return (
    <form className="auth visitor-signup" onSubmit={handleSubmit}>
      <ProgressSteps step={step} total={2} onBack={goBack} />

      {step === 1 ? (
        <>
          <h1 className="step-title">Create your account</h1>
          <p className="subtitle">
            Join as a visitor and discover local heritage.
          </p>

          <div className="form">
            <div className="field">
              <label htmlFor="v-name">Full name</label>
              <input
                id="v-name"
                type="text"
                placeholder="Enter your full name"
                value={form.name}
                onChange={update("name")}
                autoComplete="name"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="v-email">Email</label>
              <input
                id="v-email"
                type="email"
                placeholder="Enter your email"
                value={form.email}
                onChange={update("email")}
                autoComplete="email"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="v-phone">Phone number</label>
              <input
                id="v-phone"
                type="tel"
                placeholder="Phone number"
                value={form.phone}
                onChange={update("phone")}
                autoComplete="tel"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="v-country">Country</label>
              <select
                id="v-country"
                value={form.country}
                onChange={update("country")}
                required
              >
                <option value="">Select your country</option>
                {COUNTRIES.map((country) => (
                  <option key={country} value={country}>
                    {country}
                  </option>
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
              error={
                (triedNext || form.confirm.length > 0) && mismatch
                  ? "Passwords don't match"
                  : ""
              }
            />
          </div>
        </>
      ) : (
        <>
          <h1 className="step-title">What are you interested in?</h1>
          <p className="subtitle">
            Pick at least one so we can suggest experiences you will love.
          </p>

          <div className="chips" style={{ marginTop: 24 }}>
            {INTERESTS.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={interests.includes(item)}
                className={`chip ${
                  interests.includes(item) ? "active" : ""
                }`}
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
        <div
          className="form-message error"
          role="alert"
          style={{ marginBottom: 12 }}
        >
          {error}
        </div>
      )}

      <button
        type="submit"
        className={`btn-primary ${done ? "done" : ""}`}
        disabled={saving || noInterest || done}
        aria-busy={saving}
      >
        {saving && <span className="spinner" aria-hidden="true" />}
        {buttonLabel}
      </button>

      <div className="footer-text">
        Already have an account? <Link to="/login">Log in</Link>
      </div>
    </form>
  );
}
