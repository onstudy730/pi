import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/overview');
    } catch (err) {
      const detail = err.response?.data?.detail;
      const msg = Array.isArray(detail) ? detail[0]?.msg : detail;
      setError(msg || 'Login failed. Check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const fill = (e, p) => { setEmail(e); setPassword(p); };

  return (
    <div>
      <div className="mb-8">
        <div className="w-10 h-10 rounded-[10px] bg-teal flex items-center justify-center mb-4">
          <span className="text-white font-bold text-base">F</span>
        </div>
        <h1 className="text-2xl font-bold text-ink">Sign in to FaceAttend</h1>
        <p className="text-sm text-muted mt-1">HR · Roster</p>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 rounded-ctrl bg-danger-tint text-danger-text text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="text-xs font-semibold text-muted block mb-1.5">Email</label>
          <input
            type="email" value={email} onChange={e => setEmail(e.target.value)}
            placeholder="you@company.com" required autoComplete="email"
            className="w-full px-3 py-2.5 rounded-ctrl border border-border bg-card text-sm text-ink placeholder:text-faint"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-muted block mb-1.5">Password</label>
          <input
            type="password" value={password} onChange={e => setPassword(e.target.value)}
            placeholder="••••••••" required autoComplete="current-password"
            className="w-full px-3 py-2.5 rounded-ctrl border border-border bg-card text-sm text-ink placeholder:text-faint"
          />
        </div>
        <button
          type="submit" disabled={loading}
          className="w-full py-2.5 rounded-ctrl bg-teal text-white font-semibold text-sm hover:bg-teal/90 disabled:opacity-60 transition-colors"
        >
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-border">
        <p className="text-xs text-faint text-center mb-3">Demo accounts</p>
        <div className="space-y-1.5">
          {[
            ['admin@faceattend.com', 'Admin@1234!', 'Admin — Rania Mansour'],
            ['sarah.chen@faceattend.com', 'Employee@1234!', 'Employee — Sarah Chen'],
          ].map(([e, p, label]) => (
            <button
              key={e}
              type="button"
              onClick={() => fill(e, p)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-ctrl border border-border hover:border-teal hover:bg-teal-tint text-left transition-colors group"
            >
              <span className="text-xs font-medium text-ink">{label}</span>
              <span className="font-mono text-[10px] text-faint group-hover:text-teal">{e}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Login;
