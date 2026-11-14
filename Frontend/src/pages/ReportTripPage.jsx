import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Flag } from "@phosphor-icons/react";
import { apiFetch } from "../api";

const CATEGORY_OPTIONS = [
  { value: "GUIDE", label: "Guide", placeholder: "Guide name (e.g., Karthik Bopanna)" },
  { value: "RESTAURANT", label: "Restaurant / Hotel", placeholder: "Restaurant or hotel name & location" },
  { value: "PACKAGE", label: "Package", placeholder: "Package name / route (e.g., Package #1)" },
  { value: "OTHER", label: "Other Reasons", placeholder: "Subject / area of concern" },
];

export default function ReportTripPage() {
  const [searchParams] = useSearchParams();
  const initialBookingId = searchParams.get("bookingId") || "";

  const [bookings, setBookings] = useState([]);
  const [guides, setGuides] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [packages, setPackages] = useState([]);
  const [reports, setReports] = useState([]);

  const [bookingId, setBookingId] = useState(initialBookingId);
  const [category, setCategory] = useState("GUIDE");
  const [targetName, setTargetName] = useState("");
  const [manualMode, setManualMode] = useState(false);
  const [reason, setReason] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const [bData, rData, gData, hData, pData] = await Promise.all([
        apiFetch("/api/bookings/my"),
        apiFetch("/api/reports/my"),
        apiFetch("/api/guides"),
        apiFetch("/api/hotels"),
        apiFetch("/api/packages"),
      ]);
      setBookings(bData);
      setReports(rData);
      setGuides(gData);
      setHotels(hData);
      setPackages(pData);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Auto-populate targetName when booking or category changes
  useEffect(() => {
    setManualMode(false);
    if (bookingId) {
      const b = bookings.find((item) => String(item.BOOKING_ID) === String(bookingId));
      if (!b) return;
      if (category === "GUIDE") {
        setTargetName(b.GUIDE_NAME || "");
      } else if (category === "RESTAURANT") {
        setTargetName(b.HOTEL_NAME || "");
      } else if (category === "PACKAGE") {
        const route = b.FROM_CITY ? `${b.FROM_CITY} -> ${b.TO_CITY}` : `Custom -> ${b.TO_CITY}`;
        setTargetName(`Package #${b.PACKAGE_ID} (${route})`);
      } else {
        setTargetName("");
      }
      return;
    }

    // No booking selected: default to first catalog item for Guide / Restaurant-Hotel / Package
    if (category === "GUIDE") {
      setTargetName(guides.length ? guides[0].NAME : "");
    } else if (category === "RESTAURANT") {
      setTargetName(hotels.length ? `${hotels[0].NAME} (${hotels[0].CITY})` : "");
    } else if (category === "PACKAGE") {
      if (packages.length) {
        const p = packages[0];
        setTargetName(`Package #${p.PACKAGE_ID} (${p.FROM_CITY} -> ${p.TO_CITY})`);
      } else {
        setTargetName("");
      }
    } else {
      setTargetName("");
    }
  }, [bookingId, category, bookings, guides, hotels, packages]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    setSubmitting(true);
    try {
      const selectedBooking = bookings.find((b) => String(b.BOOKING_ID) === String(bookingId));
      const res = await apiFetch("/api/reports", {
        method: "POST",
        body: JSON.stringify({
          booking_id: bookingId ? Number(bookingId) : null,
          package_id: selectedBooking ? selectedBooking.PACKAGE_ID : null,
          report_category: category,
          target_name: targetName.trim() || null,
          reason: reason.trim(),
        }),
      });
      setMsg(`[x] Report #${res.report_id} submitted to admin.`);
      setReason("");
      await loadData();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadge = (status) => {
    if (status === "RESOLVED") return "badge-success";
    if (status === "DISMISSED") return "badge-danger";
    if (status === "OPEN") return "badge-warning";
    return "";
  };

  const activeCategoryMeta = CATEGORY_OPTIONS.find((c) => c.value === category) || CATEGORY_OPTIONS[0];

  const renderTargetPicker = () => {
    if (category === "OTHER") {
      return (
        <div className="field" style={{ marginBottom: 14 }}>
          <label className="field-label" htmlFor="rep_target">Subject (Optional)</label>
          <input
            id="rep_target"
            className="input"
            placeholder={activeCategoryMeta.placeholder}
            value={targetName}
            onChange={(e) => setTargetName(e.target.value)}
          />
        </div>
      );
    }

    let options = [];
    if (category === "GUIDE") {
      options = guides.map((g) => ({
        key: `${g.PH_NO}-${g.NAME}`,
        value: g.NAME,
        label: `${g.NAME} (${g.CITY})`,
      }));
    } else if (category === "RESTAURANT") {
      options = hotels.map((h) => ({
        key: `${h.CITY}-${h.NAME}`,
        value: `${h.NAME} (${h.CITY})`,
        label: `${h.NAME} (${h.CITY})`,
      }));
    } else if (category === "PACKAGE") {
      options = packages.map((p) => ({
        key: p.PACKAGE_ID,
        value: `Package #${p.PACKAGE_ID} (${p.FROM_CITY} -> ${p.TO_CITY})`,
        label: `Package #${p.PACKAGE_ID} · ${p.FROM_CITY} -> ${p.TO_CITY}`,
      }));
    }

    // Ensure current auto-filled booking value is selectable even if formatted slightly differently
    const hasExactMatch = options.some((o) => o.value === targetName);
    const selectVal = manualMode ? "__MANUAL__" : targetName;

    return (
      <>
        <div className="field" style={{ marginBottom: 14 }}>
          <label className="field-label" htmlFor="rep_target_sel">
            Select {activeCategoryMeta.label}
          </label>
          <select
            id="rep_target_sel"
            className="select"
            value={selectVal}
            onChange={(e) => {
              if (e.target.value === "__MANUAL__") {
                setManualMode(true);
                setTargetName("");
              } else {
                setManualMode(false);
                setTargetName(e.target.value);
              }
            }}
          >
            {targetName && !hasExactMatch && !manualMode && (
              <option value={targetName}>{targetName}</option>
            )}
            {options.map((o) => (
              <option key={o.key} value={o.value}>
                {o.label}
              </option>
            ))}
            <option value="__MANUAL__">Other / Enter {activeCategoryMeta.label} Name Manually...</option>
          </select>
        </div>

        {manualMode && (
          <div className="field" style={{ marginBottom: 14 }}>
            <label className="field-label" htmlFor="rep_target">
              Enter {activeCategoryMeta.label} Name
            </label>
            <input
              id="rep_target"
              className="input"
              placeholder={activeCategoryMeta.placeholder}
              value={targetName}
              onChange={(e) => setTargetName(e.target.value)}
              required
            />
          </div>
        )}
      </>
    );
  };

  return (
    <div className="container" style={{ paddingTop: 28 }}>
      <p style={{ margin: "0 0 12px 0", fontSize: 15, color: "var(--mute)" }}>
        <Link to="/bookings">&lt;- Back to My Bookings</Link>
      </p>

      <h1 className="display-xl">Report a Trip Issue</h1>
      <p style={{ color: "var(--body)", marginTop: 0 }}>
        Report concerns about a Guide, Restaurant / Hotel, Package, or Other trip aspects directly to the Admin team.
      </p>

      <div className="split-grid" style={{ marginTop: 24 }}>
        <form className="soft-box" onSubmit={handleSubmit}>
          <div className="section-label icon-inline">
            <Flag size={20} />
            <span>Submit Report to Admin</span>
          </div>

          <div className="field" style={{ marginBottom: 14 }}>
            <label className="field-label" htmlFor="rep_booking">Related Booking (Optional)</label>
            <select
              id="rep_booking"
              className="select"
              value={bookingId}
              onChange={(e) => setBookingId(e.target.value)}
            >
              <option value="">General / Not tied to a specific booking</option>
              {bookings.map((b) => (
                <option key={b.BOOKING_ID} value={b.BOOKING_ID}>
                  #{b.BOOKING_ID} · {b.FROM_CITY ? `${b.FROM_CITY} -> ` : "Custom -> "}{b.TO_CITY} ({b.TRAVEL_DATE})
                </option>
              ))}
            </select>
          </div>

          <div className="field" style={{ marginBottom: 14 }}>
            <label className="field-label" htmlFor="rep_cat">What are you reporting?</label>
            <select
              id="rep_cat"
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              required
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {renderTargetPicker()}

          <div className="field" style={{ marginBottom: 16 }}>
            <label className="field-label" htmlFor="rep_reason">Reason / Details</label>
            <textarea
              id="rep_reason"
              className="textarea"
              rows={4}
              placeholder="Describe the issue clearly for the admin..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
          </div>

          {msg && <div className="alert alert-success">{msg}</div>}
          {err && <div className="alert alert-error">{err}</div>}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Submitting..." : "Submit Report"}
          </button>
        </form>

        <div className="soft-box">
          <div className="section-label">My Submitted Reports ({reports.length})</div>

          {loading && <p>Loading reports...</p>}
          {!loading && reports.length === 0 && (
            <p style={{ color: "var(--mute)", margin: 0 }}>
              [-] No reports submitted yet.
            </p>
          )}

          {reports.map((r) => (
            <div key={r.REPORT_ID} className="list-row">
              <div className="list-row-main">
                <div className="list-row-title" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span>Report #{r.REPORT_ID}</span>
                  <span className="badge">{r.REPORT_CATEGORY}</span>
                  <span className={`badge ${statusBadge(r.STATUS)}`}>{r.STATUS}</span>
                </div>
                <div className="list-row-meta">
                  {r.TARGET_NAME ? <strong>{r.TARGET_NAME}</strong> : null}
                  {r.TARGET_NAME && r.BOOKING_ID ? " · " : ""}
                  {r.BOOKING_ID ? `Booking #${r.BOOKING_ID}` : ""}
                  {r.TO_CITY ? ` (${r.FROM_CITY ? `${r.FROM_CITY} -> ` : ""}${r.TO_CITY})` : ""}
                </div>
                <div className="list-row-meta" style={{ color: "var(--ink)", marginTop: 8 }}>
                  {r.REASON}
                </div>
                {r.ADMIN_NOTES && (
                  <div className="list-row-meta" style={{ marginTop: 6 }}>
                    Admin Note: <strong>{r.ADMIN_NOTES}</strong>
                  </div>
                )}
                <div className="list-row-meta" style={{ fontSize: 13, color: "var(--mute)" }}>
                  Submitted: {r.CREATED_AT}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
