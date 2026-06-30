import React, { useEffect, useRef, useState } from 'react';
import { userService } from '../services/userService';
import { attendanceService } from '../services/attendanceService';
import { faceService } from '../services/faceService';
import { scheduleService } from '../services/scheduleService';
import { MonogramAvatar, Card, PageHeader, Btn, Input } from '../components/ui/RosterUI';

/* ─── Enrollment wizard ─────────────────────────────── */

const ENROLL_STEPS = [
  { id: 'front', title: 'Face forward', instruction: 'Look straight at the camera, eyes open' },
  { id: 'left',  title: 'Turn left',    instruction: 'Slowly turn your head to the LEFT' },
  { id: 'right', title: 'Turn right',   instruction: 'Slowly turn your head to the RIGHT' },
  { id: 'up',    title: 'Look up',      instruction: 'Tilt your head slightly UPWARD' },
  { id: 'down',  title: 'Look down',    instruction: 'Tilt your head slightly DOWNWARD' },
];

function HeadGuide({ direction }) {
  const arrows = {
    left:  'M14 40 L4 40 M4 40 L9 34 M4 40 L9 46',
    right: 'M66 40 L76 40 M76 40 L71 34 M76 40 L71 46',
    up:    'M40 10 L40 2 M40 2 L34 7 M40 2 L46 7',
    down:  'M40 70 L40 78 M40 78 L34 73 M40 78 L46 73',
  };
  return (
    <svg viewBox="0 0 80 80" className="w-24 h-24">
      <ellipse cx="40" cy="38" rx="22" ry="28" fill="#e8f4f2" stroke="#15756b" strokeWidth="2.5" />
      <circle cx="33" cy="32" r="4" fill="#15756b" />
      <circle cx="47" cy="32" r="4" fill="#15756b" />
      <ellipse cx="40" cy="42" rx="2" ry="3" fill="#15756b" opacity="0.5" />
      <path d="M35 50 Q40 55 45 50" stroke="#15756b" strokeWidth="2" fill="none" strokeLinecap="round" />
      {arrows[direction] && (
        <path d={arrows[direction]} stroke="#15756b" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

function EnrollWizard({ userId, onDone, onCancel }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [step, setStep] = useState(0);
  // phase: ready | countdown | success | retry | done
  const [phase, setPhase] = useState('ready');
  const [count, setCount] = useState(3);
  const [stepError, setStepError] = useState(null);
  const [cameraError, setCameraError] = useState(null);

  // Start camera on mount
  useEffect(() => {
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { width: 480, height: 480, facingMode: 'user' },
        });
        streamRef.current = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      } catch {
        setCameraError('Camera access denied. Please allow camera access in your browser.');
      }
    })();
    return () => { if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop()); };
  }, []);

  // Countdown tick
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (count === 0) { doCapture(); return; }
    const t = setTimeout(() => setCount(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, count]);

  const startStep = () => {
    setStepError(null);
    setCount(3);
    setPhase('countdown');
  };

  const doCapture = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.9));

    try {
      const fd = new FormData();
      fd.append('file', blob, 'face.jpg');
      await faceService.enrollForUser(userId, fd);
      setPhase('success');
      setTimeout(() => {
        if (step < ENROLL_STEPS.length - 1) {
          setStep(s => s + 1);
          setPhase('ready');
        } else {
          setPhase('done');
          setTimeout(onDone, 1500);
        }
      }, 1200);
    } catch (e) {
      setStepError(e.response?.data?.detail || 'No face detected — please try again');
      setPhase('retry');
    }
  };

  const current = ENROLL_STEPS[step];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-[#f4f2ec] w-full max-w-2xl rounded-2xl shadow-2xl border border-border overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div>
            <h2 className="text-lg font-bold text-ink">Face enrollment wizard</h2>
            <p className="text-xs text-muted mt-0.5">Capture 5 angles for best recognition accuracy</p>
          </div>
          <button onClick={onCancel} className="text-muted hover:text-ink text-xl leading-none">✕</button>
        </div>

        {/* Step dots */}
        <div className="flex items-center justify-center gap-3 px-6 py-3 border-b border-border">
          {ENROLL_STEPS.map((s, i) => (
            <div
              key={s.id}
              className={`flex items-center justify-center rounded-full transition-all duration-300 ${
                i < step
                  ? 'w-7 h-7 bg-[#15756b]'
                  : i === step
                  ? 'w-9 h-9 bg-[#15756b] ring-4 ring-[#15756b]/20'
                  : 'w-7 h-7 bg-border'
              }`}
            >
              {i < step  && <span className="text-white text-xs">✓</span>}
              {i === step && <span className="text-white text-xs font-bold">{i + 1}</span>}
            </div>
          ))}
        </div>

        {cameraError ? (
          <div className="p-10 text-center text-red-600 text-sm">{cameraError}</div>
        ) : (
          <div className="flex">
            {/* Camera side */}
            <div className="relative w-64 h-64 bg-black flex-shrink-0 overflow-hidden">
              <video
                ref={videoRef}
                autoPlay muted playsInline
                className="absolute inset-0 w-full h-full object-cover"
                style={{ transform: 'scaleX(-1)' }}
              />
              <canvas ref={canvasRef} className="hidden" />

              {/* Countdown overlay */}
              {phase === 'countdown' && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                  <span className="text-7xl font-bold text-white drop-shadow-lg tabular-nums">
                    {count > 0 ? count : '📸'}
                  </span>
                </div>
              )}

              {/* Success flash */}
              {phase === 'success' && (
                <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
                  <span className="text-5xl">✓</span>
                </div>
              )}

              {/* Done overlay */}
              {phase === 'done' && (
                <div className="absolute inset-0 bg-[#15756b]/80 flex items-center justify-center">
                  <span className="text-5xl text-white">✓</span>
                </div>
              )}
            </div>

            {/* Guide side */}
            <div className="flex-1 p-6 flex flex-col items-center justify-center text-center">
              {phase === 'done' ? (
                <>
                  <HeadGuide direction="front" />
                  <div className="mt-4 text-lg font-bold text-[#15756b]">Enrollment complete!</div>
                  <div className="text-sm text-muted mt-1">All 5 angles captured successfully</div>
                </>
              ) : (
                <>
                  <HeadGuide direction={current.id} />
                  <div className="text-sm font-semibold text-ink mt-3">
                    Step {step + 1} of {ENROLL_STEPS.length} — {current.title}
                  </div>
                  <div className="text-sm text-muted mt-1 leading-relaxed">{current.instruction}</div>

                  {stepError && (
                    <div className="mt-3 text-xs text-red-700 bg-red-50 px-3 py-2 rounded-lg w-full text-left">
                      {stepError}
                    </div>
                  )}

                  <div className="mt-5 w-full">
                    {(phase === 'ready' || phase === 'retry') && (
                      <Btn onClick={startStep} className="w-full">
                        {phase === 'retry' ? 'Try again →' : "I'm ready →"}
                      </Btn>
                    )}
                    {phase === 'countdown' && (
                      <p className="text-sm text-muted">Hold still… capturing in {count}s</p>
                    )}
                    {phase === 'success' && (
                      <p className="text-sm font-medium text-[#15756b]">✓ Captured! Moving to next step…</p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Main Employees page ───────────────────────────── */

export default function Employees() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    userService.list({ limit: 100 }).then(r => {
      setUsers(r.data?.items || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selected) return;
    const today = new Date().toISOString().split('T')[0];
    Promise.all([
      attendanceService.getHistory({ user_id: selected.id, limit: 30 }),
      faceService.getEncodings(selected.id),
      scheduleService.get(selected.id).catch(() => ({ data: null })),
    ]).then(([att, enc, sched]) => {
      const records = att.data?.items || [];
      const present = records.filter(r => r.status === 'PRESENT').length;
      const rate = records.length > 0 ? Math.round((present / records.length) * 100) : 0;
      setDetail({
        attendanceRate: rate,
        encodings: enc.data?.items || [],
        schedule: sched.data,
        todayStatus: records.find(r => r.date === today)?.status || null,
      });
    });
  }, [selected]);

  const filtered = users.filter(u =>
    !search ||
    u.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-8 flex gap-6 h-full min-h-0">
      {/* Employee list */}
      <Card className="w-80 shrink-0 flex flex-col overflow-hidden">
        <div className="p-4 border-b border-border">
          <PageHeader title="Employees" />
          <Input
            type="search"
            placeholder="Search by name or email…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="mt-2"
          />
        </div>
        <div className="flex-1 overflow-y-auto divide-y divide-border">
          {loading && <div className="p-4 text-sm text-muted">Loading…</div>}
          {filtered.map(u => (
            <EmployeeRow
              key={u.id}
              user={u}
              isSelected={selected?.id === u.id}
              onClick={() => { setSelected(u); setDetail(null); }}
            />
          ))}
        </div>
      </Card>

      {/* Detail panel */}
      <div className="flex-1 min-w-0">
        {!selected ? (
          <div className="h-full flex items-center justify-center text-muted text-sm">
            Select an employee to view details
          </div>
        ) : (
          <EmployeeDetail
            user={selected}
            detail={detail}
            onScheduleUpdate={s => setDetail(d => ({ ...d, schedule: s }))}
          />
        )}
      </div>
    </div>
  );
}

function EmployeeRow({ user, isSelected, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[#f4f2ec] transition-colors ${
        isSelected ? 'bg-teal-tint border-l-2 border-l-[#15756b]' : ''
      }`}
    >
      <MonogramAvatar name={user.full_name} size="sm" />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-ink truncate">{user.full_name}</div>
        <div className="text-xs text-muted truncate">{user.department}</div>
      </div>
    </button>
  );
}

function EmployeeDetail({ user, detail, onScheduleUpdate }) {
  const [editSchedule, setEditSchedule] = useState(false);
  const [schedStart, setSchedStart] = useState('');
  const [schedEnd, setSchedEnd] = useState('');
  const [encodings, setEncodings] = useState(null);
  const [wizardOpen, setWizardOpen] = useState(false);

  useEffect(() => {
    if (detail?.schedule) {
      setSchedStart(detail.schedule.start_time || '');
      setSchedEnd(detail.schedule.end_time || '');
    }
    if (detail?.encodings) setEncodings(detail.encodings);
  }, [detail]);

  const saveSchedule = async () => {
    const r = await scheduleService.update(user.id, {
      start_time: schedStart || null,
      end_time: schedEnd || null,
    });
    onScheduleUpdate(r.data);
    setEditSchedule(false);
  };

  const handleDeleteEncoding = async (encId) => {
    try {
      await faceService.deleteEncoding(encId);
      setEncodings(prev => prev.filter(e => e.id !== encId));
    } catch { /* ignore */ }
  };

  const eff = detail?.schedule;

  return (
    <div className="space-y-5">
      {/* Header card */}
      <Card className="p-6 bg-[#0d2b27] border-none">
        <div className="flex items-center gap-5">
          <MonogramAvatar name={user.full_name} size="xl" />
          <div>
            <h2 className="text-2xl font-bold text-white">{user.full_name}</h2>
            <div className="text-[#46d6b4] text-sm mt-0.5">
              {user.department} · <span className="font-mono text-xs text-[#46d6b4]/70">{user.id?.slice(0, 8).toUpperCase()}</span>
            </div>
            <div className="text-white/60 text-sm mt-1 font-mono">{user.email}</div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Schedule */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-ink text-sm">Work schedule</h3>
            <Btn size="sm" variant="ghost" onClick={() => setEditSchedule(!editSchedule)}>
              {editSchedule ? 'Cancel' : 'Edit'}
            </Btn>
          </div>
          {editSchedule ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <label className="text-xs text-muted w-16">Start</label>
                <input
                  type="time" value={schedStart}
                  onChange={e => setSchedStart(e.target.value)}
                  className="flex-1 px-2 py-1.5 border border-border rounded-lg text-sm font-mono"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs text-muted w-16">End</label>
                <input
                  type="time" value={schedEnd}
                  onChange={e => setSchedEnd(e.target.value)}
                  className="flex-1 px-2 py-1.5 border border-border rounded-lg text-sm font-mono"
                />
              </div>
              <Btn size="sm" onClick={saveSchedule} className="w-full mt-1">Save schedule</Btn>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="text-2xl font-mono font-medium text-ink">
                {eff?.effective_start || '09:00'} → {eff?.effective_end || '14:00'}
              </div>
              {(eff?.start_time || eff?.end_time) && (
                <span className="text-xs bg-teal-tint text-[#15756b] px-2 py-0.5 rounded-full">Custom</span>
              )}
            </div>
          )}
        </Card>

        {/* Attendance rate */}
        <Card className="p-5">
          <h3 className="font-semibold text-ink text-sm mb-3">Attendance (last 30 records)</h3>
          {detail == null ? (
            <div className="text-sm text-muted">Loading…</div>
          ) : (
            <div>
              <div className="text-3xl font-bold text-ink tabular-nums">{detail.attendanceRate}%</div>
              <div className="mt-2 h-2 bg-border rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#15756b] transition-all"
                  style={{ width: `${detail.attendanceRate}%` }}
                />
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Face enrollment */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-ink text-sm">
            Face enrollment
            <span className="ml-2 font-mono text-xs text-faint">
              {encodings?.length ?? detail?.encodings?.length ?? 0} angle{((encodings?.length ?? detail?.encodings?.length ?? 0) !== 1) ? 's' : ''} stored
            </span>
          </h3>
          <Btn size="sm" onClick={() => setWizardOpen(true)}>
            + Enroll face
          </Btn>
        </div>

        <div className="flex flex-wrap gap-3">
          {(encodings || detail?.encodings || []).map((enc, i) => (
            <div
              key={enc.id || i}
              className="relative group w-14 h-14 rounded-xl border border-border bg-teal-tint flex items-center justify-center"
            >
              <span className="text-[#15756b] font-bold text-lg">{i + 1}</span>
              <button
                onClick={() => handleDeleteEncoding(enc.id)}
                className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full text-xs items-center justify-center hidden group-hover:flex leading-none"
              >
                ×
              </button>
            </div>
          ))}
          {(encodings || detail?.encodings || []).length === 0 && (
            <p className="text-sm text-muted">No face data yet. Click "Enroll face" to start.</p>
          )}
        </div>

        <p className="text-xs text-faint mt-3">
          5 angles recommended (front, left, right, up, down) for best accuracy
        </p>
      </Card>

      {/* Enrollment wizard modal */}
      {wizardOpen && (
        <EnrollWizard
          userId={user.id}
          onDone={async () => {
            setWizardOpen(false);
            const updated = await faceService.getEncodings(user.id);
            setEncodings(updated.data?.items || []);
          }}
          onCancel={() => setWizardOpen(false)}
        />
      )}
    </div>
  );
}
