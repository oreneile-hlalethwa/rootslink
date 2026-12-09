import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Pencil, ImagePlus, Globe, EyeOff } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import { api } from "../../lib/api.js";
import { rand, duration } from "../../utils/format.js";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "live", label: "Live" },
  { id: "draft", label: "Drafts" },
];

export default function HostListings() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    api("/experiences/mine")
      .then(setItems)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  async function toggleStatus(item) {
    setBusyId(item.id);
    try {
      const updated = await api(`/experiences/${item.id}/status`, {
        method: "PATCH",
        body: { status: item.status === "live" ? "draft" : "live" },
      });
      setItems((list) => list.map((x) => (x.id === item.id ? updated : x)));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  const live = items.filter((x) => x.status === "live").length;
  const shown = filter === "all" ? items : items.filter((x) => x.status === filter);

  return (
    <div className="screen">
      <PageHeader title="My listings">
        <Link to="/host/listings/new" className="btn-small">
          <Plus size={18} />
          Add
        </Link>
      </PageHeader>

      <main className="screen-body host-body">
        <div className="stat-grid">
          <div className="stat-box">
            <div className="stat-label">Live</div>
            <div className="stat-value">{live}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Drafts</div>
            <div className="stat-value">{items.length - live}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Total</div>
            <div className="stat-value">{items.length}</div>
          </div>
        </div>

        <div className="filter-row" role="tablist" aria-label="Filter listings">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={`filter-chip ${filter === f.id ? "active" : ""}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="form-message error" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="empty-state">Loading your experiences...</div>
        ) : shown.length === 0 ? (
          <div className="empty-state">
            {items.length === 0
              ? "You haven't added any experiences yet. Add your first one so visitors can find you."
              : "Nothing here yet."}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {shown.map((item) => (
              <div key={item.id} className="listing">
                {item.image_url ? (
                  <img className="listing-photo" src={item.image_url} alt="" />
                ) : (
                  <div className="listing-photo">[PHOTO]</div>
                )}
                <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <div className="listing-title">{item.title}</div>
                    <span className={`status-chip ${item.status === "live" ? "live" : ""}`}>
                      {item.status === "live" ? "Live" : "Draft"}
                    </span>
                  </div>
                  <div className="booking-detail">
                    {rand(item.price)} · {duration(item.duration_minutes)} · Up to {item.max_guests} guests
                  </div>
                  <div style={{ display: "flex", gap: 8, marginTop: "auto" }}>
                    <button type="button" className="mini-btn" onClick={() => navigate(`/host/listings/${item.id}/edit`)}>
                      <Pencil size={14} />
                      Edit
                    </button>
                    <button
                      type="button"
                      className={`mini-btn ${item.status === "live" ? "" : "primary"}`}
                      onClick={() => toggleStatus(item)}
                      disabled={busyId === item.id}
                    >
                      {item.status === "live" ? <EyeOff size={14} /> : <Globe size={14} />}
                      {item.status === "live" ? "Unpublish" : "Publish"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <Link to="/host/listings/new" className="add-dashed">
          <ImagePlus size={20} />
          Add a new experience
        </Link>
      </main>

      <BottomNav role="host" />
    </div>
  );
}