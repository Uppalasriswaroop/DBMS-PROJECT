import { useEffect, useState } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import { Sun, Moon, Compass, Ticket, Coins, User, ShieldCheck, Buildings, Sliders, Flag } from "@phosphor-icons/react";
import { useAuth } from "../AuthContext";

export default function Navbar() {
  const { user, logoutUser } = useAuth();
  const navigate = useNavigate();

  const [theme, setTheme] = useState(() => localStorage.getItem("sanchari_theme") || "dark");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("sanchari_theme", theme);
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  const handleLogout = () => {
    logoutUser();
    navigate("/auth");
  };

  return (
    <header className="primary-nav">
      <div className="container-wide nav-inner">
        <Link to={user?.user_type === "VENDOR" ? "/vendor" : "/"} className="nav-brand">
          <Compass size={18} />
          <span>[SANCHARI]</span>
        </Link>

        <nav className="nav-links" aria-label="Primary Navigation">
          {user?.user_type !== "VENDOR" && (
            <NavLink to="/" end className={({ isActive }) => `nav-link icon-inline ${isActive ? "active" : ""}`}>
              <Compass size={16} />
              <span>Packages</span>
            </NavLink>
          )}

          {(!user || user.user_type === "STUDENT" || user.user_type === "GENERAL") && (
            <NavLink to="/custom-package" className={({ isActive }) => `nav-link icon-inline ${isActive ? "active" : ""}`}>
              <Sliders size={16} />
              <span>Custom Trip</span>
            </NavLink>
          )}

          {user?.user_type === "VENDOR" && (
            <NavLink to="/vendor" className={({ isActive }) => `nav-link icon-inline ${isActive ? "active" : ""}`}>
              <Buildings size={16} />
              <span>Vendor Portal</span>
            </NavLink>
          )}

          {user && (user.user_type === "STUDENT" || user.user_type === "GENERAL") && (
            <>
              <NavLink to="/bookings" className={({ isActive }) => `nav-link icon-inline ${isActive ? "active" : ""}`}>
                <Ticket size={16} />
                <span>Bookings</span>
              </NavLink>
              <NavLink to="/loyalty" className={({ isActive }) => `nav-link icon-inline ${isActive ? "active" : ""}`}>
                <Coins size={16} />
                <span>Loyalty</span>
              </NavLink>
              <NavLink to="/report" className={({ isActive }) => `nav-link icon-inline ${isActive ? "active" : ""}`}>
                <Flag size={16} />
                <span>Report</span>
              </NavLink>
            </>
          )}

          {user && (
            <NavLink to="/profile" className={({ isActive }) => `nav-link icon-inline ${isActive ? "active" : ""}`}>
              <User size={16} />
              <span>Profile</span>
            </NavLink>
          )}

          {user?.user_type === "ADMIN" && (
            <NavLink to="/admin" className={({ isActive }) => `nav-link icon-inline ${isActive ? "active" : ""}`}>
              <ShieldCheck size={16} />
              <span>Admin</span>
            </NavLink>
          )}
        </nav>

        <div className="nav-links">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={toggleTheme}
            aria-label="Toggle dark/light theme"
            title={theme === "dark" ? "Switch to Light Theme" : "Switch to Dark Theme"}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            <span>{theme === "dark" ? "Light" : "Dark"}</span>
          </button>

          {user ? (
            <button type="button" className="btn btn-secondary" onClick={handleLogout}>
              Logout
            </button>
          ) : (
            <Link to="/auth" className="btn btn-primary">
              Login
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
