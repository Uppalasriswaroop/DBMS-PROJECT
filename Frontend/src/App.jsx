import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./AuthContext";
import Navbar from "./components/Navbar";
import CatalogPage from "./pages/CatalogPage";
import PackageDetailPage from "./pages/PackageDetailPage";
import BookingsPage from "./pages/BookingsPage";
import LoyaltyPage from "./pages/LoyaltyPage";
import AuthPage from "./pages/AuthPage";
import ProfilePage from "./pages/ProfilePage";
import AdminPage from "./pages/AdminPage";
import CustomPackagePage from "./pages/CustomPackagePage";
import VendorPage from "./pages/VendorPage";
import ReportTripPage from "./pages/ReportTripPage";

function ProtectedRoute({ children, roles }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/auth" replace />;
  if (roles && !roles.includes(user.user_type)) return <Navigate to="/" replace />;
  return children;
}

function NonVendorRoute({ children }) {
  const { user } = useAuth();
  if (user?.user_type === "VENDOR") return <Navigate to="/vendor" replace />;
  return children;
}

function CustomPackageRoute({ children }) {
  const { user } = useAuth();
  if (user?.user_type === "VENDOR") return <Navigate to="/vendor" replace />;
  if (user?.user_type === "ADMIN") return <Navigate to="/admin" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="app-shell">
          <Navbar />
          <main className="main-content">
            <Routes>
              <Route path="/" element={<NonVendorRoute><CatalogPage /></NonVendorRoute>} />
              <Route path="/custom-package" element={<CustomPackageRoute><CustomPackagePage /></CustomPackageRoute>} />
              <Route path="/packages/:id" element={<NonVendorRoute><PackageDetailPage /></NonVendorRoute>} />
              <Route path="/auth" element={<AuthPage />} />
              <Route
                path="/vendor"
                element={
                  <ProtectedRoute roles={["VENDOR"]}>
                    <VendorPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/bookings"
                element={
                  <ProtectedRoute roles={["STUDENT", "GENERAL"]}>
                    <BookingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/loyalty"
                element={
                  <ProtectedRoute roles={["STUDENT", "GENERAL"]}>
                    <LoyaltyPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/report"
                element={
                  <ProtectedRoute roles={["STUDENT", "GENERAL"]}>
                    <ReportTripPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute roles={["ADMIN"]}>
                    <AdminPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <footer className="footer-section">
            <div className="container-wide footer-inner">
              <span>SANCHARI · Tour Package &amp; Travel Management System</span>
            </div>
          </footer>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
