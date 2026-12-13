
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { IdCard, Camera, ShieldCheck } from "lucide-react";
import ProgressSteps from "../components/ProgressSteps.jsx";
import PasswordInput from "../components/PasswordInput.jsx";
import CheckEmail from "../components/CheckEmail.jsx";
import { supabase } from "../lib/supabase.js";
import "../styles/signup-host.css";

const PROVINCES = [
  "Gauteng",
  "KwaZulu-Natal",
  "Eastern Cape",
  "Western Cape",
  "Limpopo",
  "Mpumalanga",
  "North West",
  "Free State",
  "Northern Cape",
];

const OFFERINGS = [
  "Cooking",
  "Crafts & beadwork",
  "Guided walks",
  "Storytelling",
  "Music & dance",
  "Homestay",
];

const STEPS = [
  {
    title: "Create your host account",
    subtitle: "Share your culture and apply to become a host.",
  },
  {
    title: "Your community",
    subtitle: "Tell visitors where you are and what you offer.",
  },
  {
    title: "Verify your identity",
    subtitle: "Submit your details for host verification.",
  },
];

export default function SignupHost() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [checkEmail, setCheckEmail] = useState(false);
  const [offers, setOffers] = useState([]);
  const [idPhoto, setIdPhoto] = useState(null);
  const [selfie, setSelfie] = useState(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirm: "",
    province: "",
    community: "",
    languages: "",
    idNumber: "",
    payout: "",
    businessReg: "",
  });
  const [triedNext, setTriedNext] = useState(false);

  const mismatch =
    form.confirm !== "" && form.confirm !== form.password;

  function update(key) {
    return (event) => {
      setForm((current) => ({
        ...current,
        [key]: event.target.value,
      }));
    };
  }

  function toggleOffer(item) {
    setOffers((current) =>
      current.includes(item)
        ? current.filter((offer) => offer !== item)
        : [...current, item]
    );
  }

  function goBack() {
    if (saving) return;

    if (step === 1) {
      navigate("/welcome");
    } else {
      setStep((current) => current - 1);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (saving) return;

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
    }

    if (step === 2 && offers.length === 0) {
      setError("Choose at least one experience type.");
      return;
    }

    if (step < 3) {
      setStep((current) => current + 1);
      return;
    }

    if (!/^\d{13}$/.test(form.idNumber)) {
      setError("Enter a valid 13-digit South African ID number.");
      return;
    }

    if (!idPhoto || !selfie) {
      setError("Please upload your ID photo and add a selfie.");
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
              account_type: "host",
              full_name: form.name.trim(),
            },
          },
        });

      if (signUpError) {
        setError(
          signUpError.message.includes("already registered")
            ? "An account with this email already exists. Try logging in."
            : "We couldn't create your account. Please try again."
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

      const { error: applicationError } = await supabase
        .from("host_applications")
        .insert({
          user_id: data.user.id,
          business_name: form.community.trim(),
          experience_description: offers.join(", "),
        });

      if (applicationError) {
        setError(
          "Your account was created, but we couldn't submit your host application. Please log in and contact support."
        );
        return;
      }

      navigate("/login", { replace: true });
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const noOffer = step === 2 && offers.length === 0;

  const buttonLabel = saving
    ? "Creating account..."
    : noOffer
      ? "Choose an experience to continue"
      : step === 3
        ? "Create host account"
        : "Continue";

  if (checkEmail) {
    return <CheckEmail email={form.email} role="host" />;
  }

  return (
    <form className="auth host-signup" onSubmit={handleSubmit}>
      <ProgressSteps step={step} total={3} onBack={goBack} />

      <h1 className="step-title">{STEPS[step - 1].title}</h1>
      <p className="subtitle">{STEPS[step - 1].subtitle}</p>

      <div className="form">
        {step === 1 && (
          <>
            <div className="field">
              <label htmlFor="h-name">Full name</label>
              <input
                id="h-name"
                type="text"
                placeholder="Enter your full name"
                autoComplete="name"
                value={form.name}
                onChange={update("name")}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="h-email">Email</label>
              <input
                id="h-email"
                type="email"
                placeholder="Enter your email"
                autoComplete="email"
                value={form.email}
                onChange={update("email")}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="h-phone">WhatsApp number</label>
              <input
                id="h-phone"
                type="tel"
                placeholder="Phone number"
                autoComplete="tel"
                value={form.phone}
                onChange={update("phone")}
                required
              />
            </div>

            <PasswordInput
              id="h-pass"
              label="Password"
              placeholder="Create a password"
              minLength={8}
              hint="Must be at least 8 characters"
              value={form.password}
              onChange={update("password")}
            />

            <PasswordInput
              id="h-pass2"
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
          </>
        )}

        {step === 2 && (
          <>
            <div className="field-row">
              <div className="field">
                <label htmlFor="h-prov">Province</label>
                <select
                  id="h-prov"
                  value={form.province}
                  onChange={update("province")}
                  required
                >
                  <option value="">Select province</option>
                  {PROVINCES.map((province) => (
                    <option key={province} value={province}>
                      {province}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="h-comm">Community</label>
                <input
                  id="h-comm"
                  type="text"
                  placeholder="Town or village"
                  value={form.community}
                  onChange={update("community")}
                  required
                />
              </div>
            </div>

            <div className="field">
              <span className="field-label">
                What do you offer? <span className="optional">Pick at least 1</span>
              </span>
              <div className="chips">
                {OFFERINGS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={offers.includes(item)}
                    className={`chip ${offers.includes(item) ? "active" : ""}`}
                    onClick={() => toggleOffer(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label htmlFor="h-lang">Languages you speak</label>
              <input
                id="h-lang"
                type="text"
                placeholder="e.g. isiXhosa, English"
                value={form.languages}
                onChange={update("languages")}
                required
              />
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className="field">
              <label htmlFor="h-id">SA ID number</label>
              <input
                id="h-id"
                type="text"
                inputMode="numeric"
                maxLength={13}
                placeholder="Enter your ID number"
                value={form.idNumber}
                onChange={update("idNumber")}
                required
              />
            </div>

            <div className="field-row">
              <label className={`upload-box ${idPhoto ? "has-file" : ""}`}>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) =>
                    setIdPhoto(event.target.files?.[0] || null)
                  }
                  required
                />
                <IdCard size={22} />
                {idPhoto ? "ID photo added" : "Upload ID photo"}
              </label>

              <label className={`upload-box ${selfie ? "has-file" : ""}`}>
                <input
                  type="file"
                  accept="image/*"
                  capture="user"
                  onChange={(event) =>
                    setSelfie(event.target.files?.[0] || null)
                  }
                  required
                />
                <Camera size={22} />
                {selfie ? "Selfie added" : "Take a selfie"}
              </label>
            </div>

            <div className="field">
              <label htmlFor="h-payout">Payout cellphone or bank account</label>
              <input
                id="h-payout"
                type="text"
                placeholder="Where should we send your money?"
                value={form.payout}
                onChange={update("payout")}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="h-reg">
                Business registration number{" "}
                <span className="optional">(optional)</span>
              </label>
              <input
                id="h-reg"
                type="text"
                placeholder="Leave blank if you don't have one"
                value={form.businessReg}
                onChange={update("businessReg")}
              />
            </div>

            <div className="privacy-note">
              <ShieldCheck size={18} />
              Your information should be securely handled and used only for
              verification and applicable payment requirements.
            </div>
          </>
        )}
      </div>

      <div className="spacer" style={{ minHeight: 24 }} />

      {error && (
        <div className="form-message error" role="alert">
          {error}
        </div>
      )}

      <button
        type="submit"
        className="btn-primary"
        disabled={saving || noOffer}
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
