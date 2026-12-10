import React from 'react';

import { readSession, sessionIsUsable, subscribeToSession, type AgentSession } from './session';

/** The signed-in clinician, or null. Updates when they sign in or out, in this tab or another. */
export function useSession(): AgentSession | null {
  const session = React.useSyncExternalStore(subscribeToSession, readSession, () => null);
  return sessionIsUsable(session) ? session : null;
}
