import { beforeEach, describe, expect, it } from 'vitest';

import { captureHandoffFromUrl, clearHandoff, handoffFor, parseHandoff, readHandoff } from './handoff';

const token = (claims: Record<string, unknown> = {}, seconds = 3600) => {
  const body = btoa(JSON.stringify({ aud: 'clinician-agent', pid: 'p1', aid: 'a1', sub: 'u1', exp: Math.floor(Date.now() / 1000) + seconds, ...claims }))
    .replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `e30.${body}.signature`;
};
const visit = (hash: string) => window.history.replaceState(null, '', `/firstAssessment/p1/a1?x=1${hash}`);

describe('reading a dashboard handoff token', () => {
  it('reads the patient, appointment and expiry', () => {
    const handoff = parseHandoff(token())!;
    expect(handoff).toMatchObject({ patientId: 'p1', appointmentId: 'a1' });
    expect(handoff.expiresAt).toBeGreaterThan(Date.now());
  });
  it('refuses a token that is not for the agent or lacks what is needed', () => {
    for (const bad of [token({ aud: 'someone-else' }), token({ pid: undefined }), token({ aid: '' }), token({ exp: undefined }), 'abc', 'a.b.c', '', 'a.!!.c']) {
      expect(parseHandoff(bad)).toBeNull();
    }
  });
});

describe('capturing the token from the address', () => {
  beforeEach(() => { sessionStorage.clear(); visit(''); });

  it('keeps the token for this tab and takes it off the address, leaving the rest of the address alone', () => {
    const value = token();
    visit(`#t=${encodeURIComponent(value)}`);
    captureHandoffFromUrl();
    expect(window.location.hash).toBe('');
    expect(window.location.pathname + window.location.search).toBe('/firstAssessment/p1/a1?x=1');
    expect(readHandoff()?.token).toBe(value);
  });
  it('removes a token it cannot use from the address, without keeping it', () => {
    visit('#t=garbage');
    captureHandoffFromUrl();
    expect(window.location.hash).toBe('');
    expect(readHandoff()).toBeNull();
  });
  it('leaves other fragments alone', () => {
    visit('#section-2');
    captureHandoffFromUrl();
    expect(window.location.hash).toBe('#section-2');
  });
  it('does nothing when there is no fragment', () => {
    captureHandoffFromUrl();
    expect(readHandoff()).toBeNull();
  });
  it('keeps the token in this tab only, not in storage that other tabs share', () => {
    visit(`#t=${token()}`);
    captureHandoffFromUrl();
    expect(sessionStorage.length).toBe(1);
    expect(localStorage.getItem('clinician-agent-handoff')).toBeNull();
  });
});

describe('which visit a handoff is for', () => {
  beforeEach(() => { sessionStorage.clear(); visit(''); });
  const store = (value: string) => { visit(`#t=${value}`); captureHandoffFromUrl(); };

  it('is for exactly its own patient and appointment', () => {
    store(token());
    expect(handoffFor('p1', 'a1')).not.toBeNull();
    expect(handoffFor('p2', 'a1')).toBeNull();
    expect(handoffFor('p1', 'a2')).toBeNull();
    expect(handoffFor(undefined, 'a1')).toBeNull();
    expect(handoffFor('p1', '')).toBeNull();
  });
  it('stops being usable when it expires', () => {
    store(token({}, -5));
    expect(handoffFor('p1', 'a1')).toBeNull();
  });
  it('can be cleared', () => {
    store(token());
    clearHandoff();
    expect(handoffFor('p1', 'a1')).toBeNull();
  });
  it('survives a damaged store without crashing', () => {
    sessionStorage.setItem('clinician-agent-handoff', '{not json');
    expect(readHandoff()).toBeNull();
    expect(handoffFor('p1', 'a1')).toBeNull();
  });
});
