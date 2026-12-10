import { isTokenValid } from './jwt';

const KEY = 'clinician-agent-session';
const EVENT = 'clinician-agent-session-changed';

export type AgentSession = {
  token: string;
  refreshToken: string;
  user: { _id: string; email: string; userType: string };
};

/** Who may use the Clinician Agent. Patients and external accounts may not. */
export const ALLOWED_USER_TYPES = ['CONSULTANT', 'STAFF', 'ADMIN', 'CENTER_HEAD'];

// useSyncExternalStore needs the same object back until the stored value changes.
let cachedRaw: string | null = null;
let cachedSession: AgentSession | null = null;

export function readSession(): AgentSession | null {
  const raw = localStorage.getItem(KEY);
  if (raw === cachedRaw) return cachedSession;
  cachedRaw = raw;
  try {
    const parsed = raw ? JSON.parse(raw) : null;
    cachedSession = parsed?.token && parsed?.user?._id ? (parsed as AgentSession) : null;
  } catch {
    cachedSession = null;
  }
  return cachedSession;
}

export function writeSession(session: AgentSession): void {
  localStorage.setItem(KEY, JSON.stringify(session));
  window.dispatchEvent(new Event(EVENT));
}

export function clearSession(): void {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeToSession(callback: () => void): () => void {
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

/** A session can be used while its token is valid, or can be renewed with its refresh token. */
export function sessionIsUsable(session: AgentSession | null): session is AgentSession {
  return !!session && (isTokenValid(session.token) || !!session.refreshToken);
}
