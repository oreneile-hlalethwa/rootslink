import { useState } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../components/PageHeader.jsx";
import AvatarPicker from "../components/AvatarPicker.jsx";
import { api } from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { COUNTRIES, INTERESTS, OFFERINGS, PROVINCES } from "../lib/options.js";

// One edit screen for both roles. Hosts also get bio, place, offerings and languages.
export default function EditProfile() {
  const navigate = useNavigate();
  const toast = useToast();
  const { profile, role, refreshProfile } = useAuth();
  const isHost = role === "host";
  const [form, setForm] = useState(() => ({
    full_name: profile?.full_name || "",
    phone: profile?.phone || "",
    bio: profile?.bio || "",
    country: profile?.country || "",
    province: profile?.province || "",
    community: profile?.community || "",
    languages: profile?.languages || "",
  }));
  const [tags, setTags] = useState(() => (isHost ? profile?.offerings : profile?.interests) || []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const toggle = (t) => setTags((list) => (list.includes(t) ? list.filter((x) => x !== t) : [...list, t]));
  const options = isHost ? OFFERINGS : INTERESTS;

  async function save(e) {
    e.preventDefault();
    setError("");
    if (form.full_name.trim().length < 2) {
      setError("Enter your name");
      return;
    }
    if (tags.length === 0) {
      setError(isHost ? "Pick at least 1 thing you offer" : "Pick at least 1 interest");
      return;
    }
    const body = { full_name: form.full_name, phone: form.phone, bio: form.bio };
    if (isHost) Object.assign(body, { province: form.province, community: form.community, languages: form.languages, offerings: tags });
    else Object.assign(body, { country: form.country, interests: tags });

    setSaving(true);
    try {
      await api("/me", { method: "PUT", body });
      await refreshProfile();
      toast({ title: "Profile saved" });
      navigate(-1);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="screen">
      <PageHeader title="Edit profile" onBack={() => navigate(-1)} />
      <form className="screen-body host-body" style={{ gap: 16 }} onSubmit={save} noValidate>
        <div style={{ display: "flex", justifyContent: "center" }}>
          <AvatarPicker />
        </div>

        <div className="field">
          <label htmlFor="p-name">Full name</label>
          <input id="p-name" value={form.full_name} onChange={update("full_name")} maxLength={120} autoComplete="name" />
        </div>

        <div className="field">
          <label htmlFor="p-phone">Phone</label>
          <input id="p-phone" type="tel" inputMode="tel" value={form.phone} onChange={update("phone")} maxLength={30} autoComplete="tel" />
        </div>

        <div className="field">
          <label htmlFor="p-bio">
            About you <span className="optional">({300 - form.bio.length} left)</span>
          </label>
          <textarea
            id="p-bio"
            value={form.bio}
            onChange={update("bio")}
            maxLength={300}
            placeholder={isHost ? "Who you are and what visitors will learn from you" : "A little about you and how you like to travel"}
          />
        </div>

        {isHost ? (
          <>
            <div className="field-row">
              <div className="field">
                <label htmlFor="p-province">Province</label>
                <select id="p-province" value={form.province} onChange={update("province")}>
                  <option value="">Select</option>
                  {PROVINCES.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="p-community">Community or town</label>
                <input id="p-community" value={form.community} onChange={update("community")} maxLength={120} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="p-lang">Languages you speak</label>
              <input id="p-lang" value={form.languages} onChange={update("languages")} maxLength={200} placeholder="e.g. isiZulu, English" />
            </div>
          </>
        ) : (
          <div className="field">
            <label htmlFor="p-country">Country</label>
            <select id="p-country" value={form.country} onChange={update("country")}>
              <option value="">Select your country</option>
              {COUNTRIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        )}

        <div className="field">
          <label>{isHost ? "What you offer" : "Your interests"}</label>
          <div className="chips">
            {options.map((t) => (
              <button key={t} type="button" aria-pressed={tags.includes(t)} className={`chip ${tags.includes(t) ? "active" : ""}`} onClick={() => toggle(t)}>
                {t}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="form-message error" role="alert">
            {error}
          </div>
        )}

        <button type="submit" className="btn-primary" disabled={saving} aria-busy={saving}>
          {saving && <span className="spinner" aria-hidden="true" />}
          {saving ? "Saving..." : "Save changes"}
        </button>
      </form>
    </div>
  );
}