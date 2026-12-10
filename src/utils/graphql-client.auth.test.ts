import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeJwt } from '@/auth/test-helpers';
import { readSession, writeSession } from '@/auth/session';

import { graphqlRequest } from './graphql-client';

const reply = (body: unknown) => ({ ok: true, json: async () => body });
const user = { _id: 'u1', email: 'dr@stance.health', userType: 'CONSULTANT' };
const sentHeaders = (call = 0) => (fetch as any).mock.calls[call][1].headers as Record<string, string>;

describe('requests carry the signed-in clinician', () => {
  beforeEach(() => { localStorage.clear(); vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply({ data: { ok: true } }))); });
  afterEach(() => vi.unstubAllGlobals());

  it('sends the token when there is a session', async () => {
    const token = fakeJwt(3600);
    writeSession({ token, refreshToken: 'r', user });
    await graphqlRequest('{ ok }');
    expect(sentHeaders().Authorization).toBe(`Bearer ${token}`);
  });
  it('sends no token when nobody is signed in, as for a visit opened from the dashboard', async () => {
    await graphqlRequest('{ ok }');
    expect(sentHeaders().Authorization).toBeUndefined();
  });
  it('renews an expired token first, once for several requests at the same time', async () => {
    writeSession({ token: fakeJwt(-5), refreshToken: 'r', user });
    const fresh = fakeJwt(3600);
    (fetch as any).mockImplementation(async (_url: string, init: any) =>
      JSON.parse(init.body).query.includes('refreshToken') ? reply({ data: { refreshToken: fresh } }) : reply({ data: { ok: true } }));
    await Promise.all([graphqlRequest('{ a }'), graphqlRequest('{ b }'), graphqlRequest('{ c }')]);
    const calls = (fetch as any).mock.calls;
    expect(calls.filter((c: any[]) => JSON.parse(c[1].body).query.includes('refreshToken'))).toHaveLength(1);
    const requests = calls.filter((c: any[]) => !JSON.parse(c[1].body).query.includes('refreshToken'));
    expect(requests.every((c: any[]) => c[1].headers.Authorization === `Bearer ${fresh}`)).toBe(true);
    expect(readSession()?.token).toBe(fresh);
  });
  it('drops a session that can no longer be renewed', async () => {
    writeSession({ token: fakeJwt(-5), refreshToken: 'r', user });
    (fetch as any).mockImplementation(async (_url: string, init: any) =>
      JSON.parse(init.body).query.includes('refreshToken') ? reply({ errors: [{ message: 'expired' }] }) : reply({ data: { ok: true } }));
    await graphqlRequest('{ ok }');
    expect(readSession()).toBeNull();
  });
  it('signs out when the server rejects the session', async () => {
    writeSession({ token: fakeJwt(3600), refreshToken: 'r', user });
    (fetch as any).mockResolvedValue(reply({ errors: [{ message: 'Token expired' }] }));
    await expect(graphqlRequest('{ ok }')).rejects.toThrow('Token expired');
    expect(readSession()).toBeNull();
  });
  it('keeps the session when an unrelated error comes back', async () => {
    writeSession({ token: fakeJwt(3600), refreshToken: 'r', user });
    (fetch as any).mockResolvedValue(reply({ errors: [{ message: 'Report not found' }] }));
    await expect(graphqlRequest('{ ok }')).rejects.toThrow('Report not found');
    expect(readSession()).not.toBeNull();
  });
});
