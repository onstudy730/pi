import React, { useEffect, useState } from 'react';
import { attendanceService } from '../services/attendanceService';
import { StatusBadge, Card, PageHeader, Btn, Input, Select } from '../components/ui/RosterUI';

export default function AttendancePage() {
  const [records, setRecords] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ date_from: '', date_to: '', status: '', department: '' });

  const LIMIT = 20;

  const load = (p = 1) => {
    setLoading(true);
    const params = { page: p, limit: LIMIT };
    if (filters.date_from) params.date_from = filters.date_from;
    if (filters.date_to) params.date_to = filters.date_to;
    if (filters.status) params.status = filters.status;
    attendanceService.getHistory(params).then(r => {
      setRecords(r.data?.items || []);
      setTotal(r.data?.total || 0);
      setPage(p);
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(1); }, [filters]);

  const handleExport = () => {
    const [y, m] = (filters.date_from || new Date().toISOString()).split('-');
    attendanceService.exportCsv(parseInt(m) || new Date().getMonth() + 1, parseInt(y) || new Date().getFullYear())
      .then(r => {
        const blob = new Blob([r.data], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = 'attendance.csv'; a.click();
        URL.revokeObjectURL(url);
      });
  };

  const fmt = (iso) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  };

  const hours = (rec) => {
    if (!rec.check_in || !rec.check_out) return '—';
    const diff = (new Date(rec.check_out) - new Date(rec.check_in)) / 3600000;
    return `${diff.toFixed(1)}h`;
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="p-8 space-y-6">
      <PageHeader
        title="Attendance"
        subtitle={`${total} records`}
        actions={<Btn size="sm" variant="secondary" onClick={handleExport}>Export CSV</Btn>}
      />

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="text-xs text-muted block mb-1">From</label>
            <Input type="date" value={filters.date_from} onChange={e => setFilters(f => ({ ...f, date_from: e.target.value }))} className="w-36" />
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">To</label>
            <Input type="date" value={filters.date_to} onChange={e => setFilters(f => ({ ...f, date_to: e.target.value }))} className="w-36" />
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">Status</label>
            <Select value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}>
              <option value="">All statuses</option>
              <option value="PRESENT">Present</option>
              <option value="LATE">Late</option>
              <option value="ABSENT">Absent</option>
            </Select>
          </div>
          <Btn size="sm" variant="ghost" onClick={() => setFilters({ date_from: '', date_to: '', status: '' })}>
            Clear
          </Btn>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-app">
                <th className="text-left px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wide">Employee</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wide">Date</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wide">In</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wide">Out</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wide">Hours</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wide">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading && (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-muted text-sm">Loading…</td></tr>
              )}
              {!loading && records.length === 0 && (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-muted text-sm">No records found.</td></tr>
              )}
              {records.map(rec => (
                <tr key={rec.id} className="hover:bg-app/50 transition-colors">
                  <td className="px-5 py-3 font-medium text-ink">{rec.user_name || '—'}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{rec.date}</td>
                  <td className="px-4 py-3 font-mono text-xs text-ink">{fmt(rec.check_in)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-ink">{fmt(rec.check_out)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{hours(rec)}</td>
                  <td className="px-4 py-3"><StatusBadge status={rec.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-border">
            <span className="text-xs text-muted">Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <Btn size="sm" variant="secondary" disabled={page <= 1} onClick={() => load(page - 1)}>Prev</Btn>
              <Btn size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => load(page + 1)}>Next</Btn>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
