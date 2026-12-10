import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeJwt } from './test-helpers';

const mocks = vi.hoisted(() => ({ login: vi.fn() }));
vi.mock('./auth-api', () => ({ login: mocks.login, logoutRequest: vi.fn(), refreshAccessToken: vi.fn() }));

import { RequireLogin } from './require-login';
import { clearSession, readSession, writeSession } from './session';

const user = { _id: 'u1', email: 'dr@stance.health', userType: 'CONSULTANT' };
const page = () => render(<RequireLogin><div>patient search</div></RequireLogin>);
const fill = (email: string, password: string) => {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
};

describe('the home page needs a login', () => {
  beforeEach(() => { localStorage.clear(); mocks.login.mockReset(); });

  it('shows the login, and nothing behind it, to someone who is not signed in', () => {
    page();
    expect(screen.getByRole('form', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByText('patient search')).not.toBeInTheDocument();
  });
  it('opens the page after a successful sign-in', async () => {
    mocks.login.mockResolvedValue({ token: fakeJwt(3600), refreshToken: 'r', user });
    page();
    fill('dr@stance.health', 'pw');
    expect(await screen.findByText('patient search')).toBeInTheDocument();
    expect(readSession()?.user.email).toBe('dr@stance.health');
  });
  it('shows why a sign-in failed and stays on the login', async () => {
    mocks.login.mockRejectedValue(new Error('Incorrect email or password.'));
    page();
    fill('dr@stance.health', 'wrong');
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password.');
    expect(screen.queryByText('patient search')).not.toBeInTheDocument();
  });
  it('asks for both fields before calling the server', () => {
    page();
    fill('', '');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your email and password.');
    expect(mocks.login).not.toHaveBeenCalled();
  });
  it('lets a signed-in clinician straight in, and back to the login when they sign out', async () => {
    writeSession({ token: fakeJwt(3600), refreshToken: 'r', user });
    page();
    expect(screen.getByText('patient search')).toBeInTheDocument();
    clearSession();
    await waitFor(() => expect(screen.getByRole('form', { name: 'Sign in' })).toBeInTheDocument());
  });
  it('treats a session whose token has expired and cannot be renewed as signed out', () => {
    writeSession({ token: fakeJwt(-60), refreshToken: '', user });
    page();
    expect(screen.getByRole('form', { name: 'Sign in' })).toBeInTheDocument();
  });
});
