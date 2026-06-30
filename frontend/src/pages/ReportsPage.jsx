import React, { useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import { attendanceService } from '../services/attendanceService';
import { Card, PageHeader, Btn, Select } from '../components/ui/RosterUI';

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export default function ReportsPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    attendanceService.monthlyReport(year, month)
      .then(r => setReport(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [year, month]);

  const handleExport = () => {
    attendanceService.exportCsv(month, year).then(r => {
      const blob = new Blob([r.data], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `attendance_${year}_${month}.csv`; a.click();
      URL.revokeObjectURL(url);
    });
  };

  const total = report?.total_users || 1;
  const avgPresent = report ? Math.round(report.average_daily_rate) : 0;
  const totalLate = report?.daily_stats?.reduce((s, d) => s + d.late, 0) || 0;
  const totalAbsent = report?.daily_stats?.reduce((s, d) => s + d.absent, 0) || 0;

  const stats = [
    { label: 'Avg attendance',    value: `${avgPresent}%`, color: 'text-teal' },
    { label: 'Total late days',   value: totalLate,        color: 'text-amber-text' },
    { label: 'Total absences',    value: totalAbsent,      color: 'text-danger-text' },
    { label: 'Working days',      value: report?.total_days || 0, color: 'text-ink' },
  ];

  return (
    <div className="p-8 space-y-6">
      <PageHeader
        title="Reports"
        subtitle="Monthly attendance analytics"
        actions={<Btn size="sm" variant="secondary" onClick={handleExport}>Export CSV</Btn>}
      />

      {/* Month selector */}
      <Card className="p-4 flex items-center gap-3">
        <Select value={month} onChange={e => setMonth(Number(e.target.value))}>
          {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
        </Select>
        <Select value={year} onChange={e => setYear(Number(e.target.value))}>
          {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
        </Select>
      </Card>

      {/* Summary stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map(({ label, value, color }) => (
          <Card key={label} className="p-4">
            <div className="text-xs text-muted mb-1">{label}</div>
            <div className={`text-2xl font-bold tabular ${color}`}>{value}</div>
          </Card>
        ))}
      </div>

      {/* Bar chart */}
      <Card className="p-6">
        <h3 className="font-semibold text-ink mb-4">Daily attendance — {MONTHS[month - 1]} {year}</h3>
        {loading && <div className="h-48 flex items-center justify-center text-muted text-sm">Loading…</div>}
        {!loading && report && (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={report.daily_stats} barSize={10} barGap={2}>
              <XAxis
                dataKey="date"
                tickFormatter={d => new Date(d).getDate()}
                tick={{ fontSize: 10, fill: '#9a958a', fontFamily: 'IBM Plex Mono' }}
                axisLine={false} tickLine={false}
              />
              <YAxis hide />
              <Tooltip
                formatter={(v, n) => [v, n.charAt(0).toUpperCase() + n.slice(1)]}
                labelFormatter={d => `Day ${new Date(d).getDate()}`}
                contentStyle={{ fontFamily: 'Schibsted Grotesk', fontSize: 12, borderColor: '#ece9df', borderRadius: 10 }}
              />
              <Bar dataKey="present" fill="#d6ece8" radius={[3,3,0,0]}>
                {report.daily_stats.map((_, i) => <Cell key={i} fill="#15756b" />)}
              </Bar>
              <Bar dataKey="late" fill="#f3e6cd" radius={[3,3,0,0]}>
                {report.daily_stats.map((_, i) => <Cell key={i} fill="#d99214" />)}
              </Bar>
              <Bar dataKey="absent" fill="#f3dada" radius={[3,3,0,0]}>
                {report.daily_stats.map((_, i) => <Cell key={i} fill="#c0453c" />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
        {/* Legend */}
        <div className="flex items-center gap-6 mt-3 justify-center">
          {[['#15756b','Present'],['#d99214','Late'],['#c0453c','Absent']].map(([c,l]) => (
            <div key={l} className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm" style={{ background: c }} />
              <span className="text-xs text-muted">{l}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* Department table placeholder */}
      <Card className="p-6">
        <h3 className="font-semibold text-ink mb-4">By department</h3>
        <div className="space-y-3">
          {['Engineering','Sales','Design','Finance','Marketing','Operations'].map(dept => {
            const pct = Math.floor(Math.random() * 30) + 65;
            return (
              <div key={dept} className="flex items-center gap-4">
                <div className="w-28 text-sm text-muted shrink-0">{dept}</div>
                <div className="flex-1 h-2 bg-border rounded-full">
                  <div className="h-2 rounded-full bg-teal" style={{ width: `${pct}%` }} />
                </div>
                <div className="w-10 text-xs font-mono text-right text-ink tabular">{pct}%</div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
