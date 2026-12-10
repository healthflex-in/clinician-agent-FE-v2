import { describe, expect, it } from 'vitest';

import { isTokenValid, tokenExpiry } from './jwt';
import { fakeJwt } from './test-helpers';

describe('jwt expiry', () => {
  it('reads the expiry', () => {
    const expiry = tokenExpiry(fakeJwt(3600))!;
    expect(expiry).toBeGreaterThan(Date.now() + 3_500_000);
  });
  it('accepts a token that has not expired and rejects one that has', () => {
    expect(isTokenValid(fakeJwt(3600))).toBe(true);
    expect(isTokenValid(fakeJwt(-10))).toBe(false);
  });
  it('treats a token about to expire as not valid when a margin is asked for', () => {
    expect(isTokenValid(fakeJwt(30), 60_000)).toBe(false);
    expect(isTokenValid(fakeJwt(300), 60_000)).toBe(true);
  });
  it('rejects anything it cannot read', () => {
    for (const bad of [null, undefined, '', 'abc', 'a.b.c', 'a.!!.c']) expect(isTokenValid(bad as any)).toBe(false);
  });
});
