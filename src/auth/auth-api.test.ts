import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { login, refreshAccessToken } from './auth-api';

const reply = (body: unknown, ok = true) => vi.fn().mockResolvedValue({ ok, json: async () => body });

describe('login', () => {
  beforeEach(() => vi.stubGlobal('fetch', reply({})));
  afterEach(() => vi.unstubAllGlobals());

  const accepted = (userType: string) => reply({ data: { login: { token: 't', refreshToken: 'r', user: { _id: 'u1', email: 'dr@stance.health', userType } } } });

  it('signs a clinician in and keeps the tokens and who they are', async () => {
    vi.stubGlobal('fetch', accepted('CONSULTANT'));
    expect(await login(' dr@stance.health ', 'pw')).toEqual({ token: 't', refreshToken: 'r', user: { _id: 'u1', email: 'dr@stance.health', userType: 'CONSULTANT' } });
    const body = JSON.parse((fetch as any).mock.calls[0][1].body);
    expect(body.variables.input).toEqual({ email: 'dr@stance.health', password: 'pw' });
  });
  it.each(['STAFF', 'ADMIN', 'CENTER_HEAD'])('lets a %s in', async (type) => {
    vi.stubGlobal('fetch', accepted(type));
    await expect(login('a@b.c', 'pw')).resolves.toMatchObject({ user: { userType: type } });
  });
  it.each(['PATIENT', 'EXTERNAL'])('refuses a %s account', async (type) => {
    vi.stubGlobal('fetch', accepted(type));
    await expect(login('a@b.c', 'pw')).rejects.toThrow('cannot use the Clinician Agent');
  });
  it('says the same thing for a wrong password and an unknown email', async () => {
    vi.stubGlobal('fetch', reply({ errors: [{ message: 'Invalid password' }] }));
    await expect(login('a@b.c', 'bad')).rejects.toThrow('Incorrect email or password.');
    vi.stubGlobal('fetch', reply({ errors: [{ message: 'User not found' }] }));
    await expect(login('nobody@b.c', 'bad')).rejects.toThrow('Incorrect email or password.');
  });
  it('says so when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(login('a@b.c', 'pw')).rejects.toThrow('Could not reach the server');
  });
});

describe('refreshAccessToken', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('returns the new token, or null when it can no longer be renewed', async () => {
    vi.stubGlobal('fetch', reply({ data: { refreshToken: 'new' } }));
    expect(await refreshAccessToken('r')).toBe('new');
    vi.stubGlobal('fetch', reply({ errors: [{ message: 'expired' }] }));
    expect(await refreshAccessToken('r')).toBeNull();
  });
});
