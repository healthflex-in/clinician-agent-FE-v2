import React from 'react';
import { ClipboardCheck } from 'lucide-react';

type PageHeaderProps = {
  patientName?: string;
  isConnected: boolean;
};

/** The slim navy bar: logo, who this is for, and whether the connection is live. */
export const PageHeader: React.FC<PageHeaderProps> = ({ patientName, isConnected }) => {
  const initial = (patientName || '?').trim().charAt(0).toUpperCase();
  return (
    <header className="relative z-0 bg-stance-steel pb-3">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 pt-3 sm:px-5">
        <img src="/logo-white.png" alt="Stance Health" className="h-6 w-auto sm:h-7" />
        <div className="h-5 w-px bg-white/15" aria-hidden="true" />
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/60">Clinician Agent</span>
        <div className="ml-auto flex min-w-0 items-center gap-2.5">
          <div className="min-w-0 max-w-[7.5rem] text-right leading-tight sm:max-w-none">
            <span className="block text-[9px] font-semibold uppercase tracking-[0.18em] text-white/40">Patient</span>
            <span className="block truncate text-sm font-semibold text-white/85">{patientName || 'Unknown'}</span>
          </div>
          <span
            role="status"
            aria-label={isConnected ? 'Connected' : 'Connecting'}
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${isConnected ? 'bg-stance-neon' : 'animate-pulse bg-yellow-400'}`}
          />
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-white ring-1 ring-white/20"
          >
            {initial}
          </span>
        </div>
      </div>
    </header>
  );
};

/** The form's title, shown on the panel under the bar. */
export const FormTitle: React.FC<{ title: string }> = ({ title }) => (
  <div className="mx-auto flex w-full max-w-3xl items-center gap-2.5 px-4 pt-3 sm:px-5">
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stance-neon/80 ring-4 ring-stance-neon/30">
      <ClipboardCheck className="h-4 w-4 text-stance-steel" aria-hidden="true" />
    </span>
    <h1 className="font-display text-[15px] font-medium tracking-tight text-stance-steel sm:text-base">{title}</h1>
  </div>
);

export default PageHeader;
