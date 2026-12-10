import { tokenExpiry } from './jwt';

const KEY = 'clinician-agent-handoff';
const AUDIENCE = 'clinician-agent';

/**
 * What a dashboard handoff token says. The browser cannot check the token's signature and does not try:
 * it only reads the claims to know which patient and appointment the token is for. The agent backend does
 * the real check on every connection, so a made-up token here gets nobody any further.
 */
export type Handoff = { token: string; patientId: string; appointmentId: string; expiresAt: number };

export function parseHandoff(token: string): Handoff | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    const audience = payload?.aud;
    const named = audience === AUDIENCE || (Array.isArray(audience) && audience.includes(AUDIENCE));
    const expiresAt = tokenExpiry(token);
    if (!named || typeof payload.pid !== 'string' || typeof payload.aid !== 'string' || !payload.pid || !payload.aid || expiresAt === null) return null;
    return { token, patientId: payload.pid, appointmentId: payload.aid, expiresAt };
  } catch {
    return null;
  }
}

/**
 * Takes the token the dashboard put after the "#" of the address, keeps it for this tab only, and removes it
 * from the address bar so it is not copied, bookmarked or shared by accident. Run once, before the app draws.
 */
export function captureHandoffFromUrl(): void {
  const { hash, pathname, search } = window.location;
  if (!hash) return;
  const token = new URLSearchParams(hash.replace(/^#/, '')).get('t');
  if (token === null) return;
  const handoff = parseHandoff(token);
  if (handoff) sessionStorage.setItem(KEY, JSON.stringify(handoff));
  window.history.replaceState(window.history.state, '', pathname + search);
}

export function readHandoff(): Handoff | null {
  try {
    const stored = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    return stored?.token ? parseHandoff(stored.token) : null;
  } catch {
    return null;
  }
}

/** The handoff for exactly this patient and appointment, while it has not expired. */
export function handoffFor(patientId: string | undefined, appointmentId: string | undefined): Handoff | null {
  const handoff = readHandoff();
  if (!handoff || !patientId || !appointmentId) return null;
  if (handoff.patientId !== patientId || handoff.appointmentId !== appointmentId) return null;
  return handoff.expiresAt > Date.now() ? handoff : null;
}

export function clearHandoff(): void {
  sessionStorage.removeItem(KEY);
}
