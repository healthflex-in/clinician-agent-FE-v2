import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { clearSession, readSession, writeSession } from '@/auth/session';
import { fakeJwt } from '@/auth/test-helpers';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/hooks', () => ({
  useCenters: () => ({ centers: [], loadingCenters: false }),
  usePatients: () => ({ patients: [], loadingPatients: false, searchPatients: vi.fn(), clearPatients: vi.fn() }),
  useAppointments: () => ({ appointments: [], appointmentId: '', loadingAppointments: false, handleAppointmentChange: vi.fn(), clearAppointments: vi.fn() }),
}));
vi.mock('@/auth/auth-api', () => ({ login: vi.fn(), logoutRequest: vi.fn(), refreshAccessToken: vi.fn() }));

import Index from './Index';

const open = () => render(<MemoryRouter><Index /></MemoryRouter>);

describe('the home page', () => {
  beforeEach(() => {
    localStorage.clear();
    writeSession({ token: fakeJwt(3600), refreshToken: 'r', user: { _id: 'u1', email: 'dr@stance.health', userType: 'CONSULTANT' } });
  });

  it('uses the same navy bar and pastel panel as the session screen', () => {
    const { container } = open();
    expect(screen.getByRole('heading', { name: 'Start a Session' })).toBeInTheDocument();
    expect(container.querySelector('main.stance-panel')).not.toBeNull();
    expect(container.querySelector('header.bg-stance-steel')).not.toBeNull();
  });

  it('shows the four steps, and who is signed in', () => {
    open();
    const steps = screen.getByRole('list', { name: 'Progress' }).querySelectorAll('li');
    expect(Array.from(steps).map((step) => step.textContent)).toEqual(['Center', 'Patient', 'Appointment', 'Form']);
    expect(steps[0]).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('dr@stance.health')).toBeInTheDocument();
  });

  it('scrolls as a page and fills the screen, so a phone keyboard or a short screen never cuts it off', () => {
    const { container } = open();
    const shell = container.firstElementChild as HTMLElement;
    expect(shell.className).toContain('min-h-[100dvh]');
    expect(shell.className).not.toContain('overflow-hidden');
    expect(shell.className).not.toMatch(/(^|\s)h-\[100dvh\]/);
  });

  it('keeps text boxes at 16px on a phone, so the browser does not zoom the page when one is tapped', () => {
    open();
    const search = screen.getByPlaceholderText('Search by name...');
    expect(search.className).toContain('text-base');
    expect(search.className).toContain('sm:text-sm');
    for (const trigger of screen.getAllByRole('combobox')) expect(trigger.className).toContain('text-base');
  });

  it('shows the form type placeholder, not an empty box, until a type is chosen', () => {
    open();
    expect(screen.getByText('Select a form type')).toBeInTheDocument();
  });

  it('signs out, and clears the remembered patient so the next person starts clean', () => {
    localStorage.setItem('selectedPatient', '{"name":"x"}');
    localStorage.setItem('userId', 'p1');
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(readSession()).toBeNull();
    expect(localStorage.getItem('selectedPatient')).toBeNull();
    expect(localStorage.getItem('userId')).toBeNull();
    clearSession();
  });
});
