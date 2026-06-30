import React from 'react';

// ── Status badge ─────────────────────────────────────────────────────────────
export function StatusBadge({ status }) {
  const map = {
    PRESENT:  'bg-teal-tint text-teal',
    LATE:     'bg-amber-tint text-amber-text',
    ABSENT:   'bg-danger-tint text-danger-text',
    PENDING:  'bg-amber-tint text-amber-text',
    APPROVED: 'bg-teal-tint text-teal',
    DENIED:   'bg-danger-tint text-danger-text',
    LEAVE:    'bg-border text-muted',
  };
  const cls = map[status] || 'bg-border text-muted';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-pill text-[11px] font-medium ${cls}`}>
      {status?.charAt(0) + status?.slice(1).toLowerCase()}
    </span>
  );
}

// ── Monogram avatar ───────────────────────────────────────────────────────────
const COLORS = ['#2c5aa0','#15756b','#7c3aed','#b45309','#c0453c','#0891b2','#059669','#d97706'];
function hashColor(name = '') {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) & 0xffff;
  return COLORS[h % COLORS.length];
}
function initials(name = '') {
  return name.split(' ').slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
}

export function MonogramAvatar({ name = '', size = 'md', className = '' }) {
  const sizeMap = { sm: 'w-8 h-8 text-xs', md: 'w-10 h-10 text-sm', lg: 'w-14 h-14 text-base', xl: 'w-20 h-20 text-xl' };
  return (
    <div
      className={`rounded-full flex items-center justify-center text-white font-bold shrink-0 ${sizeMap[size]} ${className}`}
      style={{ background: hashColor(name) }}
    >
      {initials(name)}
    </div>
  );
}

// ── Card ──────────────────────────────────────────────────────────────────────
export function Card({ children, className = '' }) {
  return (
    <div className={`bg-card rounded-card border border-border shadow-card ${className}`}>
      {children}
    </div>
  );
}

// ── Page header ───────────────────────────────────────────────────────────────
export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex items-start justify-between mb-2">
      <div>
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        {subtitle && <p className="text-sm text-muted mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}

// ── Button ────────────────────────────────────────────────────────────────────
export function Btn({ children, variant = 'primary', size = 'md', className = '', ...props }) {
  const base = 'inline-flex items-center gap-2 font-medium rounded-ctrl transition-colors focus:outline-none';
  const sizes = { sm: 'px-3 py-1.5 text-xs', md: 'px-4 py-2 text-sm', lg: 'px-5 py-2.5 text-sm' };
  const variants = {
    primary: 'bg-teal text-white hover:bg-teal/90',
    secondary: 'bg-border text-ink hover:bg-[#e0ddd4]',
    ghost: 'text-muted hover:text-ink hover:bg-border',
    danger: 'bg-danger-tint text-danger-text hover:bg-danger/10',
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}

// ── Input ─────────────────────────────────────────────────────────────────────
export function Input({ className = '', ...props }) {
  return (
    <input
      className={`w-full px-3 py-2 rounded-ctrl border border-border bg-card text-sm text-ink placeholder:text-faint ${className}`}
      {...props}
    />
  );
}

// ── Select ────────────────────────────────────────────────────────────────────
export function Select({ className = '', children, ...props }) {
  return (
    <select
      className={`px-3 py-2 rounded-ctrl border border-border bg-card text-sm text-ink ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

// ── Spinner ───────────────────────────────────────────────────────────────────
export function Spinner({ size = 'md' }) {
  const s = { sm: 'w-4 h-4', md: 'w-6 h-6', lg: 'w-10 h-10' };
  return (
    <div className={`${s[size]} border-2 border-border border-t-teal rounded-full animate-spin`} />
  );
}
