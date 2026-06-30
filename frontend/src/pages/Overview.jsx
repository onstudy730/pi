import React, { useEffect, useState } from 'react';
import { attendanceService } from '../services/attendanceService';
import { justificationService } from '../services/justificationService';
import { StatusBadge, MonogramAvatar, Card, PageHeader } from '../components/ui/RosterUI';

export default function Overview() {
  const [daily, setDaily] = useState(null);
  const [todayRecords, setTodayRecords] = useState([]);
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    Promise.all([
      attendanceService.dailyReport(today),
      attendanceService.getHistory({ date_from: today, date_to: today, limit: 50 }),
      justificationService.list('PENDING'),
    ]).then(([d, att, j]) => {
      setDaily(d.data);
      setTodayRecords(att.data?.items || []);
      setPending(j.data || []);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-muted">Loading…</div>;

  const total = daily?.total_users || 1;
  const kpis = [
    { label: 'Present',  value: daily?.present || 0,  color: 'teal',   bg: 'bg-teal-tint',   text: 'text-teal' },
    { label: 'Late',     value: daily?.late    || 0,  color: 'amber',  bg: 'bg-amber-tint',  text: 'text-amber-text' },
    { label: 'Absent',   value: daily?.absent  || 0,  color: 'danger', bg: 'bg-danger-tint', text: 'text-danger-text' },
    { label: 'On leave', value: pending.filter(p => p.type === 'LEAVE' && p.status === 'PENDING').length, color: 'gray', bg: 'bg-border', text: 'text-muted' },
  ];

  return (
    <div className="p-8 space-y-8">
      <PageHeader title="Overview" subtitle="Today's at-a-glance summary" />

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map(({ label, value, bg, text }) => (
          <Card key={label} className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted font-medium">{label}</span>
              <span className={`text-xl font-bold tabular ${text}`}>{value}</span>
            </div>
            <div className="w-full bg-border rounded-full h-1.5">
              <div
                className={`h-1.5 rounded-full transition-all ${bg.replace('bg-', 'bg-')}`}
                style={{ width: `${Math.min(100, (value / total) * 100)}%` }}
              />
            </div>
            <div className="text-xs text-faint tabular">{value} of {total} employees</div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Timeline */}
        <Card className="p-6">
          <h3 className="font-semibold text-ink mb-4">This morning</h3>
          {todayRecords.length === 0 ? (
            <p className="text-muted text-sm">No check-ins yet today.</p>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {todayRecords.map(rec => (
                <TimelineEntry key={rec.id} rec={rec} />
              ))}
            </div>
          )}
        </Card>

        {/* Needs approval */}
        <Card className="p-6">
          <h3 className="font-semibold text-ink mb-4">Needs your approval
            {pending.length > 0 && (
              <span className="ml-2 text-xs font-mono bg-amber-tint text-amber-text px-2 py-0.5 rounded-pill">
                {pending.length}
              </span>
            )}
          </h3>
          {pending.length === 0 ? (
            <p className="text-muted text-sm">All caught up — no pending requests.</p>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {pending.map(j => (
                <ApprovalRow key={j.id} item={j} onAction={() => {
                  justificationService.review(j.id, 'APPROVED').then(() =>
                    setPending(p => p.filter(x => x.id !== j.id))
                  );
                }} onDeny={() => {
                  justificationService.review(j.id, 'DENIED').then(() =>
                    setPending(p => p.filter(x => x.id !== j.id))
                  );
                }} />
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function TimelineEntry({ rec }) {
  const dotColor = rec.status === 'PRESENT' ? 'bg-teal' : rec.status === 'LATE' ? 'bg-amber-DEFAULT' : 'bg-danger';
  const time = rec.check_in
    ? new Date(rec.check_in).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : '—';
  return (
    <div className="flex items-center gap-3">
      <div className="relative flex flex-col items-center">
        <div className={`w-2.5 h-2.5 rounded-full ${dotColor} shrink-0`} />
      </div>
      <div className="flex-1 flex items-center justify-between">
        <span className="text-sm text-ink font-medium">{rec.user_name}</span>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-muted">{time}</span>
          <StatusBadge status={rec.status} />
        </div>
      </div>
    </div>
  );
}

function ApprovalRow({ item, onAction, onDeny }) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-card border border-border">
      <MonogramAvatar name={item.user_name || '?'} size="sm" />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-ink">{item.user_name}</div>
        <div className="text-xs text-muted truncate">{item.reason}</div>
        <div className="text-xs font-mono text-faint mt-0.5">
          {item.date_from} {item.date_from !== item.date_to ? `→ ${item.date_to}` : ''}
        </div>
      </div>
      <div className="flex gap-1.5 shrink-0">
        <button onClick={onAction} className="px-2.5 py-1 text-xs rounded-pill bg-teal text-white font-medium hover:bg-teal/90 transition-colors">
          Approve
        </button>
        <button onClick={onDeny} className="px-2.5 py-1 text-xs rounded-pill bg-border text-muted font-medium hover:bg-danger-tint hover:text-danger-text transition-colors">
          Deny
        </button>
      </div>
    </div>
  );
}
