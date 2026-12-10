import { beforeEach, describe, expect, it } from 'vitest';

import { captureHandoffFromUrl } from './handoff';
import { accessTokenFor } from './proof';
import { clearSession, writeSession } from './session';
import { fakeJwt } from './test-helpers';

const handoff = (patient: string, appointment: string) => {
  const body = btoa(JSON.stringify({ aud: 'clinician-agent', pid: patient, aid: appointment, exp: Math.floor(Date.now() / 1000) + 3600 }))
    .replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const value = `e30.${body}.signature`;
  window.history.replaceState(null, '', `/f/${patient}/${appointment}#t=${value}`);
  captureHandoffFromUrl();
  return value;
};

describe('which token the agent backend is shown', () => {
  beforeEach(() => { sessionStorage.clear(); localStorage.clear(); clearSession(); });

  it('is the dashboard link for exactly this visit', async () => {
    const value = handoff('p1', 'a1');
    expect(await accessTokenFor('p1', 'a1')).toBe(value);
  });
  it('is the login when there is no link for this visit', async () => {
    handoff('p1', 'a1');
    const login = fakeJwt(3600);
    writeSession({ token: login, refreshToken: 'r', user: { _id: 'u', email: 'e', userType: 'CONSULTANT' } });
    expect(await accessTokenFor('p2', 'a9')).toBe(login);
  });
  it('prefers the link tied to this visit over a login', async () => {
    const value = handoff('p1', 'a1');
    writeSession({ token: fakeJwt(3600), refreshToken: 'r', user: { _id: 'u', email: 'e', userType: 'CONSULTANT' } });
    expect(await accessTokenFor('p1', 'a1')).toBe(value);
  });
  it('is nothing when there is neither', async () => {
    expect(await accessTokenFor('p1', 'a1')).toBeNull();
  });
});
