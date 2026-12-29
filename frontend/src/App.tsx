import { useEffect, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, homeForRole, useAuth } from "@/lib/auth";
import type { Role } from "@/lib/types";
import LoginPage from "@/pages/LoginPage";
import HolderPage from "@/pages/HolderPage";
import { ConsoleLayout } from "@/pages/console/ConsoleLayout";
import QueuePage from "@/pages/console/QueuePage";
import CasePage from "@/pages/console/CasePage";
import AuditPage from "@/pages/console/AuditPage";
import SettingsPage from "@/pages/console/SettingsPage";

function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/" replace state={{ from: location.pathname + location.search }} />;
  if (!roles.includes(user.role)) return <Navigate to={homeForRole(user.role)} replace />;
  return <>{children}</>;
}

function NotFound() {
  useEffect(() => {
    document.title = "Page not found · Lien Resolution Desk";
  }, []);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-5 text-center">
      <p className="label-caps">404</p>
      <h1 className="mt-2 text-[24px] font-semibold tracking-[-0.02em] text-ink">This page does not exist</h1>
      <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-muted">
        The page may have moved, or the link may be incomplete.
      </p>
      <a href="/" className="link mt-4 text-[14px]">
        Go to sign in
      </a>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route
          path="/holder"
          element={
            <RequireRole roles={["holder"]}>
              <HolderPage />
            </RequireRole>
          }
        />
        <Route
          path="/console"
          element={
            <RequireRole roles={["analyst", "approver", "police"]}>
              <ConsoleLayout />
            </RequireRole>
          }
        >
          <Route index element={<QueuePage />} />
          <Route path="cases/:caseId" element={<CasePage />} />
          <Route path="audit" element={<AuditPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AuthProvider>
  );
}
