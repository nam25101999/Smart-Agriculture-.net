import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { api } from '../api/client';
import type { AlertCount } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { useRealtimeStatus } from '../realtime/RealtimeProvider';
import { roleLabel } from '../utils/format';

const links = [
  { to: '/', label: 'Tổng quan', icon: '◎', end: true },
  { to: '/farms', label: 'Nông trại', icon: '⌂' },
  { to: '/alerts', label: 'Cảnh báo', icon: '⚠', badge: true },
  { to: '/harvests', label: 'Thu hoạch & QR', icon: '✿' },
  { to: '/reports', label: 'Báo cáo', icon: '▤' },
  { to: '/audit', label: 'Nhật ký thao tác', icon: '☰', manageOnly: true },
];

export default function Layout() {
  const { user, canManage, logout } = useAuth();
  const status = useRealtimeStatus();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const alerts = useQuery({ queryKey: ['alerts', 'count'], queryFn: () => api.get<AlertCount>('/api/alerts/unresolved-count'), refetchInterval: 60_000 });

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">
          <img src="/favicon.svg" alt="" width={28} height={28} />
          <span>Smart Farm</span>
        </div>
        <nav onClick={() => setOpen(false)}>
          {links.filter((l) => !l.manageOnly || canManage).map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <span className="nav-icon" aria-hidden>{l.icon}</span>
              <span>{l.label}</span>
              {l.badge && (alerts.data?.total ?? 0) > 0 && <span className="nav-badge">{alerts.data!.total}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="user">
            <div className="avatar" aria-hidden>{user?.fullName.split(' ').pop()?.[0] ?? '?'}</div>
            <div>
              <div className="user-name">{user?.fullName}</div>
              <div className="muted small">{roleLabel[user?.role ?? ''] ?? user?.role}</div>
            </div>
          </div>
          <button className="btn btn-ghost btn-block" onClick={() => void logout()}>Đăng xuất</button>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Mở menu">☰</button>
          <span className={`live live-${status}`} title="Kết nối realtime">
            <span className="dot" />{status === 'connected' ? 'Trực tuyến' : status === 'connecting' ? 'Đang kết nối…' : 'Mất kết nối'}
          </span>
        </header>
        <main className="content" key={location.pathname}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
