import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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

function daysBetween(startStr, endStr) {
  if (!startStr || !endStr) return 0;
  const s = new Date(startStr);
  const e = new Date(endStr);
  const diff = Math.round((e - s) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
}

export default function CustomPackagePage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [cities, setCities] = useState([]);
  const [transports, setTransports] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [guides, setGuides] = useState([]);

  const [toCity, setToCity] = useState("");
  const [fromCity, setFromCity] = useState("");

  // Optional toggles
  const [includeTransport, setIncludeTransport] = useState(true);
  const [includeHotel, setIncludeHotel] = useState(true);
  const [includeGuide, setIncludeGuide] = useState(true);

  const [transportId, setTransportId] = useState("");
  const [travelDate, setTravelDate] = useState("");

  const [hotelName, setHotelName] = useState("");
  const [hotelCheckin, setHotelCheckin] = useState("");
  const [hotelCheckout, setHotelCheckout] = useState("");

  const [guideKey, setGuideKey] = useState("");
  const [guideFromDate, setGuideFromDate] = useState("");
  const [guideToDate, setGuideToDate] = useState("");

  const [numSeats, setNumSeats] = useState(1);
  const [coupon, setCoupon] = useState("");
  const [couponInfo, setCouponInfo] = useState(null);
  const [couponError, setCouponError] = useState("");
  const [availPoints, setAvailPoints] = useState(0);
  const [redeemPoints, setRedeemPoints] = useState("");
  const todayStr = new Date().toISOString().slice(0, 10);
  const [paymentMethod, setPaymentMethod] = useState("CARD");
  const [simulateFail, setSimulateFail] = useState(false);

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([apiFetch("/api/cities"), apiFetch("/api/transports")])
      .then(([c, t]) => {
        setCities(c);
        setTransports(t);
        if (c.length) {
          setToCity(c[0].TO_CITY);
          setFromCity(c[0].FROM_CITY);
        }
        if (t.length) setTransportId(String(t[0].ID));
      })
      .catch((e) => setErr(e.message));

    if (user && (user.user_type === "STUDENT" || user.user_type === "GENERAL")) {
      apiFetch("/api/loyalty/balance")
        .then((b) => setAvailPoints(b.CURRENT_POINTS || 0))
        .catch(() => {});
    }
  }, [user]);

  const uniqueDestCities = [...new Set(cities.map((c) => c.TO_CITY))];
  const matchingOrigins = cities.filter((c) => c.TO_CITY === toCity).map((c) => c.FROM_CITY);

  useEffect(() => {
    if (!toCity) return;
    const nextFrom = matchingOrigins.length && !matchingOrigins.includes(fromCity) ? matchingOrigins[0] : fromCity;
    if (nextFrom !== fromCity) {
      setFromCity(nextFrom);
    }
    setHotelName("");
    setGuideKey("");
    Promise.all([
      apiFetch(`/api/hotels?city=${encodeURIComponent(toCity)}`),
      apiFetch(`/api/guides?city=${encodeURIComponent(toCity)}`),
      apiFetch(`/api/transports?from_city=${encodeURIComponent(nextFrom || "")}&to_city=${encodeURIComponent(toCity)}`),
    ])
      .then(([h, g, t]) => {
        setHotels(h);
        setGuides(g);
        setTransports(t);
        if (h.length) setHotelName(h[0].NAME);
        if (g.length) setGuideKey(`${g[0].PH_NO}|||${g[0].NAME}`);
        if (t.length && !t.some((item) => String(item.ID) === transportId)) {
          setTransportId(String(t[0].ID));
        }
      })
      .catch((e) => setErr(e.message));
  }, [toCity, fromCity]);

  const selectedTransport = includeTransport ? transports.find((t) => String(t.ID) === transportId) : null;
  const selectedHotel = includeHotel ? hotels.find((h) => h.NAME === hotelName) : null;
  const [guidePh, guideName] = includeGuide && guideKey ? guideKey.split("|||") : [null, null];
  const selectedGuide = includeGuide ? guides.find((g) => g.PH_NO === guidePh && g.NAME === guideName) : null;

  const hotelNights = includeHotel ? Math.max(daysBetween(hotelCheckin, hotelCheckout), 1) : 0;
  const transportUnit = selectedTransport?.BASE_COST || 0;
  const hotelTotalPerSeat = selectedHotel ? selectedHotel.PRICE_PER_NIGHT * hotelNights : 0;
  const guideFlat = selectedGuide?.COST || 0;

  const baseTotal = ((transportUnit + hotelTotalPerSeat) * Number(numSeats || 1)) + guideFlat;
  const discountPct = couponInfo ? couponInfo.DISCOUNT_PERCENTAGE : 0;
  const afterCoupon = Math.round((baseTotal * (100 - discountPct)) / 100);
  const pointsDiscount = Math.min(Number(redeemPoints || 0), availPoints) * 10;
  const estTotal = Math.max(afterCoupon - pointsDiscount, 0);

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
    } catch (e) {
      setCouponError(e.message);
    }
  };

  const handleBook = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    if (!includeTransport && !includeHotel && !includeGuide) {
      setErr("Please enable at least one option: Transport, Hotel, or Guide.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/bookings/custom", {
        method: "POST",
        body: JSON.stringify({
          to_city: toCity,
          from_city: includeTransport ? fromCity : null,
          transport_type_id: includeTransport ? Number(transportId) : null,
          travel_date: includeTransport ? travelDate : null,
          hotel_name: includeHotel ? hotelName : null,
          hotel_checkin: includeHotel ? hotelCheckin : null,
          hotel_checkout: includeHotel ? hotelCheckout : null,
          guide_ph_no: includeGuide ? guidePh : null,
          guide_name: includeGuide ? guideName : null,
          guide_from_date: includeGuide ? guideFromDate || null : null,
          guide_to_date: includeGuide ? guideToDate || null : null,
          num_seats: Number(numSeats),
          discount_coupon: coupon.trim() || null,
          redeem_points: Number(redeemPoints || 0),
          payment_method: paymentMethod,
          simulate_payment_fail: simulateFail,
        }),
      });
      setMsg(`[x] Custom Package #${res.package_id} & Booking #${res.booking_id} confirmed! Final cost: ₹${res.final_cost}.`);
      setTimeout(() => navigate("/bookings"), 1500);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ paddingTop: 28 }}>
      <p style={{ margin: "0 0 12px 0", fontSize: 15, color: "var(--mute)" }}>
        <Link to="/">&lt;- Back to Pre-built Packages</Link>
      </p>

      <h1 className="display-xl">Make Your Own Package</h1>
      <p style={{ color: "var(--body)", marginTop: 0 }}>
        Everything is optional — pick only what you need (Transport, Hotel with check-in/out dates, and/or Guide with dates) and redeem your loyalty points.
      </p>

      {!user || !["STUDENT", "GENERAL"].includes(user.user_type) ? (
        <div className="soft-box">
          <p style={{ margin: 0 }}>
            Please <Link to="/auth">login as a Student or General traveler</Link> to build and book a custom package.
          </p>
        </div>
      ) : (
        <form onSubmit={handleBook} className="split-grid" style={{ marginTop: 24 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {/* Destination */}
            <div className="soft-box">
              <div className="section-label icon-inline">
                <MapPin size={18} />
                <span>1. Destination City</span>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="cust_to">Where are you going?</label>
                <select
                  id="cust_to"
                  className="select"
                  value={toCity}
                  onChange={(e) => setToCity(e.target.value)}
                  required
                >
                  {uniqueDestCities.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Optional Transport */}
            <div className="soft-box">
              <label style={{ display: "flex", alignItems: "flex-start", gap: 12, cursor: "pointer", marginBottom: includeTransport ? 14 : 0 }}>
                <input
                  type="checkbox"
                  checked={includeTransport}
                  onChange={(e) => setIncludeTransport(e.target.checked)}
                  style={{ marginTop: 5 }}
                />
                <span className="section-label" style={{ margin: 0, display: "flex", alignItems: "flex-start", gap: 8 }}>
                  <TransportIcon method={selectedTransport?.NAME} size={20} style={{ flexShrink: 0, marginTop: 5 }} />
                  <span>
                    2. Include Transport <span className="optional-tag">(Optional)</span>
                  </span>
                </span>
              </label>

              {includeTransport && (
                <div className="form-grid">
                  <div className="field">
                    <label className="field-label">From City</label>
                    <select className="select" value={fromCity} onChange={(e) => setFromCity(e.target.value)} required>
                      {matchingOrigins.map((orig) => (
                        <option key={orig} value={orig}>{orig}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label className="field-label">Mode</label>
                    <select className="select" value={transportId} onChange={(e) => setTransportId(e.target.value)} required>
                      {transports.map((t) => (
                        <option key={t.ID} value={t.ID}>
                          {t.NAME} (₹{t.BASE_COST}/seat)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label className="field-label">Travel Date</label>
                    <input
                      type="date"
                      className="input"
                      min={todayStr}
                      value={travelDate}
                      onChange={(e) => setTravelDate(e.target.value)}
                      required
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Optional Hotel */}
            <div className="soft-box">
              <label style={{ display: "flex", alignItems: "flex-start", gap: 12, cursor: "pointer", marginBottom: includeHotel ? 14 : 0 }}>
                <input
                  type="checkbox"
                  checked={includeHotel}
                  onChange={(e) => setIncludeHotel(e.target.checked)}
                  style={{ marginTop: 5 }}
                />
                <span className="section-label" style={{ margin: 0, display: "flex", alignItems: "flex-start", gap: 8 }}>
                  <Buildings size={20} style={{ flexShrink: 0, marginTop: 5 }} />
                  <span>
                    3. Include Hotel in {toCity} <span className="optional-tag">(Optional)</span>
                  </span>
                </span>
              </label>

              {includeHotel && (
                <>
                  <div className="field" style={{ marginBottom: 12 }}>
                    <label className="field-label">Select Hotel</label>
                    <select className="select" value={hotelName} onChange={(e) => setHotelName(e.target.value)} required>
                      {hotels.length === 0 && <option value="">No hotels in {toCity}</option>}
                      {hotels.map((h) => (
                        <option key={h.NAME} value={h.NAME}>
                          {h.NAME} · ₹{h.PRICE_PER_NIGHT}/night · Rating {Number(h.RATING).toFixed(2)}/5
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-grid">
                    <div className="field">
                      <label className="field-label">Check-in Date</label>
                      <input
                        type="date"
                        className="input"
                        min={todayStr}
                        value={hotelCheckin}
                        onChange={(e) => setHotelCheckin(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label className="field-label">Check-out Date</label>
                      <input
                        type="date"
                        className="input"
                        min={hotelCheckin || todayStr}
                        value={hotelCheckout}
                        onChange={(e) => setHotelCheckout(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Optional Guide */}
            <div className="soft-box">
              <label style={{ display: "flex", alignItems: "flex-start", gap: 12, cursor: "pointer", marginBottom: includeGuide ? 14 : 0 }}>
                <input
                  type="checkbox"
                  checked={includeGuide}
                  onChange={(e) => setIncludeGuide(e.target.checked)}
                  style={{ marginTop: 5 }}
                />
                <span className="section-label" style={{ margin: 0, display: "flex", alignItems: "flex-start", gap: 8 }}>
                  <Compass size={20} style={{ flexShrink: 0, marginTop: 5 }} />
                  <span>
                    4. Include Local Guide in {toCity} <span className="optional-tag">(Optional)</span>
                  </span>
                </span>
              </label>

              {includeGuide && (
                <>
                  <div className="field" style={{ marginBottom: 12 }}>
                    <label className="field-label">Select Guide</label>
                    <select className="select" value={guideKey} onChange={(e) => setGuideKey(e.target.value)} required>
                      {guides.length === 0 && <option value="">No guides in {toCity}</option>}
                      {guides.map((g) => (
                        <option key={`${g.PH_NO}-${g.NAME}`} value={`${g.PH_NO}|||${g.NAME}`}>
                          {g.NAME} ({g.GUIDE_DURATION}d) · ₹{g.COST} · Rating {Number(g.RATING).toFixed(2)}/5
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-grid">
                    <div className="field">
                      <label className="field-label">Guide From Date</label>
                      <input
                        type="date"
                        className="input"
                        min={todayStr}
                        value={guideFromDate}
                        onChange={(e) => setGuideFromDate(e.target.value)}
                        required={!includeTransport && !includeHotel}
                      />
                    </div>
                    <div className="field">
                      <label className="field-label">Guide To Date</label>
                      <input
                        type="date"
                        className="input"
                        min={guideFromDate || todayStr}
                        value={guideToDate}
                        onChange={(e) => setGuideToDate(e.target.value)}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Checkout & Loyalty Redemption */}
          <div className="soft-box">
            <div className="section-label icon-inline">
              <CalendarBlank size={18} />
              <span>5. Travelers, Coupons &amp; Payment</span>
            </div>

            <div className="form-grid" style={{ marginBottom: 14 }}>
              <div className="field">
                <label className="field-label" htmlFor="cust_seats">Travelers / Seats (1–10)</label>
                <input
                  id="cust_seats"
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
                <label className="field-label" htmlFor="cust_pay">Payment Method</label>
                <select
                  id="cust_pay"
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

            <div className="field" style={{ marginBottom: 14 }}>
              <label className="field-label" htmlFor="cust_coupon">Discount Coupon (Optional)</label>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  id="cust_coupon"
                  className="input"
                  placeholder="STUDENT10 or SUMMER20"
                  value={coupon}
                  onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                />
                <button type="button" className="btn btn-secondary" onClick={handleValidateCoupon}>
                  Validate
                </button>
              </div>
              {couponInfo && (
                <span style={{ fontSize: 14, color: "var(--success)" }}>
                  [x] {couponInfo.DISCOUNT_COUPON}: {couponInfo.DISCOUNT_PERCENTAGE}% off
                </span>
              )}
              {couponError && (
                <span style={{ fontSize: 14, color: "var(--danger)" }}>
                  [-] {couponError}
                </span>
              )}
            </div>

            <div className="field" style={{ marginBottom: 14 }}>
              <label className="field-label" htmlFor="cust_pts">
                Redeem Loyalty Points (Available: {availPoints} pts · 1 pt = ₹10)
              </label>
              <input
                id="cust_pts"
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

            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 15, marginBottom: 16 }}>
              <input
                type="checkbox"
                checked={simulateFail}
                onChange={(e) => setSimulateFail(e.target.checked)}
              />
              Simulate gateway failure (tests SQL ROLLBACK)
            </label>

            <div style={{ borderTop: "1px solid var(--hairline)", paddingTop: 14, marginBottom: 16, fontSize: 15, display: "flex", flexDirection: "column", gap: 8 }}>
              {includeTransport && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <span className="icon-inline">
                    <TransportIcon method={selectedTransport?.NAME} size={15} />
                    <span>{selectedTransport?.NAME || "Transport"} x {numSeats}</span>
                  </span>
                  <span style={{ flexShrink: 0 }}>₹{transportUnit * Number(numSeats || 1)}</span>
                </div>
              )}
              {includeHotel && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <span className="icon-inline">
                    <Buildings size={15} />
                    <span>{selectedHotel?.NAME || "Hotel"} ({hotelNights}n x {numSeats})</span>
                  </span>
                  <span style={{ flexShrink: 0 }}>₹{hotelTotalPerSeat * Number(numSeats || 1)}</span>
                </div>
              )}
              {includeGuide && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <span className="icon-inline">
                    <Star size={15} />
                    <span>{selectedGuide?.NAME || "Guide"}</span>
                  </span>
                  <span style={{ flexShrink: 0 }}>₹{guideFlat}</span>
                </div>
              )}
              {pointsDiscount > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", color: "var(--success)" }}>
                  <span>Loyalty Points ({redeemPoints || 0} pts)</span>
                  <span>-₹{pointsDiscount}</span>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, fontSize: 18 }}>
                <strong>Estimated Total</strong>
                <strong>₹{estTotal}</strong>
              </div>
            </div>

            {msg && <div className="alert alert-success">{msg}</div>}
            {err && <div className="alert alert-error">{err}</div>}

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Booking..." : "Create & Pay"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
