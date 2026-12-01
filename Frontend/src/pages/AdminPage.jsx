import { Fragment, useEffect, useState } from "react";
import {
  ChartBar,
  Package,
  Ticket,
  Flag,
  Prohibit,
  Users,
  TerminalWindow,
  Buildings,
  Compass,
  Star,
} from "@phosphor-icons/react";
import { apiFetch } from "../api";

export default function AdminPage() {
  const [tab, setTab] = useState("reports");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const todayStr = new Date().toISOString().slice(0, 10);

  // Overview
  const [overviewSubTab, setOverviewSubTab] = useState("top-guides");
  const [topGuides, setTopGuides] = useState([]);
  const [monthlyRev, setMonthlyRev] = useState([]);
  const [popularRoutes, setPopularRoutes] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [tripReports, setTripReports] = useState([]);
  const [reportDrafts, setReportDrafts] = useState({});
  const [cancellations, setCancellations] = useState([]);
  const [userDirectory, setUserDirectory] = useState({ students: [], generals: [], vendors: [] });
  const [allBookings, setAllBookings] = useState([]);
  const [userSubTab, setUserSubTab] = useState("vendors");
  const [bookingStatusFilter, setBookingStatusFilter] = useState("");
  const [bookingUserFilter, setBookingUserFilter] = useState("");
  const [expandedVendor, setExpandedVendor] = useState(null);

  const [auditFilters, setAuditFilters] = useState({
    AUDIT_ID: "",
    TABLE_NAME: "",
    ACTION_TYPE: "",
    RECORD_KEY: "",
    CHANGED_BY: "",
    GUIDE_INFO: "",
    DETAILS: "",
    CREATED_AT: "",
  });
  const [auditSort, setAuditSort] = useState({ key: "AUDIT_ID", dir: "desc" });

  // Forms
  const [cityForm, setCityForm] = useState({ from_city: "", to_city: "" });
  const [guideForm, setGuideForm] = useState({
    ph_no: "", name: "", email_id: "", city: "", cost: "", guide_duration: "",
  });
  const [hotelForm, setHotelForm] = useState({ city: "", name: "", review: "", loyal_points: 10 });
  const [spotForm, setSpotForm] = useState({ to_city: "", spot_name: "", spot_cost: "", review: "" });
  const [pkgForm, setPkgForm] = useState({
    from_city: "", to_city: "", transport_type_id: 2,
    guide_ph_no: "", guide_name: "", hotel_city: "", hotel_name: "", package_cost: "",
  });
  const [depForm, setDepForm] = useState({ package_id: "", departure_date: "", total_seats: 20 });
  const [couponForm, setCouponForm] = useState({
    discount_coupon: "", discount_percentage: 10, validity_date: "", student_only: false,
  });
  const [coupons, setCoupons] = useState([]);
  const [editingCoupon, setEditingCoupon] = useState(null);
  const [couponDraft, setCouponDraft] = useState({
    discount_percentage: 10, validity_date: "", student_only: false,
  });
  const [completeBookingId, setCompleteBookingId] = useState("");

  const loadReports = async () => {
    try {
      const [g, m, r] = await Promise.all([
        apiFetch("/api/admin/reports/top-guides"),
        apiFetch("/api/admin/reports/monthly-revenue"),
        apiFetch("/api/admin/reports/popular-routes"),
      ]);
      setTopGuides(g);
      setMonthlyRev(m);
      setPopularRoutes(r);
    } catch (e) {
      setErr(e.message);
    }
  };

  const loadAudit = async () => {
    try {
      const logs = await apiFetch("/api/admin/audit-logs?limit=50");
      setAuditLogs(logs);
    } catch (e) {
      setErr(e.message);
    }
  };

  const loadTripReports = async () => {
    try {
      const rows = await apiFetch("/api/admin/trip-reports");
      setTripReports(rows);
      const drafts = {};
      rows.forEach((r) => {
        drafts[r.REPORT_ID] = { status: r.STATUS, admin_notes: r.ADMIN_NOTES || "" };
      });
      setReportDrafts(drafts);
    } catch (e) {
      setErr(e.message);
    }
  };

  const loadCancellations = async () => {
    try {
      const rows = await apiFetch("/api/admin/cancellations");
      setCancellations(rows);
    } catch (e) {
      setErr(e.message);
    }
  };

  const loadUserDirectory = async () => {
    try {
      const [data, bRows] = await Promise.all([
        apiFetch("/api/admin/users"),
        apiFetch("/api/admin/bookings"),
      ]);
      setUserDirectory(data);
      setAllBookings(bRows);
    } catch (e) {
      setErr(e.message);
    }
  };

  const loadCoupons = async () => {
    try {
      const rows = await apiFetch("/api/admin/coupons");
      setCoupons(rows);
    } catch (e) {
      setErr(e.message);
    }
  };

  useEffect(() => {
    setErr("");
    if (tab === "reports") loadReports();
    if (tab === "trips") loadCoupons();
    if (tab === "audit") loadAudit();
    if (tab === "trip-reports") loadTripReports();
    if (tab === "cancellations") loadCancellations();
    if (tab === "users") loadUserDirectory();
  }, [tab]);

  const submitPost = async (path, payload, label) => {
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch(path, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setMsg(`[x] ${label}: ${res.message || "Success"}`);
    } catch (e) {
      setErr(e.message);
    }
  };

  const handleCompletePast = async () => {
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/api/admin/bookings/complete-past", { method: "POST" });
      setMsg(`[x] Marked ${res.updated_count} past confirmed bookings as COMPLETED.`);
    } catch (e) {
      setErr(e.message);
    }
  };

  const totalNetRevenue = monthlyRev.reduce((acc, m) => acc + Number(m.NET_REVENUE || 0), 0);
  const totalBookingsCount = monthlyRev.reduce((acc, m) => acc + Number(m.TOTAL_BOOKINGS || 0), 0);

  return (
    <div className="container-wide" style={{ paddingTop: 28 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16, marginBottom: 8 }}>
        <div>
          <h1 className="display-xl" style={{ marginBottom: 6 }}>Admin Console</h1>
          <p style={{ color: "var(--mute)", margin: 0, fontSize: 16 }}>
            Manage catalog, departures, coupons, trip &amp; customer reports, vendor cancellations, and audit logs.
          </p>
        </div>
        <span className="badge badge-dark">ADMINISTRATION</span>
      </div>

      <div className="tab-strip">
        <button type="button" className={`btn-tab icon-inline ${tab === "reports" ? "active" : ""}`} onClick={() => setTab("reports")}>
          <ChartBar size={16} />
          <span>Overview</span>
        </button>
        <button type="button" className={`btn-tab icon-inline ${tab === "catalog" ? "active" : ""}`} onClick={() => setTab("catalog")}>
          <Package size={16} />
          <span>Catalog</span>
        </button>
        <button type="button" className={`btn-tab icon-inline ${tab === "trips" ? "active" : ""}`} onClick={() => setTab("trips")}>
          <Ticket size={16} />
          <span>Coupons</span>
        </button>
        <button type="button" className={`btn-tab icon-inline ${tab === "trip-reports" ? "active" : ""}`} onClick={() => setTab("trip-reports")}>
          <Flag size={16} />
          <span>Trip &amp; Customer Reports</span>
        </button>
        <button type="button" className={`btn-tab icon-inline ${tab === "cancellations" ? "active" : ""}`} onClick={() => setTab("cancellations")}>
          <Prohibit size={16} />
          <span>Cancellations</span>
        </button>
        <button type="button" className={`btn-tab icon-inline ${tab === "users" ? "active" : ""}`} onClick={() => setTab("users")}>
          <Users size={16} />
          <span>Users &amp; Vendors</span>
        </button>
        <button type="button" className={`btn-tab icon-inline ${tab === "audit" ? "active" : ""}`} onClick={() => setTab("audit")}>
          <TerminalWindow size={16} />
          <span>Audit Log</span>
        </button>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-error">{err}</div>}

      {tab === "reports" && (
        <div>
          <div className="form-grid" style={{ marginBottom: 24 }}>
            <div className="soft-box" style={{ padding: "18px 20px" }}>
              <div className="field-label">Net Revenue</div>
              <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>₹{totalNetRevenue}</div>
            </div>
            <div className="soft-box" style={{ padding: "18px 20px" }}>
              <div className="field-label">Total Bookings</div>
              <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>{totalBookingsCount}</div>
            </div>
            <div className="soft-box" style={{ padding: "18px 20px" }}>
              <div className="field-label">Tracked Routes</div>
              <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>{popularRoutes.length}</div>
            </div>
            <div className="soft-box" style={{ padding: "18px 20px" }}>
              <div className="field-label">Active Guides</div>
              <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>{topGuides.length}</div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 20 }}>
            <button
              type="button"
              className={`btn ${overviewSubTab === "top-guides" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setOverviewSubTab("top-guides")}
            >
              Top Guides ({topGuides.length})
            </button>
            <button
              type="button"
              className={`btn ${overviewSubTab === "monthly-revenue" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setOverviewSubTab("monthly-revenue")}
            >
              Monthly Revenue ({monthlyRev.length})
            </button>
            <button
              type="button"
              className={`btn ${overviewSubTab === "popular-routes" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setOverviewSubTab("popular-routes")}
            >
              Popular Routes ({popularRoutes.length})
            </button>
          </div>

          {overviewSubTab === "top-guides" && (
          <section className="section-block" style={{ marginTop: 12 }}>
            <h2 className="section-label">[+] Top Guides</h2>
            <div className="table-wrap">
              <table className="mono-table">
                <thead>
                  <tr><th>Name</th><th>City</th><th>Rating</th><th>Reviews</th><th>Bookings</th><th>Revenue</th></tr>
                </thead>
                <tbody>
                  {topGuides.map((g) => (
                    <tr key={`${g.PH_NO}-${g.NAME}`}>
                      <td>{g.NAME}</td><td>{g.CITY}</td><td>{Number(g.RATING).toFixed(2)}</td>
                      <td>{g.REVIEW_COUNT}</td><td>{g.TOTAL_BOOKINGS}</td><td>₹{g.GENERATED_REVENUE}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          )}

          {overviewSubTab === "monthly-revenue" && (
          <section className="section-block" style={{ marginTop: 12 }}>
            <h2 className="section-label">[+] Monthly Revenue</h2>
            <div className="table-wrap">
              <table className="mono-table">
                <thead>
                  <tr><th>Month</th><th>Total</th><th>Active</th><th>Cancelled</th><th>Gross</th><th>Retained Fee</th><th>Net Revenue</th></tr>
                </thead>
                <tbody>
                  {monthlyRev.map((m) => (
                    <tr key={m.MONTH_KEY}>
                      <td>{m.MONTH_KEY}</td><td>{m.TOTAL_BOOKINGS}</td><td>{m.ACTIVE_BOOKINGS}</td>
                      <td>{m.CANCELLED_BOOKINGS}</td><td>₹{m.GROSS_REVENUE}</td>
                      <td>₹{m.RETAINED_CANCELLATION_FEE}</td><td><strong>₹{m.NET_REVENUE}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          )}

          {overviewSubTab === "popular-routes" && (
          <section className="section-block" style={{ marginTop: 12 }}>
            <h2 className="section-label">[+] Popular Routes</h2>
            <div className="table-wrap">
              <table className="mono-table">
                <thead>
                  <tr><th>From</th><th>To</th><th>Bookings</th><th>Seats Booked</th><th>Revenue</th></tr>
                </thead>
                <tbody>
                  {popularRoutes.map((r) => (
                    <tr key={`${r.FROM_CITY}-${r.TO_CITY}`}>
                      <td>{r.FROM_CITY}</td><td>{r.TO_CITY}</td><td>{r.TOTAL_BOOKINGS}</td>
                      <td>{r.TOTAL_SEATS_BOOKED}</td><td>₹{r.TOTAL_REVENUE}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          )}
        </div>
      )}

      {tab === "catalog" && (
        <div className="split-grid" style={{ alignItems: "stretch" }}>
          <form
            className="soft-box"
            style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%" }}
            onSubmit={(e) => { e.preventDefault(); submitPost("/api/admin/cities", cityForm, "City Route"); }}
          >
            <div>
              <div className="section-label">[+] Add Route</div>
              <div className="form-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))", marginBottom: 16 }}>
                <div className="field">
                  <label className="field-label">From City</label>
                  <input className="input" placeholder="e.g. Bengaluru" value={cityForm.from_city} onChange={(e) => setCityForm({ ...cityForm, from_city: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">To City</label>
                  <input className="input" placeholder="e.g. Coorg" value={cityForm.to_city} onChange={(e) => setCityForm({ ...cityForm, to_city: e.target.value })} required />
                </div>
              </div>
            </div>
            <button type="submit" className="btn btn-primary" style={{ alignSelf: "flex-start" }}>Add Route</button>
          </form>

          <form
            className="soft-box"
            style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%" }}
            onSubmit={(e) => { e.preventDefault(); submitPost("/api/admin/departures", { ...depForm, package_id: Number(depForm.package_id), total_seats: Number(depForm.total_seats) }, "Departure"); }}
          >
            <div>
              <div className="section-label">[+] Add Departure</div>
              <div className="form-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))", marginBottom: 16 }}>
                <div className="field">
                  <label className="field-label">Package ID</label>
                  <input type="number" className="input" placeholder="e.g. 1" value={depForm.package_id} onChange={(e) => setDepForm({ ...depForm, package_id: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">Departure Date</label>
                  <input type="date" min={todayStr} className="input" value={depForm.departure_date} onChange={(e) => setDepForm({ ...depForm, departure_date: e.target.value })} required />
                </div>
                <div className="field" style={{ gridColumn: "1 / -1" }}>
                  <label className="field-label">Total Seats</label>
                  <input type="number" min="1" max="500" className="input" placeholder="e.g. 20" value={depForm.total_seats} onChange={(e) => setDepForm({ ...depForm, total_seats: e.target.value })} required />
                </div>
              </div>
            </div>
            <button type="submit" className="btn btn-primary" style={{ alignSelf: "flex-start" }}>Create Departure</button>
          </form>

          <form
            className="soft-box"
            style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%" }}
            onSubmit={(e) => { e.preventDefault(); submitPost("/api/admin/guides", { ...guideForm, cost: Number(guideForm.cost), guide_duration: Number(guideForm.guide_duration) }, "Guide"); }}
          >
            <div>
              <div className="section-label">[+] Add Guide</div>
              <div className="form-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))", marginBottom: 16 }}>
                <div className="field">
                  <label className="field-label">Phone</label>
                  <input className="input" minLength={10} maxLength={10} pattern="[0-9]{10}" title="Enter an exact 10-digit phone number" placeholder="10-digit phone" value={guideForm.ph_no} onChange={(e) => setGuideForm({ ...guideForm, ph_no: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">Name</label>
                  <input className="input" pattern="[A-Za-z][A-Za-z .-]*" title="Guide name must contain only letters and spaces (no numbers)" placeholder="Guide full name" value={guideForm.name} onChange={(e) => setGuideForm({ ...guideForm, name: e.target.value.replace(/[^A-Za-z .-]/g, "") })} required />
                </div>
                <div className="field">
                  <label className="field-label">Email</label>
                  <input type="email" className="input" placeholder="guide@sanchari.in" value={guideForm.email_id} onChange={(e) => setGuideForm({ ...guideForm, email_id: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">City</label>
                  <input className="input" placeholder="e.g. Coorg" value={guideForm.city} onChange={(e) => setGuideForm({ ...guideForm, city: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">Cost (₹)</label>
                  <input type="number" min="0" className="input" placeholder="e.g. 1500" value={guideForm.cost} onChange={(e) => setGuideForm({ ...guideForm, cost: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">Duration (days)</label>
                  <input type="number" min="1" max="30" className="input" placeholder="1–30" value={guideForm.guide_duration} onChange={(e) => setGuideForm({ ...guideForm, guide_duration: e.target.value })} required />
                </div>
              </div>
            </div>
            <button type="submit" className="btn btn-primary" style={{ alignSelf: "flex-start" }}>Add Guide</button>
          </form>

          <form
            className="soft-box"
            style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%" }}
            onSubmit={(e) => { e.preventDefault(); submitPost("/api/admin/hotels", { ...hotelForm, loyal_points: Number(hotelForm.loyal_points) }, "Hotel"); }}
          >
            <div>
              <div className="section-label">[+] Add Hotel</div>
              <div className="form-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))", marginBottom: 16 }}>
                <div className="field">
                  <label className="field-label">City</label>
                  <input className="input" placeholder="e.g. Coorg" value={hotelForm.city} onChange={(e) => setHotelForm({ ...hotelForm, city: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">Hotel Name</label>
                  <input className="input" placeholder="Hotel / Resort name" value={hotelForm.name} onChange={(e) => setHotelForm({ ...hotelForm, name: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">Summary Note</label>
                  <input className="input" placeholder="Brief description" value={hotelForm.review} onChange={(e) => setHotelForm({ ...hotelForm, review: e.target.value })} />
                </div>
                <div className="field">
                  <label className="field-label">Loyalty Points</label>
                  <input type="number" min="0" max="1000" className="input" value={hotelForm.loyal_points} onChange={(e) => setHotelForm({ ...hotelForm, loyal_points: e.target.value })} />
                </div>
              </div>
            </div>
            <button type="submit" className="btn btn-primary" style={{ alignSelf: "flex-start" }}>Add Hotel</button>
          </form>

          <form
            className="soft-box"
            style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%" }}
            onSubmit={(e) => { e.preventDefault(); submitPost("/api/admin/spots", { ...spotForm, spot_cost: Number(spotForm.spot_cost) }, "Spot"); }}
          >
            <div>
              <div className="section-label">[+] Add Spot</div>
              <div className="form-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))", marginBottom: 16 }}>
                <div className="field">
                  <label className="field-label">To City</label>
                  <input className="input" placeholder="e.g. Coorg" value={spotForm.to_city} onChange={(e) => setSpotForm({ ...spotForm, to_city: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">Spot Name</label>
                  <input className="input" placeholder="e.g. Abbey Falls" value={spotForm.spot_name} onChange={(e) => setSpotForm({ ...spotForm, spot_name: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">Entry Cost (₹)</label>
                  <input type="number" min="0" className="input" placeholder="0" value={spotForm.spot_cost} onChange={(e) => setSpotForm({ ...spotForm, spot_cost: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">Summary</label>
                  <input className="input" placeholder="Short highlight" value={spotForm.review} onChange={(e) => setSpotForm({ ...spotForm, review: e.target.value })} />
                </div>
              </div>
            </div>
            <button type="submit" className="btn btn-primary" style={{ alignSelf: "flex-start" }}>Add Spot</button>
          </form>

          <form
            className="soft-box"
            style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%" }}
            onSubmit={(e) => { e.preventDefault(); submitPost("/api/admin/packages", { ...pkgForm, transport_type_id: Number(pkgForm.transport_type_id), package_cost: Number(pkgForm.package_cost) }, "Tour Package"); }}
          >
            <div>
              <div className="section-label">[+] Add Tour Package</div>
              <div className="form-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))", marginBottom: 16 }}>
                <div className="field">
                  <label className="field-label">From City</label>
                  <input className="input" placeholder="e.g. Bengaluru" value={pkgForm.from_city} onChange={(e) => setPkgForm({ ...pkgForm, from_city: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">To City</label>
                  <input className="input" placeholder="e.g. Coorg" value={pkgForm.to_city} onChange={(e) => setPkgForm({ ...pkgForm, to_city: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">Transport</label>
                  <select className="select" value={pkgForm.transport_type_id} onChange={(e) => setPkgForm({ ...pkgForm, transport_type_id: e.target.value })}>
                    <option value={1}>1 - BUS</option>
                    <option value={2}>2 - TRAIN</option>
                    <option value={3}>3 - AEROPLANE</option>
                  </select>
                </div>
                <div className="field">
                  <label className="field-label">Guide Phone</label>
                  <input className="input" minLength={10} maxLength={10} pattern="[0-9]{10}" title="Enter an exact 10-digit phone number" placeholder="Guide phone" value={pkgForm.guide_ph_no} onChange={(e) => setPkgForm({ ...pkgForm, guide_ph_no: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">Guide Name</label>
                  <input className="input" placeholder="Guide name" value={pkgForm.guide_name} onChange={(e) => setPkgForm({ ...pkgForm, guide_name: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">Hotel City</label>
                  <input className="input" placeholder="Hotel city" value={pkgForm.hotel_city} onChange={(e) => setPkgForm({ ...pkgForm, hotel_city: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">Hotel Name</label>
                  <input className="input" placeholder="Hotel name" value={pkgForm.hotel_name} onChange={(e) => setPkgForm({ ...pkgForm, hotel_name: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">Package Cost (₹)</label>
                  <input type="number" min="1" className="input" placeholder="e.g. 5900" value={pkgForm.package_cost} onChange={(e) => setPkgForm({ ...pkgForm, package_cost: e.target.value })} required />
                </div>
              </div>
            </div>
            <button type="submit" className="btn btn-primary" style={{ alignSelf: "flex-start" }}>Create Package</button>
          </form>
        </div>
      )}

      {tab === "trips" && (
        <div>
          <div style={{ maxWidth: 640, margin: "0 auto 32px auto" }}>
            <form
              className="soft-box"
              onSubmit={async (e) => {
                e.preventDefault();
                await submitPost("/api/admin/coupons", { ...couponForm, discount_percentage: Number(couponForm.discount_percentage) }, "Coupon");
                setCouponForm({ discount_coupon: "", discount_percentage: 10, validity_date: "", student_only: false });
                loadCoupons();
              }}
            >
              <div className="section-label">[+] Create Discount Coupon</div>
              <div className="form-grid" style={{ marginBottom: 12 }}>
                <div className="field">
                  <label className="field-label">Coupon Code</label>
                  <input className="input" maxLength={20} placeholder="e.g. WINTER15" value={couponForm.discount_coupon} onChange={(e) => setCouponForm({ ...couponForm, discount_coupon: e.target.value.toUpperCase() })} required />
                </div>
                <div className="field">
                  <label className="field-label">Discount (%)</label>
                  <input type="number" min="1" max="90" className="input" placeholder="1–90" value={couponForm.discount_percentage} onChange={(e) => setCouponForm({ ...couponForm, discount_percentage: e.target.value })} required />
                </div>
                <div className="field">
                  <label className="field-label">Valid Until</label>
                  <input type="date" min={todayStr} className="input" value={couponForm.validity_date} onChange={(e) => setCouponForm({ ...couponForm, validity_date: e.target.value })} required />
                </div>
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 15, marginBottom: 14, cursor: "pointer" }}>
                <input type="checkbox" checked={couponForm.student_only} onChange={(e) => setCouponForm({ ...couponForm, student_only: e.target.checked })} />
                Student-only coupon
              </label>
              <button type="submit" className="btn btn-primary">Create Coupon</button>
            </form>
          </div>

          <section className="section-block" style={{ marginTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
              <h2 className="section-label" style={{ margin: 0 }}>
                [+] Existing Discount Coupons ({coupons.length})
              </h2>
              <button type="button" className="btn btn-secondary" onClick={loadCoupons}>
                Refresh Coupons
              </button>
            </div>
            {coupons.length === 0 ? (
              <p style={{ color: "var(--mute)" }}>[-] No coupons found.</p>
            ) : (
              <div className="table-wrap">
                <table className="mono-table">
                  <thead>
                    <tr>
                      <th>Coupon Code</th>
                      <th>Discount (%)</th>
                      <th>Valid Until</th>
                      <th>Audience</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coupons.map((c) => {
                      const isEditing = editingCoupon === c.DISCOUNT_COUPON;
                      const validStr = c.VALIDITY_DATE ? String(c.VALIDITY_DATE).slice(0, 10) : "";
                      return (
                        <tr key={c.DISCOUNT_COUPON}>
                          <td><strong>{c.DISCOUNT_COUPON}</strong></td>
                          <td>
                            {isEditing ? (
                              <input
                                type="number"
                                min="1"
                                max="90"
                                className="input"
                                style={{ width: 90, height: 34 }}
                                value={couponDraft.discount_percentage}
                                onChange={(e) => setCouponDraft({ ...couponDraft, discount_percentage: e.target.value })}
                              />
                            ) : (
                              `${c.DISCOUNT_PERCENTAGE}%`
                            )}
                          </td>
                          <td>
                            {isEditing ? (
                              <input
                                type="date"
                                className="input"
                                style={{ width: 160, height: 34 }}
                                value={couponDraft.validity_date}
                                onChange={(e) => setCouponDraft({ ...couponDraft, validity_date: e.target.value })}
                              />
                            ) : (
                              validStr
                            )}
                          </td>
                          <td>
                            {isEditing ? (
                              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                                <input
                                  type="checkbox"
                                  checked={couponDraft.student_only}
                                  onChange={(e) => setCouponDraft({ ...couponDraft, student_only: e.target.checked })}
                                />
                                Student Only
                              </label>
                            ) : (
                              <span className={`badge ${c.STUDENT_ONLY ? "badge-dark" : ""}`}>
                                {c.STUDENT_ONLY ? "STUDENT ONLY" : "ALL USERS"}
                              </span>
                            )}
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-primary"
                                    onClick={async () => {
                                      setMsg("");
                                      setErr("");
                                      try {
                                        const res = await apiFetch(`/api/admin/coupons/${encodeURIComponent(c.DISCOUNT_COUPON)}`, {
                                          method: "PUT",
                                          body: JSON.stringify({
                                            discount_percentage: Number(couponDraft.discount_percentage),
                                            validity_date: couponDraft.validity_date,
                                            student_only: Boolean(couponDraft.student_only),
                                          }),
                                        });
                                        setMsg(res.message || "Coupon updated.");
                                        setEditingCoupon(null);
                                        loadCoupons();
                                      } catch (e) {
                                        setErr(e.message);
                                      }
                                    }}
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => setEditingCoupon(null)}
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => {
                                      setEditingCoupon(c.DISCOUNT_COUPON);
                                      setCouponDraft({
                                        discount_percentage: c.DISCOUNT_PERCENTAGE,
                                        validity_date: validStr,
                                        student_only: Boolean(c.STUDENT_ONLY),
                                      });
                                    }}
                                  >
                                    Alter
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger"
                                    onClick={async () => {
                                      setMsg("");
                                      setErr("");
                                      try {
                                        const res = await apiFetch(`/api/admin/coupons/${encodeURIComponent(c.DISCOUNT_COUPON)}`, {
                                          method: "DELETE",
                                        });
                                        setMsg(res.message || "Coupon dropped.");
                                        if (editingCoupon === c.DISCOUNT_COUPON) setEditingCoupon(null);
                                        loadCoupons();
                                      } catch (e) {
                                        setErr(e.message);
                                      }
                                    }}
                                  >
                                    Drop
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "trip-reports" && (
        <section className="section-block" style={{ marginTop: 12 }}>
          <h2 className="section-label">[+] Trip &amp; Customer Reports ({tripReports.length})</h2>
          {tripReports.length === 0 ? (
            <p style={{ color: "var(--mute)" }}>[-] No trip reports submitted yet.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {tripReports.map((r) => {
                const draft = reportDrafts[r.REPORT_ID] || { status: r.STATUS, admin_notes: r.ADMIN_NOTES || "" };
                const badgeCls =
                  r.STATUS === "RESOLVED"
                    ? "badge-success"
                    : r.STATUS === "DISMISSED"
                    ? "badge-danger"
                    : r.STATUS === "OPEN"
                    ? "badge-warning"
                    : "";
                return (
                  <div key={r.REPORT_ID} className="soft-box">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontWeight: 700, fontSize: 18 }}>
                          <span>Report #{r.REPORT_ID}</span>
                          <span className="badge">{r.REPORT_CATEGORY}</span>
                          <span className={`badge ${badgeCls}`}>{r.STATUS}</span>
                        </div>
                        <div style={{ fontSize: 15, color: "var(--mute)", marginTop: 4 }}>
                          By: {r.USER_EMAIL} [{r.USER_TYPE}]
                          {r.BOOKING_ID ? ` · Booking #${r.BOOKING_ID}` : ""}
                          {r.PACKAGE_ID ? ` · Package #${r.PACKAGE_ID}` : ""}
                          {r.TO_CITY ? ` (${r.FROM_CITY ? `${r.FROM_CITY} -> ` : ""}${r.TO_CITY})` : ""}
                          {` · ${r.CREATED_AT}`}
                        </div>
                      </div>
                    </div>

                    {r.TARGET_NAME && (
                      <div style={{ marginTop: 10, fontSize: 16 }}>
                        Target: <strong>{r.TARGET_NAME}</strong>
                      </div>
                    )}
                    <div style={{ marginTop: 8, fontSize: 16, color: "var(--ink)" }}>
                      {r.REASON}
                    </div>

                    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--hairline)" }}>
                      <select
                        className="select"
                        style={{ maxWidth: 200 }}
                        value={draft.status}
                        onChange={(e) =>
                          setReportDrafts({
                            ...reportDrafts,
                            [r.REPORT_ID]: { ...draft, status: e.target.value },
                          })
                        }
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="IN_REVIEW">IN_REVIEW</option>
                        <option value="RESOLVED">RESOLVED</option>
                        <option value="DISMISSED">DISMISSED</option>
                      </select>
                      <input
                        className="input"
                        style={{ flex: 1, minWidth: 220 }}
                        placeholder="Admin note / action taken (optional)"
                        value={draft.admin_notes}
                        onChange={(e) =>
                          setReportDrafts({
                            ...reportDrafts,
                            [r.REPORT_ID]: { ...draft, admin_notes: e.target.value },
                          })
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={async () => {
                          await submitPost(
                            `/api/admin/trip-reports/${r.REPORT_ID}/status`,
                            draft,
                            `Report #${r.REPORT_ID}`
                          );
                          await loadTripReports();
                        }}
                      >
                        Update
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {tab === "cancellations" && (
        <section className="section-block" style={{ marginTop: 12 }}>
          <h2 className="section-label">[+] Cancelled Bookings &amp; Vendor Reasons ({cancellations.length})</h2>
          {cancellations.length === 0 ? (
            <p style={{ color: "var(--mute)" }}>[-] No cancelled bookings.</p>
          ) : (
            <div className="table-wrap">
              <table className="mono-table">
                <thead>
                  <tr>
                    <th>Booking</th>
                    <th>Traveler</th>
                    <th>Route &amp; Services</th>
                    <th>Cancelled By</th>
                    <th>Cancellation Reason</th>
                    <th>Refund</th>
                    <th>Cancelled At</th>
                  </tr>
                </thead>
                <tbody>
                  {cancellations.map((c) => (
                    <tr key={c.BOOKING_ID}>
                      <td>#{c.BOOKING_ID}</td>
                      <td>{c.USER_EMAIL}</td>
                      <td>
                        <div>{c.FROM_CITY ? `${c.FROM_CITY} -> ` : "Custom -> "}{c.TO_CITY}</div>
                        <div style={{ fontSize: 13, color: "var(--mute)" }}>
                          {c.GUIDE_NAME ? `Guide: ${c.GUIDE_NAME} (Rating: ${Number(c.GUIDE_RATING || 0).toFixed(2)}, Cancels: ${c.GUIDE_VENDOR_CANCEL_COUNT || 0})` : ""}
                          {c.GUIDE_NAME && c.HOTEL_NAME ? " · " : ""}
                          {c.HOTEL_NAME ? `Hotel: ${c.HOTEL_NAME}` : ""}
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${c.CANCELLED_BY === "VENDOR" ? "badge-danger" : "badge-warning"}`}>
                          {c.CANCELLED_BY || "CUSTOMER"}
                        </span>
                      </td>
                      <td>{c.CANCELLATION_REASON || "—"}</td>
                      <td>₹{c.REFUND_AMOUNT} / ₹{c.FINAL_COST}</td>
                      <td>{c.CANCELLED_AT || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "users" && (
        <div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 20 }}>
            <button
              type="button"
              className={`btn ${userSubTab === "vendors" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setUserSubTab("vendors")}
            >
              Vendors ({userDirectory.vendors.length})
            </button>
            <button
              type="button"
              className={`btn ${userSubTab === "students" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setUserSubTab("students")}
            >
              Student Customers ({userDirectory.students.length})
            </button>
            <button
              type="button"
              className={`btn ${userSubTab === "generals" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setUserSubTab("generals")}
            >
              General Customers ({userDirectory.generals.length})
            </button>
            <button
              type="button"
              className={`btn ${userSubTab === "bookings" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => {
                setBookingUserFilter("");
                setBookingStatusFilter("");
                setUserSubTab("bookings");
              }}
            >
              Customer Bookings ({allBookings.length})
            </button>
          </div>

          {userSubTab === "vendors" && (
          <section className="section-block" style={{ marginTop: 12 }}>
            <h2 className="section-label">[+] Registered Vendors ({userDirectory.vendors.length})</h2>
            <div className="table-wrap">
              <table className="mono-table">
                <thead>
                  <tr>
                    <th>Email</th><th>Business Name</th><th>Type</th><th>City</th><th>Phone</th><th>Services</th><th>Joined</th><th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {userDirectory.vendors.length === 0 ? (
                    <tr><td colSpan={8} style={{ color: "var(--mute)" }}>[-] No vendor accounts.</td></tr>
                  ) : (
                    userDirectory.vendors.map((v) => {
                      const isExpanded = expandedVendor === v.EMAIL_ID;
                      const vHotels = v.hotels || [];
                      const vGuides = v.guides || [];
                      return (
                        <Fragment key={v.EMAIL_ID}>
                          <tr>
                            <td>{v.EMAIL_ID}</td>
                            <td><strong>{v.BUSINESS_NAME}</strong></td>
                            <td><span className="badge badge-dark">{v.VENDOR_TYPE}</span></td>
                            <td>{v.CITY}</td>
                            <td>{v.PHONE}</td>
                            <td>{v.HOTEL_COUNT} hotels · {v.GUIDE_COUNT} guides</td>
                            <td>{v.CREATED_AT}</td>
                            <td>
                              <button
                                type="button"
                                className={`btn ${isExpanded ? "btn-primary" : "btn-secondary"}`}
                                style={{ minHeight: 38, padding: "4px 12px", fontSize: 14 }}
                                onClick={() => setExpandedVendor(isExpanded ? null : v.EMAIL_ID)}
                              >
                                {isExpanded ? "Hide Services" : "View Services"}
                              </button>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr>
                              <td colSpan={8} style={{ background: "var(--surface-soft)", padding: 20 }}>
                                <div className="split-grid">
                                  <div>
                                    <div className="section-label icon-inline" style={{ fontSize: 17, marginBottom: 10 }}>
                                      <Buildings size={16} />
                                      <span>Hotels under {v.BUSINESS_NAME} ({vHotels.length})</span>
                                    </div>
                                    {vHotels.length === 0 ? (
                                      <p style={{ color: "var(--mute)", margin: 0, fontSize: 15 }}>[-] No hotels registered.</p>
                                    ) : (
                                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                        {vHotels.map((h) => (
                                          <div key={`${h.CITY}-${h.NAME}`} style={{ borderBottom: "1px solid var(--hairline)", paddingBottom: 8 }}>
                                            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                                              <strong>{h.NAME} ({h.CITY})</strong>
                                              <span>₹{h.PRICE_PER_NIGHT}/night</span>
                                            </div>
                                            <div className="icon-inline" style={{ fontSize: 14, color: "var(--mute)", marginTop: 2 }}>
                                              <Star size={13} weight="fill" />
                                              <span>Rating {Number(h.RATING || 0).toFixed(2)} · {h.LOYAL_POINTS} pts</span>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>

                                  <div>
                                    <div className="section-label icon-inline" style={{ fontSize: 17, marginBottom: 10 }}>
                                      <Compass size={16} />
                                      <span>Guides under {v.BUSINESS_NAME} ({vGuides.length})</span>
                                    </div>
                                    {vGuides.length === 0 ? (
                                      <p style={{ color: "var(--mute)", margin: 0, fontSize: 15 }}>[-] No guides registered.</p>
                                    ) : (
                                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                        {vGuides.map((g) => (
                                          <div key={`${g.PH_NO}-${g.NAME}`} style={{ borderBottom: "1px solid var(--hairline)", paddingBottom: 8 }}>
                                            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                                              <strong>{g.NAME} ({g.CITY})</strong>
                                              <span>₹{g.COST} · {g.GUIDE_DURATION}d</span>
                                            </div>
                                            <div className="icon-inline" style={{ fontSize: 14, color: "var(--mute)", marginTop: 2 }}>
                                              <Star size={13} weight="fill" />
                                              <span>Rating {Number(g.RATING || 0).toFixed(2)} · Ph: {g.PH_NO} · Cancels: {g.VENDOR_CANCEL_COUNT || 0}</span>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
          )}

          {userSubTab === "students" && (
          <section className="section-block" style={{ marginTop: 12 }}>
            <h2 className="section-label">[+] Student Customers ({userDirectory.students.length})</h2>
            <div className="table-wrap">
              <table className="mono-table">
                <thead>
                  <tr>
                    <th>Email</th><th>Name</th><th>Age</th><th>College</th><th>City</th><th>Points</th><th>Bookings</th><th>Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {userDirectory.students.length === 0 ? (
                    <tr><td colSpan={8} style={{ color: "var(--mute)" }}>[-] No student accounts.</td></tr>
                  ) : (
                    userDirectory.students.map((s) => (
                      <tr key={s.EMAIL_ID}>
                        <td>{s.EMAIL_ID}</td><td>{s.NAME}</td><td>{s.AGE}</td>
                        <td>{s.COLLEGE_NAME}</td><td>{s.COLLEGE_CITY}</td>
                        <td>{s.LOYAL_POINTS}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ minHeight: 34, padding: "4px 10px", fontSize: 13 }}
                            onClick={() => {
                              setBookingUserFilter(s.EMAIL_ID);
                              setBookingStatusFilter("COMPLETED");
                              setUserSubTab("bookings");
                            }}
                          >
                            {s.TOTAL_BOOKINGS} · View
                          </button>
                        </td>
                        <td>{s.CREATED_AT}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
          )}

          {userSubTab === "generals" && (
          <section className="section-block" style={{ marginTop: 12 }}>
            <h2 className="section-label">[+] General Customers ({userDirectory.generals.length})</h2>
            <div className="table-wrap">
              <table className="mono-table">
                <thead>
                  <tr>
                    <th>Email</th><th>Name</th><th>Age</th><th>Points</th><th>Bookings</th><th>Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {userDirectory.generals.length === 0 ? (
                    <tr><td colSpan={6} style={{ color: "var(--mute)" }}>[-] No general customer accounts.</td></tr>
                  ) : (
                    userDirectory.generals.map((g) => (
                      <tr key={g.EMAIL_ID}>
                        <td>{g.EMAIL_ID}</td><td>{g.NAME}</td><td>{g.AGE}</td>
                        <td>{g.LOYAL_POINTS}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ minHeight: 34, padding: "4px 10px", fontSize: 13 }}
                            onClick={() => {
                              setBookingUserFilter(g.EMAIL_ID);
                              setBookingStatusFilter("COMPLETED");
                              setUserSubTab("bookings");
                            }}
                          >
                            {g.TOTAL_BOOKINGS} · View
                          </button>
                        </td>
                        <td>{g.CREATED_AT}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
          )}

          {userSubTab === "bookings" && (() => {
            const visibleBookings = allBookings.filter((b) => {
              if (bookingUserFilter && b.USER_EMAIL !== bookingUserFilter) return false;
              if (bookingStatusFilter && b.BOOKING_STATUS !== bookingStatusFilter) return false;
              return true;
            });
            const statusBadge = (st) => {
              if (st === "CONFIRMED" || st === "COMPLETED") return "badge-success";
              if (st === "CANCELLED") return "badge-danger";
              return "badge-warning";
            };
            return (
              <section className="section-block" style={{ marginTop: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
                  <div>
                    <h2 className="section-label" style={{ margin: 0 }}>
                      [+] {bookingUserFilter ? `Bookings for ${bookingUserFilter}` : "All Customer Bookings"} ({visibleBookings.length} / {allBookings.length})
                    </h2>
                  </div>
                  <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                    {bookingUserFilter && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setBookingUserFilter("")}
                      >
                        Show All Customers
                      </button>
                    )}
                    <select
                      className="select"
                      style={{ maxWidth: 220 }}
                      value={bookingStatusFilter}
                      onChange={(e) => setBookingStatusFilter(e.target.value)}
                    >
                      <option value="">All Statuses</option>
                      <option value="CONFIRMED">CONFIRMED</option>
                      <option value="COMPLETED">COMPLETED</option>
                      <option value="CANCELLED">CANCELLED</option>
                      <option value="PENDING">PENDING</option>
                    </select>
                  </div>
                </div>
                <div className="table-wrap">
                  <table className="mono-table">
                    <thead>
                      <tr>
                        <th>ID</th><th>Customer</th><th>Route &amp; Services</th><th>Travel Date</th><th>Seats</th><th>Total</th><th>Status</th><th>Booked On</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleBookings.length === 0 ? (
                        <tr><td colSpan={8} style={{ color: "var(--mute)" }}>[-] No customer bookings found.</td></tr>
                      ) : (
                        visibleBookings.map((b) => (
                          <tr key={b.BOOKING_ID}>
                            <td>#{b.BOOKING_ID}</td>
                            <td>
                              <div>{b.USER_EMAIL}</div>
                              <div style={{ fontSize: 13, color: "var(--mute)" }}>{b.USER_TYPE}</div>
                            </td>
                            <td>
                              <div>
                                {b.FROM_CITY ? `${b.FROM_CITY} -> ` : "Custom -> "}{b.TO_CITY}
                                {b.TRANSPORT_METHOD ? ` (${b.TRANSPORT_METHOD})` : ""}
                              </div>
                              <div style={{ fontSize: 13, color: "var(--mute)" }}>
                                {b.HOTEL_NAME ? `Hotel: ${b.HOTEL_NAME}` : ""}
                                {b.HOTEL_NAME && b.GUIDE_NAME ? " · " : ""}
                                {b.GUIDE_NAME ? `Guide: ${b.GUIDE_NAME}` : ""}
                              </div>
                            </td>
                            <td>{b.TRAVEL_DATE}</td>
                            <td>{b.NUM_SEATS}</td>
                            <td>
                              <strong>₹{b.FINAL_COST}</strong>
                              {b.REFUND_AMOUNT > 0 ? <div style={{ fontSize: 13, color: "var(--mute)" }}>Refund: ₹{b.REFUND_AMOUNT}</div> : null}
                            </td>
                            <td><span className={`badge ${statusBadge(b.BOOKING_STATUS)}`}>{b.BOOKING_STATUS}</span></td>
                            <td>{b.BOOKING_DATE}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })()}
        </div>
      )}

      {tab === "audit" && (() => {
        const uniqueTables = [...new Set(auditLogs.map((a) => a.TABLE_NAME).filter(Boolean))].sort();
        const uniqueActions = [...new Set(auditLogs.map((a) => a.ACTION_TYPE).filter(Boolean))].sort();
        const uniqueUsers = [...new Set(auditLogs.map((a) => a.CHANGED_BY).filter(Boolean))].sort();

        const filteredLogs = auditLogs
          .filter((a) => {
            if (auditFilters.AUDIT_ID && !String(a.AUDIT_ID).includes(auditFilters.AUDIT_ID.trim())) return false;
            if (auditFilters.TABLE_NAME && a.TABLE_NAME !== auditFilters.TABLE_NAME) return false;
            if (auditFilters.ACTION_TYPE && a.ACTION_TYPE !== auditFilters.ACTION_TYPE) return false;
            if (auditFilters.RECORD_KEY && !String(a.RECORD_KEY || "").toLowerCase().includes(auditFilters.RECORD_KEY.trim().toLowerCase())) return false;
            if (auditFilters.CHANGED_BY && a.CHANGED_BY !== auditFilters.CHANGED_BY) return false;
            if (auditFilters.GUIDE_INFO && !String(a.GUIDE_INFO || "").toLowerCase().includes(auditFilters.GUIDE_INFO.trim().toLowerCase())) return false;
            if (auditFilters.DETAILS && !String(a.DETAILS || "").toLowerCase().includes(auditFilters.DETAILS.trim().toLowerCase())) return false;
            if (auditFilters.CREATED_AT && !String(a.CREATED_AT || "").toLowerCase().includes(auditFilters.CREATED_AT.trim().toLowerCase())) return false;
            return true;
          })
          .sort((a, b) => {
            const { key, dir } = auditSort;
            const mul = dir === "asc" ? 1 : -1;
            if (key === "AUDIT_ID") return (Number(a.AUDIT_ID) - Number(b.AUDIT_ID)) * mul;
            return String(a[key] || "").localeCompare(String(b[key] || "")) * mul;
          });

        const toggleSort = (key) => {
          setAuditSort((prev) => ({
            key,
            dir: prev.key === key && prev.dir === "asc" ? "desc" : "asc",
          }));
        };
        const sortLabel = (key) => (auditSort.key === key ? (auditSort.dir === "asc" ? " ↑" : " ↓") : "");
        const hasFilter = Object.values(auditFilters).some(Boolean);

        return (
          <section className="section-block" style={{ marginTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
              <h2 className="section-label" style={{ margin: 0 }}>
                [+] Recent Audit Logs ({filteredLogs.length} / {auditLogs.length})
              </h2>
              {hasFilter && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() =>
                    setAuditFilters({
                      AUDIT_ID: "",
                      TABLE_NAME: "",
                      ACTION_TYPE: "",
                      RECORD_KEY: "",
                      CHANGED_BY: "",
                      GUIDE_INFO: "",
                      DETAILS: "",
                      CREATED_AT: "",
                    })
                  }
                >
                  Clear Filters
                </button>
              )}
            </div>
            <div className="table-wrap">
              <table className="mono-table">
                <thead>
                  <tr>
                    <th style={{ cursor: "pointer" }} onClick={() => toggleSort("AUDIT_ID")}>ID{sortLabel("AUDIT_ID")}</th>
                    <th style={{ cursor: "pointer" }} onClick={() => toggleSort("TABLE_NAME")}>Table{sortLabel("TABLE_NAME")}</th>
                    <th style={{ cursor: "pointer" }} onClick={() => toggleSort("ACTION_TYPE")}>Action{sortLabel("ACTION_TYPE")}</th>
                    <th style={{ cursor: "pointer" }} onClick={() => toggleSort("RECORD_KEY")}>Key{sortLabel("RECORD_KEY")}</th>
                    <th style={{ cursor: "pointer" }} onClick={() => toggleSort("CHANGED_BY")}>By{sortLabel("CHANGED_BY")}</th>
                    <th style={{ cursor: "pointer" }} onClick={() => toggleSort("GUIDE_INFO")}>Guide{sortLabel("GUIDE_INFO")}</th>
                    <th style={{ cursor: "pointer" }} onClick={() => toggleSort("DETAILS")}>Details{sortLabel("DETAILS")}</th>
                    <th style={{ cursor: "pointer" }} onClick={() => toggleSort("CREATED_AT")}>Time{sortLabel("CREATED_AT")}</th>
                  </tr>
                  <tr>
                    <th>
                      <input
                        className="input"
                        style={{ height: 38, minWidth: 65, padding: "6px 8px", fontSize: 14 }}
                        placeholder="ID"
                        value={auditFilters.AUDIT_ID}
                        onChange={(e) => setAuditFilters({ ...auditFilters, AUDIT_ID: e.target.value })}
                      />
                    </th>
                    <th>
                      <select
                        className="select"
                        style={{ height: 38, minWidth: 120, padding: "6px 8px", fontSize: 14 }}
                        value={auditFilters.TABLE_NAME}
                        onChange={(e) => setAuditFilters({ ...auditFilters, TABLE_NAME: e.target.value })}
                      >
                        <option value="">All Tables</option>
                        {uniqueTables.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </th>
                    <th>
                      <select
                        className="select"
                        style={{ height: 38, minWidth: 110, padding: "6px 8px", fontSize: 14 }}
                        value={auditFilters.ACTION_TYPE}
                        onChange={(e) => setAuditFilters({ ...auditFilters, ACTION_TYPE: e.target.value })}
                      >
                        <option value="">All Actions</option>
                        {uniqueActions.map((act) => (
                          <option key={act} value={act}>{act}</option>
                        ))}
                      </select>
                    </th>
                    <th>
                      <input
                        className="input"
                        style={{ height: 38, minWidth: 90, padding: "6px 8px", fontSize: 14 }}
                        placeholder="Filter Key"
                        value={auditFilters.RECORD_KEY}
                        onChange={(e) => setAuditFilters({ ...auditFilters, RECORD_KEY: e.target.value })}
                      />
                    </th>
                    <th>
                      <select
                        className="select"
                        style={{ height: 38, minWidth: 130, padding: "6px 8px", fontSize: 14 }}
                        value={auditFilters.CHANGED_BY}
                        onChange={(e) => setAuditFilters({ ...auditFilters, CHANGED_BY: e.target.value })}
                      >
                        <option value="">All Users</option>
                        {uniqueUsers.map((u) => (
                          <option key={u} value={u}>{u}</option>
                        ))}
                      </select>
                    </th>
                    <th>
                      <input
                        className="input"
                        style={{ height: 38, minWidth: 150, padding: "6px 8px", fontSize: 14 }}
                        placeholder="Filter Guide"
                        value={auditFilters.GUIDE_INFO}
                        onChange={(e) => setAuditFilters({ ...auditFilters, GUIDE_INFO: e.target.value })}
                      />
                    </th>
                    <th>
                      <input
                        className="input"
                        style={{ height: 38, minWidth: 140, padding: "6px 8px", fontSize: 14 }}
                        placeholder="Filter Details"
                        value={auditFilters.DETAILS}
                        onChange={(e) => setAuditFilters({ ...auditFilters, DETAILS: e.target.value })}
                      />
                    </th>
                    <th>
                      <input
                        className="input"
                        style={{ height: 38, minWidth: 120, padding: "6px 8px", fontSize: 14 }}
                        placeholder="Filter Time"
                        value={auditFilters.CREATED_AT}
                        onChange={(e) => setAuditFilters({ ...auditFilters, CREATED_AT: e.target.value })}
                      />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ color: "var(--mute)" }}>[-] No matching audit log entries.</td>
                    </tr>
                  ) : (
                    filteredLogs.map((a) => (
                      <tr key={a.AUDIT_ID}>
                        <td>#{a.AUDIT_ID}</td><td>{a.TABLE_NAME}</td><td>{a.ACTION_TYPE}</td>
                        <td>{a.RECORD_KEY}</td><td>{a.CHANGED_BY}</td>
                        <td>{a.GUIDE_INFO || "—"}</td>
                        <td>{a.DETAILS}</td><td>{a.CREATED_AT}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        );
      })()}
    </div>
  );
}
