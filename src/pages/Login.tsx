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
    <div className="login-page flex min-h-[100dvh] flex-col items-center justify-center px-6">
      <div className="mb-10 flex flex-col items-center gap-2">
        <img src="/logo-white.png" alt="Stance Health" className="h-16 w-auto sm:h-20" />
        <span className="font-display text-3xl font-bold tracking-tight text-[#F5F7FF]/80 sm:text-4xl">Clinician Agent</span>
      </div>
      <form onSubmit={submit} className="w-full max-w-sm space-y-4" aria-label="Sign in">
        <h1 className="font-display text-2xl font-bold text-[#F5F7FF]">Sign in</h1>
        <p className="text-sm text-[#F5F7FF]/60">Use the same email and password as the dashboard.</p>
        {notice && <p className="rounded-lg border border-[#405475] bg-[#192B4B] px-3 py-2 text-sm text-[#F5F7FF]/70">{notice}</p>}
        <label className="block text-sm text-[#F5F7FF]/80">
          Email
          <input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1 h-11 w-full rounded-lg border border-[#405475] bg-[#192B4B] px-3 text-[#F5F7FF] placeholder:text-[#F5F7FF]/30 focus:border-[#D8FF55] focus:outline-none"
          />
        </label>
        <label className="block text-sm text-[#F5F7FF]/80">
          Password
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1 h-11 w-full rounded-lg border border-[#405475] bg-[#192B4B] px-3 text-[#F5F7FF] placeholder:text-[#F5F7FF]/30 focus:border-[#D8FF55] focus:outline-none"
          />
        </label>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="h-11 w-full rounded-lg bg-[#D8FF55] font-bold text-[#06132D] transition-opacity disabled:opacity-60"
        >
          {busy ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </div>
  );
};

export default Login;
