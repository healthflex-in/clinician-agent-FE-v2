import { sessionAccessToken } from '@/utils/graphql-client';

import { handoffFor } from './handoff';

/**
 * The token to show the agent backend for this patient and appointment: the dashboard handoff when there is
 * one for exactly this visit, otherwise the signed-in clinician's login. Null when there is neither.
 */
export async function accessTokenFor(patientId: string | undefined, appointmentId: string | undefined): Promise<string | null> {
  const handoff = handoffFor(patientId, appointmentId);
  if (handoff) return handoff.token;
  return sessionAccessToken();
}
