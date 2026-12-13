import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { APIProvider, Map, AdvancedMarker } from "@vis.gl/react-google-maps";
import { Search, MapPin, Route, ChevronRight, Star, MonitorPlay, Crown } from "lucide-react";
import GoPremiumSheet from "../../components/GoPremiumSheet.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import PageHeader from "../../components/PageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import RootsieBubble from "../../components/RootsieBubble.jsx";
import { api } from "../../lib/api.js";
import { rand, duration } from "../../utils/format.js";

const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
const PRETORIA = { lat: -25.7479, lng: 28.2293 }; // used if the browser can't share location
const FILTERS = ["All", "Food", "Crafts", "History", "Music", "Nature", "Homestay", "Tour"];

// Sample hotspots placed around the map centre until real visitor data exists
const SAMPLE_OFFSETS = [
  [0.008, -0.01],
  [-0.006, 0.012],
  [0.012, 0.009],
  [-0.011, -0.007],
];

function useCurrentLocation() {
  const [centre, setCentre] = useState(PRETORIA);
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setCentre({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {}, // permission denied: stay on Pretoria
      { timeout: 8000 }
    );
  }, []);
  return centre;
}

export default function Explore() {
  const navigate = useNavigate();
  const centre = useCurrentLocation();
  const [experiences, setExperiences] = useState([]);
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("visit"); // visit or online
  const [premiumSheet, setPremiumSheet] = useState(false);
  const { profile } = useAuth();
  const premium = Boolean(profile?.premium_until && new Date(profile.premium_until) > new Date());

  useEffect(() => {
    setLoading(true);
    api(`/experiences?kind=${mode}`)
      .then(setExperiences)
      .catch(() => setExperiences([]))
      .finally(() => setLoading(false));
  }, [mode]);

  const q = query.trim().toLowerCase();
  const shown = experiences.filter(
    (e) =>
      (filter === "All" || e.category === filter) &&
      (!q ||
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.host.community || "").toLowerCase().includes(q))
  );

  return (
    <div className="screen">
      <PageHeader title="Explore" />

      <main className="screen-body host-body" style={{ gap: 14 }}>
        <div className="mode-toggle" role="tablist" aria-label="Experience type">
          <button type="button" role="tab" aria-selected={mode === "visit"} className={mode === "visit" ? "on" : ""} onClick={() => setMode("visit")}>
            <MapPin size={16} />
            Visit
          </button>
          <button type="button" role="tab" aria-selected={mode === "online"} className={mode === "online" ? "on" : ""} onClick={() => setMode("online")}>
            <MonitorPlay size={16} />
            Learn online
          </button>
        </div>

        <label className="search-box">
          <Search size={20} />
          <input
            type="search"
            placeholder="Search places, food, crafts"
            aria-label="Search experiences"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>

        <div className="chip-scroll" role="tablist" aria-label="Categories">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              className={`filter-chip ${filter === f ? "active" : ""}`}
              onClick={() => setFilter(f)}
            >
              {f}
            </button>
          ))}
        </div>

        {mode === "online" ? (
          <button type="button" className="banner dark" onClick={() => !premium && setPremiumSheet(true)}>
            <span className="banner-icon" style={{ background: "#E0A526", color: "#1F1F1F" }}>
              <Crown size={20} />
            </span>
            <span style={{ flex: 1, textAlign: "left" }}>
              <b>{premium ? "You have Premium" : "Learn from hosts at home"}</b>
              <br />
              {premium ? "Every lesson is unlocked. Hosts earn each time you watch." : "Every lesson with Premium, R49 a month. Hosts earn each time you watch."}
            </span>
            {!premium && <ChevronRight size={18} />}
          </button>
        ) : (
        <>
        <section className="map-box" aria-label="Map of visitor hotspots near you">
          {MAPS_KEY ? (
            <APIProvider apiKey={MAPS_KEY}>
              <Map
                mapId="DEMO_MAP_ID"
                center={centre}
                defaultZoom={13}
                gestureHandling="greedy"
                disableDefaultUI
                style={{ width: "100%", height: "100%" }}
              >
                {SAMPLE_OFFSETS.map(([dLat, dLng], i) => (
                  <AdvancedMarker key={i} position={{ lat: centre.lat + dLat, lng: centre.lng + dLng }}>
                    <div className="hotspot" />
                  </AdvancedMarker>
                ))}
              </Map>
            </APIProvider>
          ) : (
            <div className="map-empty">Add VITE_GOOGLE_MAPS_API_KEY to frontend/.env to show the map.</div>
          )}
          <span className="map-label">
            <MapPin size={14} />
            Visitor hotspots near you
          </span>
        </section>

        <button type="button" className="banner ochre">
          <Route size={22} />
          <span style={{ flex: 1 }}>
            <b>Plan a day</b>
            <br />
            Combine experiences into one trip
          </span>
          <ChevronRight size={18} />
        </button>

        </>
        )}

        <h2 style={{ margin: "2px 0 0", fontSize: 16 }}>{mode === "online" ? "Lessons" : "Near you"}</h2>

        {loading ? (
          <div className="empty-state">Loading experiences...</div>
        ) : shown.length === 0 ? (
          <div className="empty-state">{mode === "online" ? "No lessons yet. Check back soon." : "No experiences match yet. Try another category."}</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {shown.map((e) => (
              <button key={e.id} type="button" className="listing" onClick={() => navigate(`/experience/${e.id}`)} style={{ width: "100%", textAlign: "left", font: "inherit", color: "inherit" }}>
                {e.image_url ? (
                  <img className="listing-photo" src={e.image_url} alt="" style={{ width: 72, height: 72 }} />
                ) : (
                  <div className="listing-photo" style={{ width: 72, height: 72 }}>
                    [PHOTO]
                  </div>
                )}
                <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 3 }}>
                  <div className="listing-title">{e.title}</div>
                  <div className="booking-detail">
                    {e.host.full_name}
                    {mode === "visit" && ` · ${duration(e.duration_minutes)}`}
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: "auto" }}>
                    <span className="rating">
                      <Star size={14} fill="#E0A526" color="#E0A526" />
                      New
                    </span>
                    <span className="price">{mode === "online" ? "Video lessons" : rand(e.price)}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>

      {premiumSheet && <GoPremiumSheet onClose={() => setPremiumSheet(false)} onDone={() => setPremiumSheet(false)} />}

      <RootsieBubble />
      <BottomNav role="visitor" />
    </div>
  );
}