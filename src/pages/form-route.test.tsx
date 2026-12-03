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

const open = (formKey: string) =>
  render(
    <MemoryRouter initialEntries={[`/${formKey}/patient1/appt1`]}>
      <Routes><Route path="/:formKey/:patientId/:appointmentId" element={<FormRoute />} /></Routes>
    </MemoryRouter>,
  );

describe('form route', () => {
  beforeEach(() => { fetchVisitType.mockReset(); localStorage.clear?.(); });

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
