import { useEffect, useState } from "react";
import { apiFetch } from "../api";

export default function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [collegeCity, setCollegeCity] = useState("");

  // Vendor fields
  const [businessName, setBusinessName] = useState("");
  const [vendorType, setVendorType] = useState("BOTH");
  const [vendorCity, setVendorCity] = useState("");
  const [vendorPhone, setVendorPhone] = useState("");

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    apiFetch("/api/profile")
      .then((p) => {
        setProfile(p);
        setName(p.NAME || "");
        setAge(p.AGE || "");
        setCollegeName(p.COLLEGE_NAME || "");
        setCollegeCity(p.COLLEGE_CITY || "");
        setBusinessName(p.BUSINESS_NAME || "");
        setVendorType(p.VENDOR_TYPE || "BOTH");
        setVendorCity(p.CITY || "");
        setVendorPhone(p.PHONE || "");
      })
      .catch((e) => setErr(e.message));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      const payload =
        profile.USER_TYPE === "VENDOR"
          ? {
              business_name: businessName,
              vendor_type: vendorType,
              city: vendorCity,
              phone: vendorPhone,
            }
          : {
              name,
              age: Number(age),
              college_name: profile.USER_TYPE === "STUDENT" ? collegeName : undefined,
              college_city: profile.USER_TYPE === "STUDENT" ? collegeCity : undefined,
            };

      await apiFetch("/api/profile", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setMsg("[x] Profile updated.");
    } catch (e2) {
      setErr(e2.message);
    }
  };

  if (!profile) {
    return (
      <div className="container" style={{ paddingTop: 28 }}>
        {err ? <div className="alert alert-error">{err}</div> : "Loading profile..."}
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingTop: 28, maxWidth: 620 }}>
      <h1 className="display-xl">Profile</h1>
      <div className="soft-box">
        <p style={{ marginTop: 0 }}>
          <strong>Email:</strong> {profile.EMAIL_ID} ·{" "}
          <span className="badge badge-dark">{profile.USER_TYPE}</span>
        </p>

        {profile.USER_TYPE === "ADMIN" ? (
          <p style={{ color: "var(--mute)", marginBottom: 0 }}>
            Admin account created at {profile.CREATED_AT}.
          </p>
        ) : profile.USER_TYPE === "VENDOR" ? (
          <form onSubmit={handleSave}>
            <div className="field" style={{ marginBottom: 12 }}>
              <label className="field-label" htmlFor="prof_biz">Business Name</label>
              <input
                id="prof_biz"
                className="input"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                required
              />
            </div>

            <div className="form-grid" style={{ marginBottom: 12 }}>
              <div className="field">
                <label className="field-label" htmlFor="prof_vtype">Vendor Type</label>
                <select
                  id="prof_vtype"
                  className="select"
                  value={vendorType}
                  onChange={(e) => setVendorType(e.target.value)}
                >
                  <option value="HOTEL_OWNER">Hotel Owner</option>
                  <option value="GUIDE">Tour Guide</option>
                  <option value="BOTH">Both (Hotel &amp; Guide)</option>
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="prof_vcity">City</label>
                <input
                  id="prof_vcity"
                  className="input"
                  value={vendorCity}
                  onChange={(e) => setVendorCity(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="prof_vphone">Business Phone</label>
                <input
                  id="prof_vphone"
                  className="input"
                  minLength={10}
                  maxLength={10}
                  pattern="[0-9]{10}"
                  title="Enter an exact 10-digit phone number"
                  value={vendorPhone}
                  onChange={(e) => setVendorPhone(e.target.value)}
                  required
                />
              </div>
            </div>

            {msg && <div className="alert alert-success">{msg}</div>}
            {err && <div className="alert alert-error">{err}</div>}

            <button type="submit" className="btn btn-primary">Save Changes</button>
          </form>
        ) : (
          <form onSubmit={handleSave}>
            <div className="field" style={{ marginBottom: 12 }}>
              <label className="field-label" htmlFor="prof_name">Name</label>
              <input
                id="prof_name"
                className="input"
                pattern="[A-Za-z][A-Za-z .-]*"
                title="Name must contain only letters and spaces (no numbers)"
                value={name}
                onChange={(e) => setName(e.target.value.replace(/[^A-Za-z .-]/g, ""))}
                required
              />
            </div>

            <div className="field" style={{ marginBottom: 12 }}>
              <label className="field-label" htmlFor="prof_age">Age</label>
              <input
                id="prof_age"
                type="number"
                min={profile.USER_TYPE === "STUDENT" ? 15 : 18}
                max={profile.USER_TYPE === "STUDENT" ? 100 : 120}
                className="input"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                required
              />
            </div>

            {profile.USER_TYPE === "STUDENT" && (
              <div className="form-grid" style={{ marginBottom: 12 }}>
                <div className="field">
                  <label className="field-label" htmlFor="prof_college">College Name</label>
                  <input
                    id="prof_college"
                    className="input"
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="prof_college_city">College City</label>
                  <input
                    id="prof_college_city"
                    className="input"
                    value={collegeCity}
                    onChange={(e) => setCollegeCity(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}

            <p style={{ fontSize: 14, color: "var(--mute)" }}>
              Loyalty Points: <strong>{profile.LOYAL_POINTS}</strong>
            </p>

            {msg && <div className="alert alert-success">{msg}</div>}
            {err && <div className="alert alert-error">{err}</div>}

            <button type="submit" className="btn btn-primary">Save Changes</button>
          </form>
        )}
      </div>
    </div>
  );
}
