import React, { useEffect, useState, useRef } from 'react';
import { useFaceCamera } from '../hooks/useFaceCamera';
import { attendanceService } from '../services/attendanceService';
import { MonogramAvatar, Card, PageHeader, Btn } from '../components/ui/RosterUI';

export default function LiveCheckIn() {
  const {
    videoRef, canvasRef,
    result, setResult,
    loading, error, faceDetected,
    startCamera, stopCamera, capture, startDetection,
  } = useFaceCamera({ autoScan: true, scanIntervalMs: 3000 });

  const [cameraOn, setCameraOn] = useState(false);
  const [scanned, setScanned] = useState([]);
  const [actionResult, setActionResult] = useState(null);

  useEffect(() => {
    startCamera().then(() => {
      setCameraOn(true);
      startDetection();
    });
    return () => stopCamera();
  }, []);

  const handleCheckIn = async () => {
    if (!result?.user_id) return;
    try {
      const r = await attendanceService.checkIn(result.user_id, result.method || 'FACE');
      setActionResult({ type: 'in', data: r.data });
      setScanned(p => [{ user_name: result.user_name, action: 'IN', time: new Date() }, ...p.slice(0, 19)]);
    } catch (e) {
      setActionResult({ type: 'error', msg: e.response?.data?.detail || 'Check-in failed' });
    }
  };

  const handleCheckOut = async () => {
    if (!result?.user_id) return;
    try {
      const r = await attendanceService.checkOut(result.user_id);
      setActionResult({ type: 'out', data: r.data });
      setScanned(p => [{ user_name: result.user_name, action: 'OUT', time: new Date() }, ...p.slice(0, 19)]);
    } catch (e) {
      setActionResult({ type: 'error', msg: e.response?.data?.detail || 'Check-out failed' });
    }
  };

  const handleManualScan = async () => {
    setActionResult(null);
    await capture();
  };

  // Bracket corner colors based on face detection state
  const bracketColor = faceDetected ? 'border-[#15756b]' : 'border-white/30';
  const bracketAnim  = faceDetected ? 'animate-pulse' : '';

  return (
    <div className="p-8 space-y-6">
      <PageHeader title="Live check-in" subtitle="Face recognition attendance — auto-scanning every 3 seconds" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Camera panel */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="overflow-hidden relative bg-[#0d1117]" style={{ aspectRatio: '16/9' }}>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Face bracket overlay */}
            {cameraOn && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="relative w-48 h-52">
                  {[
                    'top-0 left-0 border-r-0 border-b-0 rounded-tl-[6px]',
                    'top-0 right-0 border-l-0 border-b-0 rounded-tr-[6px]',
                    'bottom-0 left-0 border-r-0 border-t-0 rounded-bl-[6px]',
                    'bottom-0 right-0 border-l-0 border-t-0 rounded-br-[6px]',
                  ].map((cls, i) => (
                    <div
                      key={i}
                      className={`absolute w-8 h-8 border-2 ${bracketColor} ${bracketAnim} ${cls}`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Auto-scan badge */}
            <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-black/60 text-xs text-white px-2.5 py-1 rounded-full">
              <span className={`w-2 h-2 rounded-full ${faceDetected ? 'bg-[#15756b] animate-pulse' : 'bg-white/40'}`} />
              {faceDetected ? 'Face detected' : 'Scanning…'}
            </div>

            {error && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="bg-black/70 text-white text-sm px-4 py-3 rounded-xl text-center max-w-xs">
                  {error}
                </div>
              </div>
            )}
          </Card>

          {/* Manual scan button */}
          <div className="flex justify-center">
            <button
              onClick={handleManualScan}
              disabled={loading || !cameraOn}
              className="px-8 py-3 rounded-lg bg-[#15756b] text-white font-semibold text-sm hover:bg-[#15756b]/90 disabled:opacity-50 transition-colors flex items-center gap-2"
            >
              {loading ? <><SpinIcon /> Scanning…</> : '⬤  Manual scan'}
            </button>
          </div>

          {/* Recognized result card */}
          {result?.recognized && (
            <Card className="p-5">
              <div className="flex items-center gap-4">
                <MonogramAvatar name={result.user_name || '?'} size="lg" />
                <div className="flex-1">
                  <div className="text-lg font-bold text-ink">{result.user_name}</div>
                  <div className="font-mono text-xs text-faint mt-0.5">
                    ID: {(result.user_id || '').slice(0, 8).toUpperCase()} · Match {((result.confidence || 0) * 100).toFixed(1)}%
                  </div>
                  <div className="mt-1 w-32 h-1.5 bg-border rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#15756b] rounded-full"
                      style={{ width: `${((result.confidence || 0) * 100).toFixed(0)}%` }}
                    />
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm text-ink">
                    {new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                  <button
                    onClick={() => { setResult(null); setActionResult(null); }}
                    className="text-xs text-faint hover:text-ink mt-1"
                  >
                    dismiss
                  </button>
                </div>
              </div>

              {actionResult && (
                <div className={`mt-3 px-3 py-2 rounded-lg text-sm font-medium ${
                  actionResult.type === 'error'
                    ? 'bg-red-50 text-red-700'
                    : 'bg-teal-tint text-[#15756b]'
                }`}>
                  {actionResult.type === 'in'  && `✓ Checked IN`}
                  {actionResult.type === 'out' && `✓ Checked OUT`}
                  {actionResult.type === 'error' && `✗ ${actionResult.msg}`}
                </div>
              )}

              <div className="flex gap-3 mt-4">
                <Btn onClick={handleCheckIn} className="flex-1" size="lg">Check in</Btn>
                <Btn onClick={handleCheckOut} variant="secondary" className="flex-1" size="lg">Check out</Btn>
              </div>
            </Card>
          )}

          {/* Not recognized message */}
          {result && !result.recognized && (
            <div className="text-center text-sm text-muted py-2">
              Face not recognised — make sure the employee is enrolled
            </div>
          )}
        </div>

        {/* Scanned today list */}
        <Card className="p-5 flex flex-col">
          <h3 className="font-semibold text-ink mb-4">
            Scanned today
            <span className="ml-2 font-mono text-xs text-faint">{scanned.length}</span>
          </h3>
          <div className="flex-1 overflow-y-auto space-y-2">
            {scanned.length === 0 && <p className="text-sm text-muted">No scans yet.</p>}
            {scanned.map((s, i) => (
              <div key={i} className="flex items-center gap-2 p-2 rounded-lg border border-border">
                <MonogramAvatar name={s.user_name || '?'} size="sm" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-ink truncate">{s.user_name}</div>
                  <div className="font-mono text-[10px] text-faint">
                    {s.time?.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
                <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${
                  s.action === 'IN' ? 'bg-teal-tint text-[#15756b]' : 'bg-border text-muted'
                }`}>{s.action}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function SpinIcon() {
  return (
    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}
