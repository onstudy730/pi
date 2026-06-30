import React, { useEffect, useRef, useState } from 'react';
import { justificationService } from '../services/justificationService';
import { useAuth } from '../hooks/useAuth';
import { MonogramAvatar, StatusBadge, Card, PageHeader, Btn, Input, Select } from '../components/ui/RosterUI';

export default function LeaveProofs() {
  const { user } = useAuth();
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);

  const reload = () => {
    justificationService.list('PENDING').then(r => {
      setPending(r.data || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  };

  useEffect(() => { reload(); }, []);

  const handleApprove = (id) => {
    justificationService.review(id, 'APPROVED').then(reload);
  };
  const handleDeny = (id) => {
    justificationService.review(id, 'DENIED').then(reload);
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader title="Leave & proofs" subtitle="Pending approvals and self-service submissions" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending queue */}
        <div className="space-y-4">
          <h3 className="font-semibold text-ink text-sm">
            Pending queue
            <span className="ml-2 font-mono text-xs bg-amber-tint text-amber-text px-2 py-0.5 rounded-pill">{pending.length}</span>
          </h3>
          {loading && <div className="text-sm text-muted">Loading…</div>}
          {!loading && pending.length === 0 && (
            <Card className="p-6 text-center text-muted text-sm">All caught up — no pending requests.</Card>
          )}
          {pending.map(j => (
            <PendingCard key={j.id} item={j} isAdmin={user?.role === 'ADMIN'}
              onApprove={() => handleApprove(j.id)}
              onDeny={() => handleDeny(j.id)}
            />
          ))}
        </div>

        {/* Submit form */}
        <SubmitCard onSubmit={reload} />
      </div>
    </div>
  );
}

function PendingCard({ item, isAdmin, onApprove, onDeny }) {
  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-start gap-3">
        <MonogramAvatar name={item.user_name || '?'} size="md" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-ink text-sm">{item.user_name}</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-pill font-medium ${
              item.type === 'LEAVE' ? 'bg-border text-muted' : 'bg-amber-tint text-amber-text'
            }`}>{item.type}</span>
          </div>
          <div className="text-sm text-muted mt-0.5">{item.reason}</div>
          <div className="font-mono text-xs text-faint mt-1">
            {item.date_from}{item.date_from !== item.date_to ? ` → ${item.date_to}` : ''}
          </div>
        </div>
        <StatusBadge status={item.status} />
      </div>

      {item.signature && (
        <div className="pl-13 border-l-2 border-border ml-11">
          <div className="text-xs text-muted">Signed by: <span className="font-medium text-ink italic">{item.signature}</span></div>
        </div>
      )}

      {item.proof_file_path && (
        <div className="text-xs text-teal font-medium">📎 Proof document attached</div>
      )}

      {isAdmin && item.status === 'PENDING' && (
        <div className="flex gap-2 pt-1">
          <Btn size="sm" onClick={onApprove} className="flex-1">Approve</Btn>
          <Btn size="sm" variant="danger" onClick={onDeny} className="flex-1">Deny</Btn>
        </div>
      )}
    </Card>
  );
}

function SubmitCard({ onSubmit }) {
  const [type, setType] = useState('LEAVE');
  const [reason, setReason] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sig, setSig] = useState('');
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const fileRef = useRef();

  const today = new Date().toISOString().split('T')[0];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason || !dateFrom || !dateTo || !sig) return;
    setSubmitting(true);
    const fd = new FormData();
    fd.append('type', type);
    fd.append('reason', reason);
    fd.append('date_from', dateFrom);
    fd.append('date_to', dateTo);
    fd.append('signature', sig);
    if (file) fd.append('proof_file', file);
    try {
      await justificationService.submit(fd);
      setDone(true);
      setReason(''); setDateFrom(''); setDateTo(''); setSig(''); setFile(null);
      onSubmit?.();
      setTimeout(() => setDone(false), 3000);
    } catch (err) {
      alert(err.response?.data?.detail || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="p-6">
      <h3 className="font-semibold text-ink mb-4">Submit request</h3>

      {done && (
        <div className="mb-4 p-3 bg-teal-tint text-teal text-sm rounded-ctrl font-medium">
          ✓ Request submitted — HR will review shortly.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="text-xs font-medium text-muted block mb-1">Request type</label>
          <Select value={type} onChange={e => setType(e.target.value)} className="w-full">
            <option value="LEAVE">Annual / sick leave</option>
            <option value="JUSTIFICATION">Absence justification</option>
          </Select>
        </div>

        <div>
          <label className="text-xs font-medium text-muted block mb-1">Reason</label>
          <textarea
            value={reason}
            onChange={e => setReason(e.target.value)}
            rows={3}
            required
            placeholder="Describe your reason…"
            className="w-full px-3 py-2 rounded-ctrl border border-border bg-card text-sm text-ink placeholder:text-faint resize-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-muted block mb-1">From</label>
            <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} min={today} required />
          </div>
          <div>
            <label className="text-xs font-medium text-muted block mb-1">To</label>
            <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} min={dateFrom || today} required />
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-muted block mb-1">Attach proof (optional)</label>
          <div
            className="border-2 border-dashed border-border rounded-ctrl p-4 text-center cursor-pointer hover:border-teal transition-colors"
            onClick={() => fileRef.current?.click()}
          >
            {file ? (
              <div className="text-sm text-teal font-medium">📎 {file.name}</div>
            ) : (
              <div className="text-sm text-muted">Click to attach a document</div>
            )}
            <input ref={fileRef} type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png"
              onChange={e => setFile(e.target.files[0])} />
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-muted block mb-1">Signature</label>
          <Input
            type="text"
            placeholder="Type your full name to sign"
            value={sig}
            onChange={e => setSig(e.target.value)}
            required
            className="italic"
          />
        </div>

        <Btn type="submit" className="w-full" size="lg" disabled={submitting}>
          {submitting ? 'Submitting…' : 'Sign & submit to HR'}
        </Btn>
      </form>
    </Card>
  );
}
