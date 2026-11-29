import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api";
import { useAuth } from "../AuthContext";
import {
  TransportIcon,
  AirplaneTilt,
  Train,
  Bus,
  Buildings,
  Compass,
  MapPin,
  Star,
} from "../components/TravelIcon";

const ASCII_WORDMARK = `
███████╗ █████╗ ███╗   ██╗ ██████╗██╗  ██╗ █████╗ ██████╗ ██╗
██╔════╝██╔══██╗████╗  ██║██╔════╝██║  ██║██╔══██╗██╔══██╗██║
███████╗███████║██╔██╗ ██║██║     ███████║███████║██████╔╝██║
╚════██║██╔══██║██║╚██╗██║██║     ██╔══██║██╔══██║██╔══██╗██║
███████║██║  ██║██║ ╚████║╚██████╗██║  ██║██║  ██║██║  ██║██║
╚══════╝╚═╝  ╚═╝╚═╝  ╚═══╝ ╚═════╝╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝╚═╝`;

export default function CatalogPage() {
  const { user } = useAuth();
  const [packages, setPackages] = useState([]);
  const [transports, setTransports] = useState([]);
  const [hiddenGems, setHiddenGems] = useState([]);
  const [collegeCity, setCollegeCity] = useState("Jabalpur");
  const [visibleCount, setVisibleCount] = useState(10);
  const [filters, setFilters] = useState({
    from_city: "",
    to_city: "",
    transport: "",
    max_cost: "",
    min_rating: "",
    sort: "popularity",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPackages = async (activeFilters = filters) => {
    setLoading(true);
    setError("");
    setVisibleCount(10);
    try {
      const params = new URLSearchParams();
      if (activeFilters.from_city) params.set("from_city", activeFilters.from_city);
      if (activeFilters.to_city) params.set("to_city", activeFilters.to_city);
      if (activeFilters.transport) params.set("transport", activeFilters.transport);
      if (activeFilters.max_cost) params.set("max_cost", activeFilters.max_cost);
      if (activeFilters.min_rating) params.set("min_rating", activeFilters.min_rating);
      if (activeFilters.sort) params.set("sort", activeFilters.sort);

      const qs = params.toString();
      const data = await apiFetch(`/api/packages${qs ? `?${qs}` : ""}`);
      setPackages(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadHiddenGems = async (cityFilter = "") => {
    try {
      const qs = cityFilter ? `?city=${encodeURIComponent(cityFilter)}` : "";
      const gems = await apiFetch(`/api/spots/hidden-gems${qs}`);
      setHiddenGems(gems);
    } catch {
      // ignore optional section error
    }
  };

  useEffect(() => {
    loadPackages();
    apiFetch("/api/transports")
      .then((t) => setTransports(Array.isArray(t) ? t : []))
      .catch(() => {});
    if (user?.user_type === "STUDENT") {
      setCollegeCity("Jabalpur");
      loadHiddenGems("Jabalpur");
    } else {
      setHiddenGems([]);
    }
  }, [user]);

  const handleSubmit = (e) => {
    e.preventDefault();
    loadPackages(filters);
  };

  const handleModeQuickFilter = (transportName) => {
    const next = { ...filters, transport: transportName };
    setFilters(next);
    loadPackages(next);
  };

  const handleReset = () => {
    const empty = { from_city: "", to_city: "", transport: "", max_cost: "", min_rating: "", sort: "popularity" };
    setFilters(empty);
    loadPackages(empty);
  };

  return (
    <div className="container-wide">
      {/* Hero */}
      <section className="hero-tui" aria-label="Sanchari Hero">
        <pre className="ascii-wordmark">{ASCII_WORDMARK}</pre>
        <p className="hero-subtitle">
          Curated tour packages with flights, trains, buses, verified local guides, and hotels — backed by atomic seat reservations.
        </p>

        <div className="mode-pills" role="group" aria-label="Quick transport filter">
          <button
            type="button"
            className={`mode-pill ${filters.transport === "" ? "active" : ""}`}
            onClick={() => handleModeQuickFilter("")}
          >
            <Compass size={16} />
            <span>All Trips</span>
          </button>
          <button
            type="button"
            className={`mode-pill ${filters.transport === "AEROPLANE" ? "active" : ""}`}
            onClick={() => handleModeQuickFilter("AEROPLANE")}
          >
            <AirplaneTilt size={16} />
            <span>Flights</span>
          </button>
          <button
            type="button"
            className={`mode-pill ${filters.transport === "TRAIN" ? "active" : ""}`}
            onClick={() => handleModeQuickFilter("TRAIN")}
          >
            <Train size={16} />
            <span>Trains</span>
          </button>
          <button
            type="button"
            className={`mode-pill ${filters.transport === "BUS" ? "active" : ""}`}
            onClick={() => handleModeQuickFilter("BUS")}
          >
            <Bus size={16} />
            <span>Buses</span>
          </button>
        </div>
      </section>

      <div className="container" style={{ paddingLeft: 0, paddingRight: 0 }}>
        {/* Choice: Pre-built vs Make Your Own Package (hidden for Admin) */}
        {user?.user_type !== "ADMIN" && (
          <section className="soft-box" style={{ marginTop: 28, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
            <div>
              <strong>Choose how you travel:</strong>{" "}
              <span style={{ color: "var(--body)", fontSize: 14 }}>
                Book a curated package below or build your own custom itinerary (hotel, guide &amp; transport).
              </span>
            </div>
            <Link to="/custom-package" className="btn btn-primary">
              Make Your Own Package -&gt;
            </Link>
          </section>
        )}

        {/* Search Form */}
        <section className="section-block" style={{ marginTop: 40 }}>
          <h2 className="section-label icon-inline">
            <MapPin size={18} />
            <span>[+] Search Tour Packages</span>
          </h2>
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="from_city">From City</label>
                <input
                  id="from_city"
                  className="input"
                  placeholder="e.g. Jabalpur"
                  value={filters.from_city}
                  onChange={(e) => setFilters({ ...filters, from_city: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="to_city">To City</label>
                <input
                  id="to_city"
                  className="input"
                  placeholder="e.g. Coorg"
                  value={filters.to_city}
                  onChange={(e) => setFilters({ ...filters, to_city: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="transport">Transport</label>
                <select
                  id="transport"
                  className="select"
                  value={filters.transport}
                  onChange={(e) => setFilters({ ...filters, transport: e.target.value })}
                >
                  <option value="">All</option>
                  {transports.map((t) => (
                    <option key={t.ID} value={t.NAME}>{t.NAME}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="max_cost">Max Cost</label>
                <input
                  id="max_cost"
                  type="number"
                  min="0"
                  className="input"
                  placeholder="e.g. 5000"
                  value={filters.max_cost}
                  onChange={(e) => setFilters({ ...filters, max_cost: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="min_rating">Min Rating</label>
                <input
                  id="min_rating"
                  type="number"
                  step="0.5"
                  min="0"
                  max="5"
                  className="input"
                  placeholder="e.g. 4.0"
                  value={filters.min_rating}
                  onChange={(e) => setFilters({ ...filters, min_rating: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="sort_by">Sort By</label>
                <select
                  id="sort_by"
                  className="select"
                  value={filters.sort}
                  onChange={(e) => {
                    const next = { ...filters, sort: e.target.value };
                    setFilters(next);
                    loadPackages(next);
                  }}
                >
                  <option value="popularity">Popularity (Most Booked &amp; Rated)</option>
                  <option value="cost_asc">Price: Low to High</option>
                  <option value="cost_desc">Price: High to Low</option>
                  <option value="rating">Rating: High to Low</option>
                </select>
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
              <button type="submit" className="btn btn-primary">Search</button>
              <button type="button" className="btn btn-secondary" onClick={handleReset}>Reset</button>
            </div>
          </form>
        </section>

        {/* Results */}
        <section className="section-block">
          <h2 className="section-label">
            [+] Available Packages ({Math.min(visibleCount, packages.length)} of {packages.length})
          </h2>
          {error && <div className="alert alert-error">{error}</div>}
          {!loading && packages.length === 0 && (
            <p style={{ color: "var(--mute)" }}>[-] No packages match your filters.</p>
          )}
          {packages.slice(0, visibleCount).map((pkg) => (
            <div key={pkg.PACKAGE_ID} className="list-row">
              <div className="list-row-main">
                <div className="list-row-title" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span className="icon-inline">
                    <MapPin size={16} />
                    <span>{pkg.FROM_CITY} -&gt; {pkg.TO_CITY}</span>
                  </span>
                  <span className="badge icon-inline">
                    <TransportIcon method={pkg.TRANSPORT_METHOD} size={14} />
                    <span>{pkg.TRANSPORT_METHOD}</span>
                  </span>
                  {pkg.BOOKING_COUNT > 0 && (
                    <span className="badge">{pkg.BOOKING_COUNT} bookings</span>
                  )}
                </div>
                <div className="list-row-meta" style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 6 }}>
                  <span className="icon-inline">
                    <Compass size={14} />
                    <span>{pkg.GUIDE_NAME} ({pkg.GUIDE_DURATION}d)</span>
                    <Star size={14} weight="fill" />
                    <span>{Number(pkg.GUIDE_RATING).toFixed(2)}</span>
                  </span>
                  <span className="icon-inline">
                    <Buildings size={14} />
                    <span>{pkg.HOTEL_NAME}</span>
                    <Star size={14} weight="fill" />
                    <span>{Number(pkg.HOTEL_RATING).toFixed(2)}</span>
                  </span>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <strong>₹{pkg.PACKAGE_COST}/seat</strong>
                <Link to={`/packages/${pkg.PACKAGE_ID}`} className="btn btn-primary">
                  {user?.user_type === "ADMIN" ? "View" : "View & Book"}
                </Link>
              </div>
            </div>
          ))}
          {packages.length > visibleCount && (
            <div style={{ display: "flex", justifyContent: "center", gap: 12, marginTop: 20 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setVisibleCount((c) => c + 10)}
              >
                Show More ({Math.min(10, packages.length - visibleCount)} more · {packages.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </section>

        {/* Student Hidden Gems & Senior Student Reviews */}
        {user?.user_type === "STUDENT" && (
        <section className="section-block">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
            <h2 className="section-label icon-inline" style={{ margin: 0 }}>
              <Compass size={18} />
              <span>[+] Nearby Less-Travelled Spots &amp; Senior Student Reviews</span>
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadHiddenGems(collegeCity);
              }}
              style={{ display: "flex", gap: 8 }}
            >
              <input
                className="input"
                style={{ width: 200, height: 36 }}
                placeholder="College city (e.g. Coorg)"
                value={collegeCity}
                onChange={(e) => setCollegeCity(e.target.value)}
              />
              <button type="submit" className="btn btn-secondary">Filter</button>
            </form>
          </div>

          {hiddenGems.length === 0 ? (
            <p style={{ color: "var(--mute)" }}>[-] No less-travelled spots found for this city.</p>
          ) : (
            <div className="table-wrap">
              <table className="mono-table">
                <thead>
                  <tr>
                    <th>City</th>
                    <th>Less-Travelled Spot</th>
                    <th>Entry</th>
                    <th>Rating</th>
                    <th>Senior / Previous Student Reviews</th>
                    <th>Package</th>
                  </tr>
                </thead>
                <tbody>
                  {hiddenGems.map((g) => (
                    <tr key={`${g.TO_CITY}-${g.SPOT_NAME}`}>
                      <td>{g.TO_CITY}</td>
                      <td>
                        <strong>{g.SPOT_NAME}</strong>
                        {g.REVIEW && <div style={{ fontSize: 13, color: "var(--mute)" }}>{g.REVIEW}</div>}
                      </td>
                      <td>₹{g.SPOT_COST}</td>
                      <td>
                        <span className="icon-inline">
                          <Star size={14} weight="fill" />
                          <span>{Number(g.RATING).toFixed(2)}</span>
                        </span>
                      </td>
                      <td>
                        {(g.senior_reviews || []).length === 0 ? (
                          <span style={{ color: "var(--mute)" }}>No senior reviews yet</span>
                        ) : (
                          g.senior_reviews.map((sr) => (
                            <div key={sr.EMAIL_ID} style={{ marginBottom: 6 }}>
                              <span className="badge">{sr.STUDENT_BATCH || "Senior Student"}</span>{" "}
                              <strong>{sr.RATING}/5</strong> — {sr.REVIEW}
                            </div>
                          ))
                        )}
                      </td>
                      <td>
                        {g.PACKAGE_ID ? (
                          <Link to={`/packages/${g.PACKAGE_ID}`} className="btn btn-secondary">
                            View Package -&gt;
                          </Link>
                        ) : (
                          <span style={{ color: "var(--mute)" }}>—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        )}
      </div>
    </div>
  );
}
