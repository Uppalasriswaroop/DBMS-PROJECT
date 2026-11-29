import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { apiFetch } from "../api";
import { useAuth } from "../AuthContext";
import {
  TransportIcon,
  Buildings,
  Compass,
  MapPin,
  CalendarBlank,
  Star,
} from "../components/TravelIcon";

export default function PackageDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [pkg, setPkg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Booking state
  const [departureId, setDepartureId] = useState("");
  const [numSeats, setNumSeats] = useState(1);
  const [coupon, setCoupon] = useState("");
  const [couponInfo, setCouponInfo] = useState(null);
  const [couponError, setCouponError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CARD");
  const [simulateFail, setSimulateFail] = useState(false);
  const [availPoints, setAvailPoints] = useState(0);
  const [redeemPoints, setRedeemPoints] = useState("");
  const [bookingMsg, setBookingMsg] = useState("");
  const [bookingErr, setBookingErr] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Reviews state
  const [reviewTab, setReviewTab] = useState("guide");
  const [guideReviews, setGuideReviews] = useState([]);
  const [hotelReviews, setHotelReviews] = useState([]);
  const [spotReviews, setSpotReviews] = useState({});
  const [selectedSpot, setSelectedSpot] = useState("");
  const [reviewText, setReviewText] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewMsg, setReviewMsg] = useState("");
  const [reviewErr, setReviewErr] = useState("");

  const loadPackage = async (resetSelection = false) => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch(`/api/packages/${id}`);
      setPkg(data);
      const openDep = (data.departures || []).find((d) => d.STATUS === "OPEN");
      if (resetSelection || !departureId) {
        setDepartureId(openDep ? String(openDep.DEPARTURE_ID) : "");
      }
      if (resetSelection || !selectedSpot) {
        setSelectedSpot(data.spots?.length ? data.spots[0].SPOT_NAME : "");
      }

      const [gRev, hRev] = await Promise.all([
        apiFetch(`/api/reviews/guide?ph_no=${encodeURIComponent(data.GUIDE_PHONE)}&name=${encodeURIComponent(data.GUIDE_NAME)}`),
        apiFetch(`/api/reviews/hotel?city=${encodeURIComponent(data.HOTEL_CITY)}&name=${encodeURIComponent(data.HOTEL_NAME)}`),
      ]);
      setGuideReviews(gRev);
      setHotelReviews(hRev);

      const spotEntries = await Promise.all(
        (data.spots || []).map(async (s) => {
          const revs = await apiFetch(
            `/api/reviews/spot?to_city=${encodeURIComponent(s.TO_CITY)}&spot_name=${encodeURIComponent(s.SPOT_NAME)}`
          );
          return [s.SPOT_NAME, revs];
        })
      );
      setSpotReviews(Object.fromEntries(spotEntries));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setDepartureId("");
    setSelectedSpot("");
    setBookingMsg("");
    setBookingErr("");
    setCoupon("");
    setCouponInfo(null);
    setCouponError("");
    loadPackage(true);
    if (user && (user.user_type === "STUDENT" || user.user_type === "GENERAL")) {
      apiFetch("/api/loyalty/balance")
        .then((b) => setAvailPoints(b.CURRENT_POINTS || 0))
        .catch(() => {});
    }
  }, [id, user]);

  const handleValidateCoupon = async () => {
    setCouponError("");
    setCouponInfo(null);
    if (!coupon.trim()) return;
    try {
      const res = await apiFetch("/api/coupons/validate", {
        method: "POST",
        body: JSON.stringify({ discount_coupon: coupon.trim() }),
      });
      setCouponInfo(res.coupon);
    } catch (err) {
      setCouponError(err.message);
    }
  };

  const handleBook = async (e) => {
    e.preventDefault();
    setBookingMsg("");
    setBookingErr("");
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          departure_id: Number(departureId),
          num_seats: Number(numSeats),
          discount_coupon: coupon.trim() || null,
          redeem_points: Number(redeemPoints || 0),
          payment_method: paymentMethod,
          simulate_payment_fail: simulateFail,
        }),
      });
      setBookingMsg(`[x] Booking #${res.booking_id} confirmed! Final cost: ₹${res.final_cost}. ${res.message}`);
      setRedeemPoints("");
      if (user && (user.user_type === "STUDENT" || user.user_type === "GENERAL")) {
        apiFetch("/api/loyalty/balance").then((b) => setAvailPoints(b.CURRENT_POINTS || 0)).catch(() => {});
      }
      await loadPackage();
    } catch (err) {
      setBookingErr(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setReviewMsg("");
    setReviewErr("");
    try {
      if (reviewTab === "guide") {
        await apiFetch("/api/reviews/guide", {
          method: "POST",
          body: JSON.stringify({
            ph_no: pkg.GUIDE_PHONE,
            guide_name: pkg.GUIDE_NAME,
            review: reviewText,
            rating: Number(reviewRating),
          }),
        });
      } else if (reviewTab === "hotel") {
        await apiFetch("/api/reviews/hotel", {
          method: "POST",
          body: JSON.stringify({
            city: pkg.HOTEL_CITY,
            name: pkg.HOTEL_NAME,
            review: reviewText,
            rating: Number(reviewRating),
          }),
        });
      } else {
        await apiFetch("/api/reviews/spot", {
          method: "POST",
          body: JSON.stringify({
            to_city: pkg.TO_CITY,
            spot_name: selectedSpot,
            review: reviewText,
            rating: Number(reviewRating),
          }),
        });
      }
      setReviewMsg("[x] Review submitted and exact average updated.");
      setReviewText("");
      await loadPackage();
    } catch (err) {
      setReviewErr(err.message);
    }
  };

  if (loading) return <div className="container" style={{ paddingTop: 32 }}>Loading package...</div>;
  if (error) return <div className="container" style={{ paddingTop: 32 }}><div className="alert alert-error">{error}</div></div>;
  if (!pkg) return null;

  const baseTotal = pkg.PACKAGE_COST * Number(numSeats || 1);
  const discountPct = couponInfo ? couponInfo.DISCOUNT_PERCENTAGE : 0;
  const afterCoupon = Math.round((baseTotal * (100 - discountPct)) / 100);
  const pointsDiscount = Math.min(Number(redeemPoints || 0), availPoints) * 10;
  const estTotal = Math.max(afterCoupon - pointsDiscount, 0);

  return (
    <div className="container" style={{ paddingTop: 28 }}>
      <p style={{ margin: "0 0 12px 0", fontSize: 14, color: "var(--mute)" }}>
        <Link to="/">&lt;- Back to Catalog</Link>
      </p>

      <h1 className="display-xl">
        PKG #{pkg.PACKAGE_ID}: {pkg.FROM_CITY} -&gt; {pkg.TO_CITY}
      </h1>
      <p style={{ color: "var(--body)", marginTop: 0, display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
        <span className="badge icon-inline">
          <TransportIcon method={pkg.TRANSPORT_METHOD} size={15} />
          <span>{pkg.TRANSPORT_METHOD}</span>
        </span>
        <span>Base Cost: <strong>₹{pkg.PACKAGE_COST}/seat</strong></span>
      </p>

      {/* Guide & Hotel + Spots */}
      <div className="split-grid" style={{ marginTop: 24 }}>
        <div className="soft-box">
          <div className="section-label icon-inline" style={{ marginBottom: 8 }}>
            <Compass size={16} />
            <span>[+] Guide &amp; Hotel</span>
          </div>
          <p style={{ margin: "4px 0" }}>
            <strong>Guide:</strong> {pkg.GUIDE_NAME} ({pkg.GUIDE_PHONE})
          </p>
          <p style={{ margin: "4px 0", fontSize: 14, color: "var(--body)" }}>
            Duration: {pkg.GUIDE_DURATION} days · Cost: ₹{pkg.GUIDE_COST} · Rating:{" "}
            <strong className="icon-inline">
              <Star size={14} weight="fill" />
              <span>{Number(pkg.GUIDE_RATING).toFixed(2)} / 5.00</span>
            </strong>
          </p>
          <hr style={{ border: 0, borderTop: "1px solid var(--hairline)", margin: "12px 0" }} />
          <p style={{ margin: "4px 0" }} className="icon-inline">
            <Buildings size={16} />
            <span><strong>Hotel:</strong> {pkg.HOTEL_NAME} ({pkg.HOTEL_CITY})</span>
          </p>
          <p style={{ margin: "4px 0", fontSize: 14, color: "var(--body)" }}>
            Rating:{" "}
            <strong className="icon-inline">
              <Star size={14} weight="fill" />
              <span>{Number(pkg.HOTEL_RATING).toFixed(2)} / 5.00</span>
            </strong>{" "}
            · Loyalty Bonus: {pkg.HOTEL_LOYAL_POINTS} pts
          </p>
        </div>

        <div className="soft-box">
          <div className="section-label icon-inline" style={{ marginBottom: 8 }}>
            <MapPin size={16} />
            <span>[+] Destination Spots ({pkg.spots?.length || 0})</span>
          </div>
          {(pkg.spots || []).length === 0 ? (
            <p style={{ color: "var(--mute)", margin: 0 }}>No spots listed for {pkg.TO_CITY}.</p>
          ) : (
            pkg.spots.map((s) => (
              <div key={s.SPOT_NAME} style={{ padding: "6px 0", borderBottom: "1px solid var(--hairline)" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <strong>{s.SPOT_NAME}</strong>
                  <span>₹{s.SPOT_COST} · {Number(s.RATING).toFixed(2)}/5</span>
                </div>
                {s.REVIEW && <div style={{ fontSize: 13, color: "var(--mute)" }}>{s.REVIEW}</div>}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Departures & Booking */}
      <section className="section-block">
        <h2 className="section-label icon-inline">
          <CalendarBlank size={18} />
          <span>{user?.user_type === "ADMIN" ? "[+] Scheduled Departures" : "[+] Departures & Atomic Booking"}</span>
        </h2>
        <div className={user?.user_type === "ADMIN" ? "" : "split-grid"}>
          <div>
            <div className="table-wrap">
              <table className="mono-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Date</th>
                    <th>Seats</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(pkg.departures || []).length === 0 ? (
                    <tr><td colSpan="4">No upcoming departures scheduled.</td></tr>
                  ) : (
                    pkg.departures.map((d) => (
                      <tr key={d.DEPARTURE_ID}>
                        <td>#{d.DEPARTURE_ID}</td>
                        <td>{d.DEPARTURE_DATE}</td>
                        <td>{d.AVAILABLE_SEATS} / {d.TOTAL_SEATS}</td>
                        <td>
                          <span className={`badge ${d.STATUS === "OPEN" ? "badge-success" : "badge-warning"}`}>
                            {d.STATUS}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {user?.user_type !== "ADMIN" && (
          <div className="soft-box">
            {!user ? (
              <p style={{ margin: 0, color: "var(--body)" }}>
                Please <Link to="/auth">login as a Student or General traveler</Link> to book.
              </p>
            ) : (
              <form onSubmit={handleBook}>
                <div className="field" style={{ marginBottom: 10 }}>
                  <label className="field-label" htmlFor="departure">Select Departure</label>
                  <select
                    id="departure"
                    className="select"
                    value={departureId}
                    onChange={(e) => setDepartureId(e.target.value)}
                    required
                  >
                    <option value="">-- Choose departure --</option>
                    {(pkg.departures || [])
                      .filter((d) => d.STATUS === "OPEN")
                      .map((d) => (
                        <option key={d.DEPARTURE_ID} value={d.DEPARTURE_ID}>
                          #{d.DEPARTURE_ID} · {d.DEPARTURE_DATE} ({d.AVAILABLE_SEATS} seats left)
                        </option>
                      ))}
                  </select>
                </div>

                <div className="form-grid" style={{ marginBottom: 10 }}>
                  <div className="field">
                    <label className="field-label" htmlFor="seats">Seats (1–10)</label>
                    <input
                      id="seats"
                      type="number"
                      min="1"
                      max="10"
                      className="input"
                      value={numSeats}
                      onChange={(e) => setNumSeats(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="pay_method">Payment Method</label>
                    <select
                      id="pay_method"
                      className="select"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    >
                      <option value="CARD">CARD</option>
                      <option value="UPI">UPI</option>
                      <option value="NETBANKING">NETBANKING</option>
                      <option value="WALLET">WALLET</option>
                    </select>
                  </div>
                </div>

                <div className="field" style={{ marginBottom: 10 }}>
                  <label className="field-label" htmlFor="coupon">Discount Coupon (Optional)</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input
                      id="coupon"
                      className="input"
                      placeholder="e.g. STUDENT10 or SUMMER20"
                      value={coupon}
                      onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                    />
                    <button type="button" className="btn btn-secondary" onClick={handleValidateCoupon}>
                      Validate
                    </button>
                  </div>
                  {couponInfo && (
                    <span style={{ fontSize: 13, color: "#166534" }}>
                      [x] {couponInfo.DISCOUNT_COUPON}: {couponInfo.DISCOUNT_PERCENTAGE}% off
                    </span>
                  )}
                  {couponError && (
                    <span style={{ fontSize: 13, color: "var(--danger)" }}>
                      [-] {couponError}
                    </span>
                  )}
                </div>

                <div className="field" style={{ marginBottom: 12 }}>
                  <label className="field-label" htmlFor="redeem_pts">
                    Redeem Loyalty Points (Available: {availPoints} pts · 1 pt = ₹10)
                  </label>
                  <input
                    id="redeem_pts"
                    type="number"
                    min="0"
                    max={availPoints}
                    className="input"
                    placeholder="0"
                    value={redeemPoints}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "") {
                        setRedeemPoints("");
                      } else {
                        setRedeemPoints(String(Math.max(0, Math.min(availPoints, Number(val)))));
                      }
                    }}
                  />
                </div>

                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, marginBottom: 12, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={simulateFail}
                    onChange={(e) => setSimulateFail(e.target.checked)}
                  />
                  Simulate gateway failure (tests SQL ROLLBACK)
                </label>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 13, color: "var(--mute)" }}>Estimated Total</div>
                    <strong>₹{estTotal}</strong>
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={submitting || !departureId}>
                    {submitting ? "Processing..." : "Confirm & Pay"}
                  </button>
                </div>

                {bookingMsg && <div className="alert alert-success">{bookingMsg}</div>}
                {bookingErr && <div className="alert alert-error">{bookingErr}</div>}
              </form>
            )}
          </div>
          )}
        </div>
      </section>

      {/* Reviews Section */}
      <section className="section-block">
        <h2 className="section-label">[+] Reviews (Gated by Completed Trips)</h2>
        <div className="tab-strip">
          <button type="button" className={`btn-tab ${reviewTab === "guide" ? "active" : ""}`} onClick={() => setReviewTab("guide")}>
            Guide ({guideReviews.length})
          </button>
          <button type="button" className={`btn-tab ${reviewTab === "hotel" ? "active" : ""}`} onClick={() => setReviewTab("hotel")}>
            Hotel ({hotelReviews.length})
          </button>
          <button type="button" className={`btn-tab ${reviewTab === "spot" ? "active" : ""}`} onClick={() => setReviewTab("spot")}>
            Spots
          </button>
        </div>

        {reviewTab === "spot" && pkg.spots?.length > 0 && (
          <div className="field" style={{ maxWidth: 320, marginBottom: 16 }}>
            <label className="field-label" htmlFor="spot_select">Select Spot</label>
            <select
              id="spot_select"
              className="select"
              value={selectedSpot}
              onChange={(e) => setSelectedSpot(e.target.value)}
            >
              {pkg.spots.map((s) => (
                <option key={s.SPOT_NAME} value={s.SPOT_NAME}>{s.SPOT_NAME}</option>
              ))}
            </select>
          </div>
        )}

        <div className={user?.user_type === "ADMIN" ? "" : "split-grid"}>
          <div>
            {(reviewTab === "guide"
              ? guideReviews
              : reviewTab === "hotel"
              ? hotelReviews
              : (spotReviews[selectedSpot] || []).filter((r) =>
                  user?.user_type === "GENERAL" ? !r.IS_SENIOR_REVIEW : true
                )
            ).map((r) => (
              <div key={r.EMAIL_ID} className="list-row">
                <div className="list-row-main">
                  <div className="list-row-title">{r.EMAIL_ID} · {r.RATING}/5</div>
                  <div className="list-row-meta">{r.REVIEW}</div>
                </div>
              </div>
            ))}
          </div>

          {user?.user_type !== "ADMIN" && (
          <div className="soft-box">
            <div className="section-label" style={{ marginBottom: 8 }}>Leave a Review</div>
            {!user ? (
              <p style={{ margin: 0, fontSize: 14, color: "var(--mute)" }}>
                Login as a traveler who has a COMPLETED booking for this trip to submit a review.
              </p>
            ) : (
              <form onSubmit={handleSubmitReview}>
                <div className="field" style={{ marginBottom: 10 }}>
                  <label className="field-label" htmlFor="rating">Rating (1–5)</label>
                  <select
                    id="rating"
                    className="select"
                    value={reviewRating}
                    onChange={(e) => setReviewRating(e.target.value)}
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>{n} / 5</option>
                    ))}
                  </select>
                </div>
                <div className="field" style={{ marginBottom: 10 }}>
                  <label className="field-label" htmlFor="review_text">Review</label>
                  <textarea
                    id="review_text"
                    rows="3"
                    className="textarea"
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder="Share your experience..."
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary">Submit Review</button>
                {reviewMsg && <div className="alert alert-success">{reviewMsg}</div>}
                {reviewErr && <div className="alert alert-error">{reviewErr}</div>}
              </form>
            )}
          </div>
          )}
        </div>
      </section>
    </div>
  );
}
