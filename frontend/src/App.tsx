import React, { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "./lib/hooks";
import { useAnalytics } from "./lib/telemetry/useAnalytics";
import { Layout } from "./components/Layout";
import Landing from "./pages/Landing";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { BillingPage } from "./pages/BillingPage";
import { Welcome } from "./pages/Welcome";
import {
  ForgotPassword,
  ResetPassword,
  VerifyEmail,
} from "./pages/AccountLinks";
import { PartiesPage } from "./pages/PartiesPage";
import { PortalHome } from "./pages/PortalHome";
import { PortalReview } from "./pages/PortalReview";
import { ReviewsPage } from "./pages/ReviewsPage";
import { ReviewEntry } from "./pages/ReviewEntry";
import { SpecificationDocument } from "./pages/SpecificationDocument";
import { WorkspaceSettingsPage } from "./pages/WorkspaceSettingsPage";
import { fetchMe } from "./store/auth/ducks";
import {
  selectAuthStatus,
  selectCanManageAiProviders,
  selectCanManageTenantSettings,
  selectSupportsSsoAndBranding,
} from "./store/auth/selectors";

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const status = useAppSelector(selectAuthStatus);

  if (status === "idle" || status === "loading") {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-muted-foreground">
        Loading workspace...
      </div>
    );
  }

  if (status === "unauthenticated") {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const EnterpriseSettingsRoute: React.FC = () => {
  const canManageSettings = useAppSelector(selectCanManageTenantSettings);
  const supportsSsoAndBranding = useAppSelector(selectSupportsSsoAndBranding);
  const canManageAi = useAppSelector(selectCanManageAiProviders);

  if (!canManageAi && !(supportsSsoAndBranding && canManageSettings)) {
    return <Navigate to="/contracts" replace />;
  }

  return <WorkspaceSettingsPage />;
};

export const App: React.FC = () => {
  const dispatch = useAppDispatch();
  useAnalytics();

  useEffect(() => {
    dispatch(fetchMe(null));
  }, [dispatch]);

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/auth/verify-email/:key" element={<VerifyEmail />} />
      <Route path="/auth/forgot-password" element={<ForgotPassword />} />
      <Route path="/auth/reset-password/:key" element={<ResetPassword />} />
      <Route
        path="/welcome"
        element={
          <ProtectedRoute>
            <Welcome />
          </ProtectedRoute>
        }
      />
      {/* Clients, who may have no workspace or account. */}
      <Route path="/review" element={<ReviewEntry />} />
      <Route path="/portal" element={<PortalHome />} />
      <Route path="/portal/:id" element={<PortalReview />} />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/contracts" element={<Dashboard />} />
        <Route path="/contracts/:id" element={<SpecificationDocument />} />
        <Route path="/reviews" element={<ReviewsPage />} />
        <Route path="/parties" element={<PartiesPage />} />
        <Route path="/billing" element={<BillingPage />} />
        <Route path="/settings" element={<EnterpriseSettingsRoute />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default App;
