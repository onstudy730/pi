import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const NAV = [
  { to: '/overview',    label: 'Overview',        icon: GridIcon },
  { to: '/live',        label: 'Live check-in',   icon: CameraIcon },
  { to: '/employees',   label: 'Employees',        icon: UsersIcon },
  { to: '/attendance',  label: 'Attendance',       icon: ClockIcon },
  { to: '/leave',       label: 'Leave & proofs',   icon: FileTextIcon, badge: true },
  { to: '/reports',     label: 'Reports',          icon: ChartIcon },
];

function initials(name = '') {
  return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

function avatarColor(name = '') {
  const colors = ['#2c5aa0','#15756b','#7c3aed','#b45309','#c0453c','#0891b2'];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) & 0xffff;
  return colors[h % colors.length];
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <div className="flex h-screen overflow-hidden bg-app">
      {/* Sidebar */}
      <aside className="flex flex-col w-[236px] shrink-0 bg-sidebar border-r border-border h-full">
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-5 border-b border-border">
          <div className="w-8 h-8 rounded-[8px] bg-teal flex items-center justify-center shrink-0">
            <span className="text-white font-bold text-sm">F</span>
          </div>
          <div>
            <div className="font-bold text-sm text-ink leading-tight">FaceAttend</div>
            <div className="text-[10px] text-faint font-mono tracking-wide">Roster · HR</div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 px-3 flex flex-col gap-0.5 overflow-y-auto">
          {NAV.map(({ to, label, icon: Icon, badge }) => (
            <NavItem key={to} to={to} label={label} Icon={Icon} badge={badge} />
          ))}
        </nav>

        {/* User card */}
        <div className="px-3 py-3 border-t border-border">
          <div className="flex items-center gap-3 px-2 py-2">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
              style={{ background: avatarColor(user?.full_name || '') }}
            >
              {initials(user?.full_name)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-ink truncate">{user?.full_name}</div>
              <div className="text-[11px] text-muted capitalize">{user?.role?.toLowerCase()}</div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="text-muted hover:text-ink p-1 rounded"
            >
              <LogoutIcon />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopBar user={user} />
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function NavItem({ to, label, Icon, badge }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex items-center gap-3 px-3 py-2.5 rounded-[9px] text-sm font-medium transition-colors ${
          isActive
            ? 'bg-teal text-white'
            : 'text-muted hover:bg-border hover:text-ink'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-faint'}`} />
          <span className="flex-1">{label}</span>
          {badge && <PendingBadge isActive={isActive} />}
        </>
      )}
    </NavLink>
  );
}

function PendingBadge({ isActive }) {
  const [count, setCount] = React.useState(null);
  React.useEffect(() => {
    import('../services/justificationService').then(m =>
      m.justificationService.list('PENDING').then(r => setCount(r.data?.length || 0)).catch(() => {})
    );
  }, []);
  if (!count) return null;
  return (
    <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-pill font-bold ${
      isActive ? 'bg-white/20 text-white' : 'bg-amber-tint text-amber-text'
    }`}>
      {count}
    </span>
  );
}

function TopBar({ user }) {
  const [clock, setClock] = useState('');
  const [dateStr, setDateStr] = useState('');

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setClock(now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      setDateStr(now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }));
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="flex items-center justify-between px-8 py-4 bg-sidebar border-b border-border shrink-0">
      <div className="flex items-baseline gap-2 flex-wrap">
        <span className="text-lg font-bold text-ink">
          Welcome, {user?.full_name || '…'}
        </span>
        <span className="text-muted text-sm">·</span>
        <span className="text-sm text-muted">{dateStr}</span>
      </div>
      <div className="font-mono text-sm text-ink tabular">{clock}</div>
    </header>
  );
}

/* ── Icons (inline SVG, no dep) ─────────────────────────────────────────── */
function GridIcon({ className }) {
  return <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="1" y="1" width="6" height="6" rx="1"/><rect x="9" y="1" width="6" height="6" rx="1"/><rect x="1" y="9" width="6" height="6" rx="1"/><rect x="9" y="9" width="6" height="6" rx="1"/></svg>;
}
function CameraIcon({ className }) {
  return <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M1 5a2 2 0 0 1 2-2h1l1-1h4l1 1h1a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V5Z"/><circle cx="8" cy="8" r="2"/></svg>;
}
function UsersIcon({ className }) {
  return <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="6" cy="5" r="2"/><path d="M1 13c0-2.761 2.239-4 5-4s5 1.239 5 4"/><circle cx="12" cy="5" r="1.5"/><path d="M15 13c0-2 1.5-3 3-3"/></svg>;
}
function ClockIcon({ className }) {
  return <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="8" cy="8" r="7"/><path d="M8 4v4l2.5 2.5"/></svg>;
}
function FileTextIcon({ className }) {
  return <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9 1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V6L9 1Z"/><path d="M9 1v5h5"/><line x1="5" y1="9" x2="11" y2="9"/><line x1="5" y1="12" x2="8" y2="12"/></svg>;
}
function ChartIcon({ className }) {
  return <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="1" y="8" width="3" height="7"/><rect x="6" y="5" width="3" height="10"/><rect x="11" y="2" width="3" height="13"/></svg>;
}
function LogoutIcon() {
  return <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M11 11l3-3-3-3"/><path d="M14 8H6"/><path d="M6 14H2a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h4"/></svg>;
}
