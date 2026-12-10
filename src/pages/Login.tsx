import React from 'react';

import { login } from '@/auth/auth-api';
import { writeSession } from '@/auth/session';

/** Sign in with the dashboard email and password. Nothing else on the home page is reachable before this. */
const Login: React.FC<{ notice?: string }> = ({ notice }) => {
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      writeSession(await login(email, password));
    } catch (failure: any) {
      setError(failure?.message || 'Could not sign in. Try again.');
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-stance-steel px-6">
      <div className="mb-8 flex items-center gap-3">
        <img src="/logo-white.png" alt="Stance Health" className="h-8 w-auto" />
        <div className="h-5 w-px bg-white/15" />
        <span className="font-display text-sm font-bold text-white/70">Clinician Agent</span>
      </div>
      <form onSubmit={submit} className="w-full max-w-sm space-y-4" aria-label="Sign in">
        <h1 className="font-display text-xl font-bold text-white">Sign in</h1>
        <p className="text-sm text-white/60">Use the same email and password as the dashboard.</p>
        {notice && <p className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/70">{notice}</p>}
        <label className="block text-sm text-white/80">
          Email
          <input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1 h-11 w-full rounded-lg border border-white/15 bg-white/10 px-3 text-white placeholder:text-white/30 focus:border-stance-neon focus:outline-none"
          />
        </label>
        <label className="block text-sm text-white/80">
          Password
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1 h-11 w-full rounded-lg border border-white/15 bg-white/10 px-3 text-white placeholder:text-white/30 focus:border-stance-neon focus:outline-none"
          />
        </label>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="h-11 w-full rounded-lg bg-stance-neon font-bold text-stance-steel transition-opacity disabled:opacity-60"
        >
          {busy ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </div>
  );
};

export default Login;
