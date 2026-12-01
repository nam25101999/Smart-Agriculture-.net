import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import Layout from './components/Layout';
import { Loading } from './components/ui';
const AlertsPage = lazy(() => import('./pages/AlertsPage'));
const AuditPage = lazy(() => import('./pages/AuditPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const FarmDetailPage = lazy(() => import('./pages/FarmDetailPage'));
const FarmsPage = lazy(() => import('./pages/FarmsPage'));
const HarvestsPage = lazy(() => import('./pages/HarvestsPage'));
import LoginPage from './pages/LoginPage';
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const ZoneDetailPage = lazy(() => import('./pages/ZoneDetailPage'));

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

export default function App() {
  const { user, canManage } = useAuth();
  return (
    <Suspense fallback={<Loading />}>
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<DashboardPage />} />
        <Route path="farms" element={<FarmsPage />} />
        <Route path="farms/:id" element={<FarmDetailPage />} />
        <Route path="zones/:id" element={<ZoneDetailPage />} />
        <Route path="alerts" element={<AlertsPage />} />
        <Route path="harvests" element={<HarvestsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="audit" element={canManage ? <AuditPage /> : <Navigate to="/" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
