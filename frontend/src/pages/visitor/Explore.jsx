import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { APIProvider, Map, AdvancedMarker } from "@vis.gl/react-google-maps";
import { Search, MapPin, Route, ChevronRight, Star } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";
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

  useEffect(() => {
    api("/experiences")
      .then(setExperiences)
      .catch(() => setExperiences([]))
      .finally(() => setLoading(false));
  }, []);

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

        <h2 style={{ margin: "2px 0 0", fontSize: 16 }}>Near you</h2>

        {loading ? (
          <div className="empty-state">Loading experiences...</div>
        ) : shown.length === 0 ? (
          <div className="empty-state">No experiences match yet. Try another category.</div>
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
                    {e.host.full_name} · {duration(e.duration_minutes)}
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: "auto" }}>
                    <span className="rating">
                      <Star size={14} fill="#E0A526" color="#E0A526" />
                      New
                    </span>
                    <span className="price">{rand(e.price)}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>

      <BottomNav role="visitor" />
    </div>
  );
}