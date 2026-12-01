import { useEffect, useState } from "react";
import { apiFetch } from "../api";
import { Buildings, Compass, Star, MapPin, Ticket, CalendarBlank } from "../components/TravelIcon";

export default function VendorPage() {
  const [data, setData] = useState(null);
  const [bookings, setBookings] = useState([]);

  const [hotelForm, setHotelForm] = useState({
    city: "", name: "", price_per_night: 1500, review: "", loyal_points: 15,
  });
  const [guideForm, setGuideForm] = useState({
    ph_no: "", name: "", email_id: "", city: "", cost: 500, guide_duration: 3,
  });

  const [hotelPriceDrafts, setHotelPriceDrafts] = useState({});
  const [guideCostDrafts, setGuideCostDrafts] = useState({});

  const [cancelBookingId, setCancelBookingId] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [reportBookingId, setReportBookingId] = useState(null);
  const [reportReason, setReportReason] = useState("");
  const [myReports, setMyReports] = useState([]);
  const [activeRegForm, setActiveRegForm] = useState(null);

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const loadListings = async () => {
    try {
      const [res, bRows, rRows] = await Promise.all([
        apiFetch("/api/vendor/listings"),
        apiFetch("/api/vendor/bookings"),
        apiFetch("/api/reports/my").catch(() => []),
      ]);
      setData(res);
      setBookings(bRows);
      setMyReports(Array.isArray(rRows) ? rRows : []);

      const hDrafts = {};
      res.hotels.forEach((h) => {
        hDrafts[`${h.CITY}|||${h.NAME}`] = h.PRICE_PER_NIGHT;
      });
      setHotelPriceDrafts(hDrafts);

      const gDrafts = {};
      res.guides.forEach((g) => {
        gDrafts[`${g.PH_NO}|||${g.NAME}`] = {
          cost: g.COST,
          guide_duration: g.GUIDE_DURATION,
        };
      });
      setGuideCostDrafts(gDrafts);

      setHotelForm((f) => ({ ...f, city: f.city || res.profile.CITY }));
      setGuideForm((f) => ({
        ...f,
        city: f.city || res.profile.CITY,
        email_id: f.email_id || res.profile.EMAIL_ID,
      }));
    } catch (e) {
      setErr(e.message);
    }
  };

  useEffect(() => {
    loadListings();
  }, []);

  const handleAddHotel = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/api/vendor/hotels", {
        method: "POST",
        body: JSON.stringify({
          ...hotelForm,
          price_per_night: Number(hotelForm.price_per_night),
          loyal_points: Number(hotelForm.loyal_points),
        }),
      });
      setMsg(`[x] ${res.message}`);
      setHotelForm((f) => ({ ...f, name: "", review: "" }));
      setActiveRegForm(null);
      await loadListings();
    } catch (e2) {
      setErr(e2.message);
    }
  };

  const handleAddGuide = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/api/vendor/guides", {
        method: "POST",
        body: JSON.stringify({
          ...guideForm,
          cost: Number(guideForm.cost),
          guide_duration: Number(guideForm.guide_duration),
        }),
      });
      setMsg(`[x] ${res.message}`);
      setGuideForm((f) => ({ ...f, ph_no: "", name: "" }));
      setActiveRegForm(null);
      await loadListings();
    } catch (e2) {
      setErr(e2.message);
    }
  };

  const handleUpdateHotelCost = async (h) => {
    setMsg("");
    setErr("");
    const key = `${h.CITY}|||${h.NAME}`;
    try {
      const res = await apiFetch("/api/vendor/hotels/cost", {
        method: "POST",
        body: JSON.stringify({
          city: h.CITY,
          name: h.NAME,
          price_per_night: Number(hotelPriceDrafts[key]),
        }),
      });
      setMsg(`[x] ${res.message}`);
      await loadListings();
    } catch (e2) {
      setErr(e2.message);
    }
  };

  const handleUpdateGuideCost = async (g) => {
    setMsg("");
    setErr("");
    const key = `${g.PH_NO}|||${g.NAME}`;
    const draft = guideCostDrafts[key] || { cost: g.COST, guide_duration: g.GUIDE_DURATION };
    try {
      const res = await apiFetch("/api/vendor/guides/cost", {
        method: "POST",
        body: JSON.stringify({
          ph_no: g.PH_NO,
          name: g.NAME,
          cost: Number(draft.cost),
          guide_duration: Number(draft.guide_duration),
        }),
      });
      setMsg(`[x] ${res.message}`);
      await loadListings();
    } catch (e2) {
      setErr(e2.message);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    setMsg("");
    setErr("");
    if (!cancelReason.trim()) {
      setErr("Please enter a reason for cancelling this booking.");
      return;
    }
    try {
      const res = await apiFetch(`/api/vendor/bookings/${bookingId}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: cancelReason.trim() }),
      });
      setMsg(`[x] Booking #${bookingId}: ${res.message}`);
      setCancelBookingId(null);
      setCancelReason("");
      await loadListings();
    } catch (e2) {
      setErr(e2.message);
    }
  };

  const handleReportCustomer = async (booking) => {
    setMsg("");
    setErr("");
    if (!reportReason.trim()) {
      setErr("Please enter a reason for reporting this customer.");
      return;
    }
    try {
      const res = await apiFetch("/api/reports", {
        method: "POST",
        body: JSON.stringify({
          booking_id: booking.BOOKING_ID,
          package_id: booking.PACKAGE_ID,
          report_category: "CUSTOMER",
          target_name: booking.USER_EMAIL,
          reason: reportReason.trim(),
        }),
      });
      setMsg(`[x] Report #${res.report_id} filed against ${booking.USER_EMAIL} and sent to Admin.`);
      setReportBookingId(null);
      setReportReason("");
      await loadListings();
    } catch (e2) {
      setErr(e2.message);
    }
  };

  const badgeClass = (status) => {
    if (status === "CONFIRMED" || status === "COMPLETED") return "badge-success";
    if (status === "CANCELLED") return "badge-danger";
    return "badge-warning";
  };

  if (!data) {
    return (
      <div className="container" style={{ paddingTop: 28 }}>
        {err ? <div className="alert alert-error">{err}</div> : "Loading vendor portal..."}
      </div>
    );
  }

  const { profile, hotels, guides } = data;
  const canHotel = profile.VENDOR_TYPE === "HOTEL_OWNER" || profile.VENDOR_TYPE === "BOTH";
  const canGuide = profile.VENDOR_TYPE === "GUIDE" || profile.VENDOR_TYPE === "BOTH";

  return (
    <div className="container" style={{ paddingTop: 28 }}>
      <h1 className="display-xl">Vendor Portal</h1>
      <div className="soft-box" style={{ marginBottom: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <div>
            <strong>{profile.BUSINESS_NAME}</strong>{" "}
            <span className="badge badge-dark">{profile.VENDOR_TYPE}</span>
          </div>
          <div className="icon-inline" style={{ fontSize: 14, color: "var(--body)" }}>
            <MapPin size={14} />
            <span>{profile.CITY} · {profile.PHONE} · {profile.EMAIL_ID}</span>
          </div>
        </div>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-error">{err}</div>}

      <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap", marginBottom: activeRegForm ? 20 : 8 }}>
        {canHotel && (
          <button
            type="button"
            className={`btn ${activeRegForm === "hotel" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setActiveRegForm(activeRegForm === "hotel" ? null : "hotel")}
          >
            <Buildings size={18} />
            <span>[+] Register Your Hotel / Restaurant</span>
          </button>
        )}
        {canGuide && (
          <button
            type="button"
            className={`btn ${activeRegForm === "guide" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setActiveRegForm(activeRegForm === "guide" ? null : "guide")}
          >
            <Compass size={18} />
            <span>[+] Register as a Guide</span>
          </button>
        )}
      </div>

      {activeRegForm && (
        <div style={{ maxWidth: 640, margin: "0 auto" }}>
          {canHotel && activeRegForm === "hotel" && (
            <form className="soft-box" onSubmit={handleAddHotel}>
              <div className="section-label icon-inline">
                <Buildings size={16} />
                <span>[+] Register Your Hotel / Restaurant</span>
              </div>
              <div className="form-grid" style={{ marginBottom: 10 }}>
                <div className="field">
                  <label className="field-label">City</label>
                  <input
                    className="input"
                    value={hotelForm.city}
                    onChange={(e) => setHotelForm({ ...hotelForm, city: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label">Hotel / Restaurant Name</label>
                  <input
                    className="input"
                    placeholder="e.g. Coffee Mist Resort"
                    value={hotelForm.name}
                    onChange={(e) => setHotelForm({ ...hotelForm, name: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label">Price / Night (₹)</label>
                  <input
                    type="number"
                    min="1"
                    className="input"
                    value={hotelForm.price_per_night}
                    onChange={(e) => setHotelForm({ ...hotelForm, price_per_night: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label">Loyalty Points</label>
                  <input
                    type="number"
                    min="0"
                    max="1000"
                    className="input"
                    value={hotelForm.loyal_points}
                    onChange={(e) => setHotelForm({ ...hotelForm, loyal_points: e.target.value })}
                  />
                </div>
              </div>
              <div className="field" style={{ marginBottom: 12 }}>
                <label className="field-label">Description</label>
                <input
                  className="input"
                  placeholder="Amenities, location highlights..."
                  value={hotelForm.review}
                  onChange={(e) => setHotelForm({ ...hotelForm, review: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-primary">Add Hotel</button>
            </form>
          )}

          {canGuide && activeRegForm === "guide" && (
            <form className="soft-box" onSubmit={handleAddGuide}>
              <div className="section-label icon-inline">
                <Compass size={16} />
                <span>[+] Register as a Guide</span>
              </div>
              <div className="form-grid" style={{ marginBottom: 12 }}>
                <div className="field">
                  <label className="field-label">Phone Number</label>
                  <input
                    className="input"
                    minLength={10}
                    maxLength={10}
                    pattern="[0-9]{10}"
                    title="Enter an exact 10-digit phone number"
                    placeholder="e.g. 9876501234"
                    value={guideForm.ph_no}
                    onChange={(e) => setGuideForm({ ...guideForm, ph_no: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label">Guide Name</label>
                  <input
                    className="input"
                    pattern="[A-Za-z][A-Za-z .-]*"
                    title="Guide name must contain only letters and spaces (no numbers)"
                    placeholder="e.g. Karthik Bopanna"
                    value={guideForm.name}
                    onChange={(e) => setGuideForm({ ...guideForm, name: e.target.value.replace(/[^A-Za-z .-]/g, "") })}
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label">City</label>
                  <input
                    className="input"
                    value={guideForm.city}
                    onChange={(e) => setGuideForm({ ...guideForm, city: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label">Contact Email</label>
                  <input
                    type="email"
                    className="input"
                    value={guideForm.email_id}
                    onChange={(e) => setGuideForm({ ...guideForm, email_id: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label">Cost (₹)</label>
                  <input
                    type="number"
                    min="0"
                    className="input"
                    value={guideForm.cost}
                    onChange={(e) => setGuideForm({ ...guideForm, cost: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label">Duration (days)</label>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    className="input"
                    value={guideForm.guide_duration}
                    onChange={(e) => setGuideForm({ ...guideForm, guide_duration: e.target.value })}
                    required
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary">Register Guide</button>
            </form>
          )}
        </div>
      )}

      {/* Bookings for Vendor Services */}
      <section className="section-block">
        <h2 className="section-label">[+] Bookings for Your Services ({bookings.length})</h2>
        {bookings.length === 0 ? (
          <p style={{ color: "var(--mute)" }}>No bookings for your services yet.</p>
        ) : (
          bookings.map((b) => (
            <div key={b.BOOKING_ID} className="list-row" style={{ flexDirection: "column", alignItems: "stretch" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
                <div className="list-row-main">
                  <div className="list-row-title" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span className="icon-inline">
                      <Ticket size={16} />
                      <span>
                        Booking #{b.BOOKING_ID}: {b.FROM_CITY ? `${b.FROM_CITY} -> ` : "Custom -> "}
                        {b.TO_CITY}
                      </span>
                    </span>
                    <span className={`badge ${badgeClass(b.BOOKING_STATUS)}`}>{b.BOOKING_STATUS}</span>
                  </div>
                  <div className="list-row-meta" style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                    <span>Traveler: <strong>{b.USER_EMAIL}</strong></span>
                    <span className="icon-inline">
                      <CalendarBlank size={14} />
                      <span>{b.TRAVEL_DATE}</span>
                    </span>
                    <span>Seats: {b.NUM_SEATS}</span>
                    <span>Total: <strong>₹{b.FINAL_COST}</strong></span>
                  </div>
                  <div className="list-row-meta">
                    {b.OWNS_HOTEL ? `Hotel: ${b.HOTEL_NAME}${b.HOTEL_CHECKIN ? ` (${b.HOTEL_CHECKIN} to ${b.HOTEL_CHECKOUT})` : ""}  ` : ""}
                    {b.OWNS_GUIDE ? `Guide: ${b.GUIDE_NAME} (Rating: ${Number(b.GUIDE_RATING || 0).toFixed(2)}, Cancellations: ${b.GUIDE_VENDOR_CANCEL_COUNT || 0})` : ""}
                  </div>
                  {b.BOOKING_STATUS === "CANCELLED" && (
                    <div className="list-row-meta" style={{ color: "var(--danger)" }}>
                      Cancelled by {b.CANCELLED_BY || "N/A"}
                      {b.CANCELLATION_REASON ? ` · Reason: ${b.CANCELLATION_REASON}` : ""}
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setCancelBookingId(null);
                      setReportBookingId(reportBookingId === b.BOOKING_ID ? null : b.BOOKING_ID);
                      setReportReason("");
                    }}
                  >
                    {reportBookingId === b.BOOKING_ID ? "Close" : "Report Customer"}
                  </button>
                  {(b.BOOKING_STATUS === "CONFIRMED" || b.BOOKING_STATUS === "PENDING") && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => {
                        setReportBookingId(null);
                        setCancelBookingId(cancelBookingId === b.BOOKING_ID ? null : b.BOOKING_ID);
                        setCancelReason("");
                      }}
                    >
                      {cancelBookingId === b.BOOKING_ID ? "Close" : "Cancel Booking"}
                    </button>
                  )}
                </div>
              </div>

              {reportBookingId === b.BOOKING_ID && (
                <div className="soft-box" style={{ marginTop: 12 }}>
                  <div className="field" style={{ marginBottom: 10 }}>
                    <label className="field-label">
                      Report Customer ({b.USER_EMAIL}) — Visible to Admin
                    </label>
                    <input
                      className="input"
                      placeholder="Describe the issue with this customer (e.g. no-show, misconduct, damage)..."
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                    />
                  </div>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handleReportCustomer(b)}
                    >
                      Submit Report to Admin
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setReportBookingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {cancelBookingId === b.BOOKING_ID && (
                <div className="soft-box" style={{ marginTop: 12 }}>
                  {b.OWNS_GUIDE ? (
                    <p style={{ margin: "0 0 10px 0", fontSize: 14, color: "var(--warning)" }}>
                      Note: Multiple vendor cancellations will reduce guide {b.GUIDE_NAME}&apos;s rating (-0.50 from the 2nd cancellation onward).
                    </p>
                  ) : null}
                  <div className="field" style={{ marginBottom: 10 }}>
                    <label className="field-label">Cancellation Reason (Visible to Admin)</label>
                    <input
                      className="input"
                      placeholder="Explain why you are cancelling this booking..."
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                    />
                  </div>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => handleCancelBooking(b.BOOKING_ID)}
                    >
                      Confirm Cancel &amp; Issue Refund
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setCancelBookingId(null)}
                    >
                      Keep Booking
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </section>

      {/* Vendor's Registered Listings + Cost Editing */}
      {canHotel && (
        <section className="section-block">
          <h2 className="section-label">[+] Your Registered Hotels ({hotels.length})</h2>
          {hotels.length === 0 ? (
            <p style={{ color: "var(--mute)" }}>No hotels registered yet.</p>
          ) : (
            hotels.map((h) => {
              const key = `${h.CITY}|||${h.NAME}`;
              return (
                <div key={key} className="list-row">
                  <div className="list-row-main">
                    <div className="list-row-title icon-inline">
                      <Buildings size={16} />
                      <span>{h.NAME} ({h.CITY})</span>
                      <span className="badge icon-inline">
                        <Star size={14} weight="fill" />
                        <span>{Number(h.RATING).toFixed(2)}</span>
                      </span>
                    </div>
                    <div className="list-row-meta">{h.REVIEW || "No description"}</div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <input
                      type="number"
                      min="1"
                      className="input"
                      style={{ width: 130 }}
                      aria-label={`Price per night for ${h.NAME}`}
                      value={hotelPriceDrafts[key] ?? h.PRICE_PER_NIGHT}
                      onChange={(e) =>
                        setHotelPriceDrafts({ ...hotelPriceDrafts, [key]: e.target.value })
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => handleUpdateHotelCost(h)}
                    >
                      Update Price
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      {canGuide && (
        <section className="section-block">
          <h2 className="section-label">[+] Your Registered Guides ({guides.length})</h2>
          {guides.length === 0 ? (
            <p style={{ color: "var(--mute)" }}>No guides registered yet.</p>
          ) : (
            guides.map((g) => {
              const key = `${g.PH_NO}|||${g.NAME}`;
              const draft = guideCostDrafts[key] || { cost: g.COST, guide_duration: g.GUIDE_DURATION };
              return (
                <div key={key} className="list-row">
                  <div className="list-row-main">
                    <div className="list-row-title icon-inline">
                      <Compass size={16} />
                      <span>{g.NAME} ({g.CITY})</span>
                      <span className="badge icon-inline">
                        <Star size={14} weight="fill" />
                        <span>{Number(g.RATING).toFixed(2)}</span>
                      </span>
                    </div>
                    <div className="list-row-meta">
                      Phone: {g.PH_NO} · Vendor Cancellations: {g.VENDOR_CANCEL_COUNT || 0}
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <input
                      type="number"
                      min="0"
                      className="input"
                      style={{ width: 120 }}
                      aria-label={`Cost for ${g.NAME}`}
                      value={draft.cost}
                      onChange={(e) =>
                        setGuideCostDrafts({
                          ...guideCostDrafts,
                          [key]: { ...draft, cost: e.target.value },
                        })
                      }
                    />
                    <input
                      type="number"
                      min="1"
                      max="30"
                      className="input"
                      style={{ width: 90 }}
                      aria-label={`Duration days for ${g.NAME}`}
                      value={draft.guide_duration}
                      onChange={(e) =>
                        setGuideCostDrafts({
                          ...guideCostDrafts,
                          [key]: { ...draft, guide_duration: e.target.value },
                        })
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => handleUpdateGuideCost(g)}
                    >
                      Update Cost
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      <section className="section-block">
        <h2 className="section-label">[+] Your Customer Reports ({myReports.length})</h2>
        {myReports.length === 0 ? (
          <p style={{ color: "var(--mute)" }}>No customer reports filed yet.</p>
        ) : (
          myReports.map((r) => (
            <div key={r.REPORT_ID} className="list-row">
              <div className="list-row-main">
                <div className="list-row-title" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span>Report #{r.REPORT_ID}</span>
                  <span className="badge">{r.REPORT_CATEGORY}</span>
                  <span className={`badge ${r.STATUS === "RESOLVED" ? "badge-success" : r.STATUS === "DISMISSED" ? "badge-danger" : "badge-warning"}`}>
                    {r.STATUS}
                  </span>
                </div>
                <div className="list-row-meta">
                  Customer: <strong>{r.TARGET_NAME || "N/A"}</strong>
                  {r.BOOKING_ID ? ` · Booking #${r.BOOKING_ID}` : ""}
                  {` · ${r.CREATED_AT}`}
                </div>
                <div className="list-row-meta" style={{ color: "var(--ink)" }}>
                  {r.REASON}
                </div>
                {r.ADMIN_NOTES && (
                  <div className="list-row-meta" style={{ color: "var(--accent)" }}>
                    Admin notes: {r.ADMIN_NOTES}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
