import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { IdCard, Camera, ShieldCheck } from "lucide-react";
import ProgressSteps from "../components/ProgressSteps.jsx";
import PasswordInput from "../components/PasswordInput.jsx";
import CheckEmail from "../components/CheckEmail.jsx";
import { supabase } from "../lib/supabase.js";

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

const OFFERINGS = ["Cooking", "Crafts & beadwork", "Guided walks", "Storytelling", "Music & dance", "Homestay"];

const STEPS = [
  { title: "Create your host account", subtitle: "Share your culture and get paid by visitors." },
  { title: "Your community", subtitle: "Tell visitors where you are and what you offer." },
  { title: "Verify your identity", subtitle: "We check every host so visitors can trust you." },
];

export default function SignupHost() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [done, setDone] = useState(false);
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

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const [triedNext, setTriedNext] = useState(false);
  const mismatch = (triedNext || form.confirm.length >= form.password.length) && form.confirm !== "" && form.confirm !== form.password;

  function toggleOffer(item) {
    setOffers((list) => (list.includes(item) ? list.filter((i) => i !== item) : [...list, item]));
  }

  function goBack() {
    if (step === 1) navigate("/welcome");
    else setStep(step - 1);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (step === 1) {
      setTriedNext(true);
      if (form.password !== form.confirm) return;
    }
    if (step < 3) {
      setStep(step + 1);
      return;
    }

    setError("");
    setSaving(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        emailRedirectTo: `${window.location.origin}/login?role=host`,
        // Only non-sensitive details go on the account.
        // ID number, ID photo, selfie and payout details are NOT stored here:
        // they will be sent to the FastAPI endpoint POST /hosts/verify once the backend is set up.
        data: {
          role: "host",
          full_name: form.name,
          phone: form.phone,
          province: form.province,
          community: form.community,
          offerings: offers,
          languages: form.languages,
          verification_status: "pending",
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

    if (!data.session) {
      setCheckEmail(true);
      return;
    }
    setDone(true);
    setTimeout(() => navigate("/host/home", { replace: true }), 700);
  }

  const noOffer = step === 2 && offers.length === 0;
  const buttonLabel = done
    ? "Submitted for verification"
    : saving
    ? "Creating account..."
    : noOffer
    ? "Choose what you offer to continue"
    : step === 3
    ? "Submit for verification"
    : "Continue";

  if (checkEmail) return <CheckEmail email={form.email} role="host" />;

  return (
    <form className="auth" onSubmit={handleSubmit}>
      <ProgressSteps step={step} total={3} onBack={goBack} />

      <h1 className="step-title">{STEPS[step - 1].title}</h1>
      <p className="subtitle">{STEPS[step - 1].subtitle}</p>

      <div className="form">
        {step === 1 && (
          <>
            <div className="field">
              <label htmlFor="h-name">Full name</label>
              <input id="h-name" type="text" placeholder="Enter your full name" value={form.name} onChange={update("name")} required />
            </div>
            <div className="field">
              <label htmlFor="h-email">Email</label>
              <input id="h-email" type="email" placeholder="Enter your email" autoComplete="email" value={form.email} onChange={update("email")} required />
            </div>
            <div className="field">
              <label htmlFor="h-phone">WhatsApp number</label>
              <input id="h-phone" type="tel" placeholder="Phone number" value={form.phone} onChange={update("phone")} required />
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
              error={mismatch ? "Passwords don't match" : ""}
            />
          </>
        )}

        {step === 2 && (
          <>
            <div className="field-row">
              <div className="field">
                <label htmlFor="h-prov">Province</label>
                <select id="h-prov" value={form.province} onChange={update("province")} required>
                  <option value="">Select</option>
                  {PROVINCES.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="h-comm">Community</label>
                <input id="h-comm" type="text" placeholder="Town or village" value={form.community} onChange={update("community")} required />
              </div>
            </div>

            <div className="field">
              <span style={{ fontSize: 13, fontWeight: 600 }}>
                What do you offer? <span className="optional">Pick at least 1</span>
              </span>
              <div className="chips" style={{ marginTop: 4 }}>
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
              <input id="h-lang" type="text" placeholder="Enter languages" value={form.languages} onChange={update("languages")} required />
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className="field">
              <label htmlFor="h-id">
                SA ID number <span className="optional">(optional for now)</span>
              </label>
              <input id="h-id" type="text" inputMode="numeric" maxLength={13} placeholder="Enter your ID number" value={form.idNumber} onChange={update("idNumber")} />
            </div>

            <div className="field-hint" style={{ marginTop: 0 }}>
              ID photo and selfie are optional for now. You can add them later from your profile to get verified.
            </div>
            <div className="field-row">
              <label className={`upload-box ${idPhoto ? "has-file" : ""}`}>
                <input type="file" accept="image/*" onChange={(e) => setIdPhoto(e.target.files[0] || null)} />
                <IdCard size={22} />
                {idPhoto ? "ID photo added" : "Upload ID photo"}
              </label>
              <label className={`upload-box ${selfie ? "has-file" : ""}`}>
                <input type="file" accept="image/*" capture="user" onChange={(e) => setSelfie(e.target.files[0] || null)} />
                <Camera size={22} />
                {selfie ? "Selfie added" : "Take a selfie"}
              </label>
            </div>

            <div className="field">
              <label htmlFor="h-payout">
                Payout cellphone or bank account <span className="optional">(optional for now)</span>
              </label>
              <input id="h-payout" type="text" placeholder="Where should we send your money?" value={form.payout} onChange={update("payout")} />
            </div>
            <div className="field">
              <label htmlFor="h-reg">
                Business registration number <span className="optional">(optional)</span>
              </label>
              <input id="h-reg" type="text" placeholder="Leave blank if you don't have one" value={form.businessReg} onChange={update("businessReg")} />
            </div>

            <div className="privacy-note">
              <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              Your details are kept private and only used to verify you, as required by POPIA.
            </div>
          </>
        )}
      </div>

      <div className="spacer" style={{ minHeight: 24 }} />

      {error && (
        <div className="form-message error" role="alert" style={{ marginBottom: 12 }}>
          {error}
        </div>
      )}

      <button
        type="submit"
        className={`btn-primary ${done ? "done" : ""}`}
        disabled={noOffer || saving}
        aria-busy={saving}
      >
        {saving && <span className="spinner" aria-hidden="true" />}
        {buttonLabel}
      </button>
      <div className="footer-text">
        Already have an account? <Link to="/login?role=host">Log in</Link>
      </div>
    </form>
  );
}