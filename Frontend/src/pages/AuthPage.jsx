import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../api";
import { useAuth } from "../AuthContext";

export default function AuthPage() {
  const { loginUser } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [userType, setUserType] = useState("STUDENT");

  // Traveler fields
  const [name, setName] = useState("");
  const [age, setAge] = useState(20);
  const [collegeName, setCollegeName] = useState("");
  const [collegeCity, setCollegeCity] = useState("Coorg");

  // Vendor fields
  const [businessName, setBusinessName] = useState("");
  const [vendorType, setVendorType] = useState("BOTH");
  const [vendorCity, setVendorCity] = useState("Coorg");
  const [vendorPhone, setVendorPhone] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const redirectForRole = (role) => {
    if (role === "ADMIN") return "/admin";
    if (role === "VENDOR") return "/vendor";
    return "/";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "login") {
        const res = await apiFetch("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        loginUser(res.token, res.email, res.user_type);
        navigate(redirectForRole(res.user_type));
      } else {
        const payload =
          userType === "VENDOR"
            ? {
                email,
                password,
                user_type: "VENDOR",
                business_name: businessName,
                vendor_type: vendorType,
                city: vendorCity,
                phone: vendorPhone,
              }
            : {
                email,
                password,
                user_type: userType,
                name,
                age: Number(age),
                college_name: userType === "STUDENT" ? collegeName : undefined,
                college_city: userType === "STUDENT" ? collegeCity : undefined,
              };

        const res = await apiFetch("/api/auth/register", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        loginUser(res.token, res.email, res.user_type);
        navigate(redirectForRole(res.user_type));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (demoEmail) => {
    setMode("login");
    setEmail(demoEmail);
    setPassword("password");
    setError("");
  };

  return (
    <div className="container" style={{ paddingTop: 28, maxWidth: 640 }}>
      <h1 className="display-xl">{mode === "login" ? "Login" : "Register"}</h1>

      <div className="tab-strip">
        <button type="button" className={`btn-tab ${mode === "login" ? "active" : ""}`} onClick={() => setMode("login")}>
          Login
        </button>
        <button type="button" className={`btn-tab ${mode === "register" ? "active" : ""}`} onClick={() => setMode("register")}>
          Register
        </button>
      </div>

      <form onSubmit={handleSubmit} className="soft-box">
        <div className="field" style={{ marginBottom: 12 }}>
          <label className="field-label" htmlFor="auth_email">Email</label>
          <input
            id="auth_email"
            type="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="field" style={{ marginBottom: 12 }}>
          <label className="field-label" htmlFor="auth_password">Password</label>
          <input
            id="auth_password"
            type="password"
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {mode === "register" && (
          <>
            <div className="field" style={{ marginBottom: 12 }}>
              <label className="field-label" htmlFor="user_type">Account Type</label>
              <select
                id="user_type"
                className="select"
                value={userType}
                onChange={(e) => setUserType(e.target.value)}
              >
                <option value="STUDENT">STUDENT (Traveler + Hidden Gems)</option>
                <option value="GENERAL">GENERAL (Traveler)</option>
                <option value="VENDOR">VENDOR (Hotel Owner / Guide)</option>
              </select>
            </div>

            {userType === "VENDOR" ? (
              <>
                <div className="field" style={{ marginBottom: 12 }}>
                  <label className="field-label" htmlFor="biz_name">Business Name</label>
                  <input
                    id="biz_name"
                    className="input"
                    placeholder="e.g. Harbor Hospitality & Tours"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-grid" style={{ marginBottom: 12 }}>
                  <div className="field">
                    <label className="field-label" htmlFor="vendor_type">Vendor Type</label>
                    <select
                      id="vendor_type"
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
                    <label className="field-label" htmlFor="vendor_city">City</label>
                    <input
                      id="vendor_city"
                      className="input"
                      value={vendorCity}
                      onChange={(e) => setVendorCity(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="vendor_phone">Business Phone</label>
                    <input
                      id="vendor_phone"
                      className="input"
                      minLength={10}
                      maxLength={10}
                      pattern="[0-9]{10}"
                      title="Enter an exact 10-digit phone number"
                      placeholder="10-digit phone"
                      value={vendorPhone}
                      onChange={(e) => setVendorPhone(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="form-grid" style={{ marginBottom: 12 }}>
                  <div className="field">
                    <label className="field-label" htmlFor="name">Full Name</label>
                    <input
                      id="name"
                      className="input"
                      pattern="[A-Za-z][A-Za-z .-]*"
                      title="Name must contain only letters and spaces (no numbers)"
                      value={name}
                      onChange={(e) => setName(e.target.value.replace(/[^A-Za-z .-]/g, ""))}
                      required
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="age">Age</label>
                    <input
                      id="age"
                      type="number"
                      min={userType === "STUDENT" ? 15 : 18}
                      max={userType === "STUDENT" ? 100 : 120}
                      className="input"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {userType === "STUDENT" && (
                  <div className="form-grid" style={{ marginBottom: 12 }}>
                    <div className="field">
                      <label className="field-label" htmlFor="college">College Name</label>
                      <input
                        id="college"
                        className="input"
                        value={collegeName}
                        onChange={(e) => setCollegeName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="college_city">College City (for hidden gems)</label>
                      <input
                        id="college_city"
                        className="input"
                        placeholder="e.g. Coorg"
                        value={collegeCity}
                        onChange={(e) => setCollegeCity(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {error && <div className="alert alert-error">{error}</div>}

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? "Submitting..." : mode === "login" ? "Login" : "Create Account"}
        </button>
      </form>

      <section className="section-block" style={{ marginTop: 32 }}>
        <div className="section-label">[+] Demo Seed Accounts (password: <code>password</code>)</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-secondary" onClick={() => quickFill("alex@college.edu")}>
            Student (alex@college.edu)
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => quickFill("jane@gmail.com")}>
            General (jane@gmail.com)
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => quickFill("vendor@sanchari.com")}>
            Vendor (vendor@sanchari.com)
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => quickFill("admin@sanchari.com")}>
            Admin (admin@sanchari.com)
          </button>
        </div>
      </section>
    </div>
  );
}
