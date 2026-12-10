import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom';

const fetchVisitType = vi.fn();
vi.mock('@/utils/api', () => ({ fetchVisitType: (...args: any[]) => fetchVisitType(...args) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
// The real form page loads reports and opens a microphone; only the form it was given matters here.
vi.mock('./form-page', () => ({
  default: () => {
    const { formKey } = useParams();
    return <div>form: {formKey}</div>;
  },
}));

import FormRoute from './form-route';
import { fakeJwt } from '@/auth/test-helpers';
import { clearSession, writeSession } from '@/auth/session';

const signIn = () => writeSession({ token: fakeJwt(3600), refreshToken: 'r', user: { _id: 'u1', email: 'dr@stance.health', userType: 'CONSULTANT' } });
const storeHandoff = (patient: string, appointment: string, seconds = 3600) => {
  const body = btoa(JSON.stringify({ aud: 'clinician-agent', pid: patient, aid: appointment, exp: Math.floor(Date.now() / 1000) + seconds }))
    .replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  sessionStorage.setItem('clinician-agent-handoff', JSON.stringify({ token: `e30.${body}.sig` }));
};

const open = (formKey: string) =>
  render(
    <MemoryRouter initialEntries={[`/${formKey}/patient1/appt1`]}>
      <Routes><Route path="/:formKey/:patientId/:appointmentId" element={<FormRoute />} /></Routes>
    </MemoryRouter>,
  );

describe('form route', () => {
  // These tests are about choosing the right form, so a clinician is signed in. Access itself is tested below.
  beforeEach(() => { fetchVisitType.mockReset(); localStorage.clear?.(); sessionStorage.clear(); signIn(); });

  it('redirects a First Assessment link for a follow-up visit to the follow-up form', async () => {
    fetchVisitType.mockResolvedValue('FOLLOW_UP');
    open('firstAssessment');
    expect(await screen.findByText('form: assessment')).toBeInTheDocument();
    expect(fetchVisitType).toHaveBeenCalledWith('appt1');
  });

  it('redirects a follow-up link for a first visit to the First Assessment', async () => {
    fetchVisitType.mockResolvedValue('FIRST_VISIT');
    open('assessment');
    expect(await screen.findByText('form: firstAssessment')).toBeInTheDocument();
  });

  it('opens the form directly when it matches the visit', async () => {
    fetchVisitType.mockResolvedValue('FIRST_VISIT');
    open('firstAssessment');
    expect(await screen.findByText('form: firstAssessment')).toBeInTheDocument();
  });

  it('shows nothing from the form until the visit type is known', async () => {
    fetchVisitType.mockReturnValue(new Promise(() => {}));
    open('firstAssessment');
    expect(await screen.findByRole('status')).toHaveTextContent('Checking the visit');
    expect(screen.queryByText(/form:/)).not.toBeInTheDocument();
  });

  it('uses the form in the address when the lookup fails or the visit type is unknown', async () => {
    fetchVisitType.mockRejectedValue(new Error('offline'));
    const first = open('firstAssessment');
    await waitFor(() => expect(screen.getByText('form: firstAssessment')).toBeInTheDocument());
    first.unmount();
    fetchVisitType.mockResolvedValue('PAYMENT');
    open('assessment');
    await waitFor(() => expect(screen.getByText('form: assessment')).toBeInTheDocument());
  });
});

describe('a form needs proof of access', () => {
  beforeEach(() => { fetchVisitType.mockReset(); fetchVisitType.mockResolvedValue('FIRST_VISIT'); localStorage.clear(); sessionStorage.clear(); clearSession(); });

  it('shows the login, and looks nothing up, for someone with neither a login nor a dashboard link', async () => {
    open('firstAssessment');
    expect(await screen.findByRole('form', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByText(/open it again from the dashboard/i)).toBeInTheDocument();
    expect(fetchVisitType).not.toHaveBeenCalled();
    expect(screen.queryByText(/form:/)).not.toBeInTheDocument();
  });

  it('opens for a clinician who came from the dashboard with a link for exactly this visit', async () => {
    storeHandoff('patient1', 'appt1');
    open('firstAssessment');
    expect(await screen.findByText('form: firstAssessment')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Sign in' })).not.toBeInTheDocument();
  });

  it.each([['another patient', 'patient2', 'appt1'], ['another appointment', 'patient1', 'appt2']])('does not open for a dashboard link for %s', async (_label, patient, appointment) => {
    storeHandoff(patient, appointment);
    open('firstAssessment');
    expect(await screen.findByRole('form', { name: 'Sign in' })).toBeInTheDocument();
    expect(fetchVisitType).not.toHaveBeenCalled();
  });

  it('does not open for a dashboard link that has expired', async () => {
    storeHandoff('patient1', 'appt1', -60);
    open('firstAssessment');
    expect(await screen.findByRole('form', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('opens for a clinician who signed in on the home page, whichever visit they chose', async () => {
    signIn();
    open('firstAssessment');
    expect(await screen.findByText('form: firstAssessment')).toBeInTheDocument();
  });

  it('goes back to the login when the clinician signs out', async () => {
    signIn();
    open('firstAssessment');
    expect(await screen.findByText('form: firstAssessment')).toBeInTheDocument();
    clearSession();
    expect(await screen.findByRole('form', { name: 'Sign in' })).toBeInTheDocument();
  });
});

