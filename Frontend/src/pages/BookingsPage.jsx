import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api";
import { TransportIcon, CalendarBlank, Ticket } from "../components/TravelIcon";

export default function BookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadBookings = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch("/api/bookings/my");
      setBookings(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, []);

  const handleCancel = async (bookingId) => {
    setMessage("");
    setError("");
    try {
      const res = await apiFetch(`/api/bookings/${bookingId}/cancel`, { method: "POST" });
      setMessage(`[x] Booking #${bookingId}: ${res.message} Refund: ₹${res.refund_amount}.`);
      await loadBookings();
    } catch (err) {
      setError(err.message);
    }
  };

  const badgeClass = (status) => {
    if (status === "CONFIRMED" || status === "COMPLETED") return "badge-success";
    if (status === "CANCELLED") return "badge-danger";
    return "badge-warning";
  };

  return (
    <div className="container" style={{ paddingTop: 28 }}>
      <h1 className="display-xl">My Bookings</h1>
      <p style={{ color: "var(--body)", marginTop: 0 }}>
        Tiered cancellation refund: 100% (&gt;=14d), 50% (7–13d), 25% (1–6d), 0% (&lt;1d).
      </p>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}
      {loading && <p>Loading bookings...</p>}

      {!loading && bookings.length === 0 && (
        <p style={{ color: "var(--mute)" }}>
          [-] No bookings yet. <Link to="/">Browse packages</Link>.
        </p>
      )}

      {bookings.map((b) => (
        <div key={b.BOOKING_ID} className="list-row">
          <div className="list-row-main">
            <div className="list-row-title" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span className="icon-inline">
                <Ticket size={16} />
                <span>
                  Booking #{b.BOOKING_ID}: {b.FROM_CITY ? `${b.FROM_CITY} -> ` : "Custom -> "}
                  {b.TO_CITY}
                </span>
              </span>
              {b.TRANSPORT_METHOD && (
                <span className="badge icon-inline">
                  <TransportIcon method={b.TRANSPORT_METHOD} size={14} />
                  <span>{b.TRANSPORT_METHOD}</span>
                </span>
              )}
              {b.IS_CUSTOM ? <span className="badge">CUSTOM</span> : null}
              <span className={`badge ${badgeClass(b.BOOKING_STATUS)}`}>{b.BOOKING_STATUS}</span>
            </div>
            <div className="list-row-meta" style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 6 }}>
              <span className="icon-inline">
                <CalendarBlank size={14} />
                <span>{b.TRAVEL_DATE}</span>
              </span>
              <span>Seats: {b.NUM_SEATS}</span>
              {b.GUIDE_NAME && (
                <span>
                  Guide: {b.GUIDE_NAME}
                  {b.GUIDE_FROM_DATE ? ` (${b.GUIDE_FROM_DATE} to ${b.GUIDE_TO_DATE || b.GUIDE_FROM_DATE})` : ""}
                </span>
              )}
              {b.HOTEL_NAME && (
                <span>
                  Hotel: {b.HOTEL_NAME}
                  {b.HOTEL_CHECKIN ? ` (${b.HOTEL_CHECKIN} to ${b.HOTEL_CHECKOUT})` : ""}
                </span>
              )}
            </div>
            <div className="list-row-meta">
              Final Cost: <strong>₹{b.FINAL_COST}</strong>
              {b.DISCOUNT_COUPON ? ` (Coupon: ${b.DISCOUNT_COUPON})` : ""}
              {b.POINTS_REDEEMED > 0 ? ` · Points Used: ${b.POINTS_REDEEMED} (-₹${b.POINTS_REDEEMED * 10})` : ""}
              {b.BOOKING_STATUS === "CANCELLED" ? ` · Refunded: ₹${b.REFUND_AMOUNT}` : ""}
              {b.TRANSACTION_REF ? ` · Txn: ${b.TRANSACTION_REF}` : ""}
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {!b.IS_CUSTOM && (
              <Link to={`/packages/${b.PACKAGE_ID}`} className="btn btn-secondary">
                Package
              </Link>
            )}
            <Link to={`/report?bookingId=${b.BOOKING_ID}`} className="btn btn-secondary">
              Report
            </Link>
            {(b.BOOKING_STATUS === "CONFIRMED" || b.BOOKING_STATUS === "PENDING") && (
              <button type="button" className="btn btn-danger" onClick={() => handleCancel(b.BOOKING_ID)}>
                Cancel
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
