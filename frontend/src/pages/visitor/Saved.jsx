import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Heart, Image } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import { api } from "../../lib/api.js";
import { sized } from "../../lib/upload.js";
import { useToast } from "../../context/ToastContext.jsx";
import { rand, duration } from "../../utils/format.js";

// Experiences the visitor tapped the heart on
export default function Saved() {
  const navigate = useNavigate();
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/me/saved")
      .then(setItems)
      .catch((err) => setError(err.message));
  }, []);

  async function unsave(e) {
    setItems((list) => list.filter((x) => x.id !== e.id));
    try {
      await api(`/me/saved/${e.id}`, { method: "DELETE" });
    } catch (err) {
      setItems((list) => [e, ...list]);
      toast({ title: "Couldn't remove", detail: err.message });
    }
  }

  return (
    <div className="screen">
      <PageHeader title="Saved experiences" onBack={() => navigate(-1)} />
      <main className="screen-body host-body">
        {error && <div className="form-message error">{error}</div>}
        {items === null && !error && <div className="empty-state">Loading...</div>}
        {items?.length === 0 && (
          <div className="empty-state">
            <Heart size={28} />
            <br />
            Nothing saved yet. Tap the heart on an experience to keep it here.
          </div>
        )}
        {items?.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {items.map((e) => (
              <div key={e.id} className="listing" style={{ alignItems: "stretch" }}>
                <button type="button" className="saved-open" onClick={() => navigate(`/experience/${e.id}`)}>
                  {e.image_url ? (
                    <img className="listing-photo" src={sized(e.image_url, 200)} alt="" style={{ width: 72, height: 72 }} />
                  ) : (
                    <span className="listing-photo saved-noimg" style={{ width: 72, height: 72 }}>
                      <Image size={22} />
                    </span>
                  )}
                  <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 3 }}>
                    <span className="listing-title">{e.title}</span>
                    <span className="booking-detail">
                      {e.host.full_name}
                      {e.kind !== "online" && ` · ${duration(e.duration_minutes)}`}
                    </span>
                    <span className="price" style={{ marginTop: "auto" }}>
                      {e.kind === "online" ? "Video lessons" : rand(e.price)}
                    </span>
                  </span>
                </button>
                <button type="button" className="saved-heart" aria-label={`Remove ${e.title} from saved`} onClick={() => unsave(e)}>
                  <Heart size={20} fill="currentColor" />
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
      <BottomNav role="visitor" />
    </div>
  );
}