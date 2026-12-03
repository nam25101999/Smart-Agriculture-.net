import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import AppLayout from './components/AppLayout';
import { Loading } from './components/ui';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';

const LandingPage = lazy(() => import('./pages/landing/LandingPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const FarmsPage = lazy(() => import('./pages/farms/FarmsPage'));
const FarmDetailPage = lazy(() => import('./pages/farms/FarmDetailPage'));
const ZoneDetailPage = lazy(() => import('./pages/zones/ZoneDetailPage'));
const SeasonsPage = lazy(() => import('./pages/seasons/SeasonsPage'));
const SeasonDetailPage = lazy(() => import('./pages/seasons/SeasonDetailPage'));
const HarvestsPage = lazy(() => import('./pages/HarvestsPage'));
const AlertsPage = lazy(() => import('./pages/AlertsPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const CropsPage = lazy(() => import('./pages/CropsPage'));
const AuditPage = lazy(() => import('./pages/AuditPage'));
const UsersPage = lazy(() => import('./pages/UsersPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SimulatorPage = lazy(() => import('./pages/simulator/SimulatorPage'));

function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) {
    // Khách vào trang chủ thấy trang giới thiệu; các trang khác thì chuyển sang đăng nhập
    if (location.pathname === '/') return <LandingPage />;
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}

export default function App() {
  const { user, canManage, isAdmin } = useAuth();
  return (
    <Suspense fallback={<Loading h={320} />}>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
        <Route path="/register" element={user ? <Navigate to="/" replace /> : <RegisterPage />} />
        <Route path="/gioi-thieu" element={<LandingPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route index element={<DashboardPage />} />
          <Route path="farms" element={<FarmsPage />} />
          <Route path="farms/:id" element={<FarmDetailPage />} />
          <Route path="zones/:id" element={<ZoneDetailPage />} />
          <Route path="seasons" element={<SeasonsPage />} />
          <Route path="seasons/:id" element={<SeasonDetailPage />} />
          <Route path="harvests" element={<HarvestsPage />} />
          <Route path="alerts" element={<AlertsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="crops" element={<CropsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="simulator" element={<SimulatorPage />} />
          <Route path="audit" element={canManage ? <AuditPage /> : <Navigate to="/" replace />} />
          <Route path="users" element={isAdmin ? <UsersPage /> : <Navigate to="/" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
