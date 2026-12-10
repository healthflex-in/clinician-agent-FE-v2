import React from 'react';

import { clearHandoff } from './handoff';

/** Shown when the server refuses, or ends, access to a form. Nothing the clinician typed is lost: it stays on this device. */
export const AccessEnded: React.FC = () => {
  const signIn = () => {
    clearHandoff();
    window.location.assign('/');
  };
  return (
    <div role="alert" className="flex min-h-[100dvh] flex-col items-center justify-center bg-stance-steel px-6 text-center">
      <h1 className="font-display text-xl font-bold text-white">Access to this form has ended</h1>
      <p className="mt-3 max-w-sm text-sm text-white/60">
        Open it again from the dashboard, or sign in. Anything you already typed is kept on this device.
      </p>
      <div className="mt-6 flex gap-3">
        <button type="button" onClick={signIn} className="h-11 rounded-lg bg-stance-neon px-5 font-bold text-stance-steel">
          Sign in
        </button>
        <button type="button" onClick={() => window.location.reload()} className="h-11 rounded-lg border border-white/15 px-5 text-sm font-medium text-white/70">
          Try again
        </button>
      </div>
    </div>
  );
};
