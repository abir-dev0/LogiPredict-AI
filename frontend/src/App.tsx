import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { LoadingState } from "./components/StateViews";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { AuthPage } from "./pages/AuthPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DelayPredictionPage } from "./pages/DelayPredictionPage";
import { MlopsMonitoringPage } from "./pages/MlopsMonitoringPage";
import { ModelManagementPage } from "./pages/ModelManagementPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { PredictionHistoryPage } from "./pages/PredictionHistoryPage";
import { SettingsPage } from "./pages/SettingsPage";
import { ShapExplainabilityPage } from "./pages/ShapExplainabilityPage";
import { ShipmentDetailPage } from "./pages/ShipmentDetailPage";
import { ShipmentsPage } from "./pages/ShipmentsPage";
import { UsersPage } from "./pages/UsersPage";

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="p-8">
        <LoadingState label="Restoring session..." />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<AuthPage initialMode="login" />} />
          <Route path="/register" element={<AuthPage initialMode="register" />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="shipments" element={<ShipmentsPage />} />
            <Route path="shipments/:id" element={<ShipmentDetailPage />} />
            <Route path="predict" element={<DelayPredictionPage />} />
            <Route path="predictions" element={<PredictionHistoryPage />} />
            <Route path="explainability" element={<ShapExplainabilityPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="models" element={<ModelManagementPage />} />
            <Route path="mlops" element={<MlopsMonitoringPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
