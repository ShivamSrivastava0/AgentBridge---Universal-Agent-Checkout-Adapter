'use client';

import { motion } from 'motion/react';
import { Eye, LogIn, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { request, ApiError } from '@/lib/api';

const DEMO = [
  { email: 'owner@northstar.demo', label: 'Store owner', help: 'Full access: approve, reject, edit', icon: ShieldCheck },
  { email: 'analyst@northstar.demo', label: 'Risk analyst', help: 'Read-only: can look, cannot change', icon: Eye },
];

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const signIn = async (e?: React.FormEvent, creds?: { email: string; password: string }) => {
    e?.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await request('/api/auth/login', { method: 'POST', body: JSON.stringify(creds ?? { email, password }) });
      const next = new URLSearchParams(window.location.search).get('next');
      window.location.href = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Sign-in failed');
      setBusy(false);
    }
  };

  return (
    <div className="shop">
      <motion.main className="shop-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div className="row">
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </span>
          <div>
            <b>AgentBridge</b>
            <div className="muted small">Merchant console · Northstar Essentials</div>
          </div>
        </div>
        <h1 className="login-title">Sign in</h1>
        <form className="form" onSubmit={signIn}>
          <label className="field">
            <span>Email</span>
            <input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className="field">
            <span>Password</span>
            <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          {err && <p className="text-bad small">{err}</p>}
          <button className="btn btn-primary btn-block" disabled={busy}>
            <LogIn size={16} /> {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <div className="field">
          <span className="muted small">Or try the demo store</span>
          <div className="choice-grid">
            {DEMO.map((d) => (
              <button key={d.email} type="button" className="choice" disabled={busy} onClick={() => signIn(undefined, { email: d.email, password: 'agentbridge-demo' })}>
                <d.icon size={18} />
                <b>{d.label}</b>
                <small>{d.help}</small>
              </button>
            ))}
          </div>
        </div>
      </motion.main>
    </div>
  );
}
