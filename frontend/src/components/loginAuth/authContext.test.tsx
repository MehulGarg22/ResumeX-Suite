import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './authContext';
import RouteGuard from './RouteGuard';
import LandingPage from '../landingpage';
import * as auth from './auth';
import { api } from '../../services/api';

jest.mock('./auth');
jest.mock('../../services/api', () => ({
  api: jest.fn(), development: false, errorText: (error: Error) => error.message,
}));

function Workspace() {
  const { owner, signOut } = useAuth();
  return <><p>{owner}</p><button onClick={signOut}>Sign out</button></>;
}

function openPrivateResume() {
  return render(<MemoryRouter initialEntries={['/resume/test-draft']}><AuthProvider><Routes>
    <Route path="/" element={<LandingPage />} />
    <Route element={<RouteGuard />}><Route path="/resume/:resumeId" element={<Workspace />} /></Route>
  </Routes></AuthProvider></MemoryRouter>);
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(auth.getSession).mockResolvedValue(null);
});

it('restores the requested private resume only after first-login password change and API owner verification', async () => {
  const challenge = { kind: 'password' as const, fields: ['name'], user: {} as auth.Challenge['user'] };
  jest.mocked(auth.signIn).mockResolvedValue(challenge);
  jest.mocked(auth.completeNewPassword).mockResolvedValue(null);
  jest.mocked(api).mockResolvedValue({ owner: 'workspace-owner' });
  openPrivateResume();
  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'owner@example.test' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'temporary-test-value' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  fireEvent.change(await screen.findByLabelText('New password'), { target: { value: 'new-test-value' } });
  fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'new-test-value' } });
  fireEvent.change(screen.getByLabelText('name'), { target: { value: 'Owner' } });
  expect(api).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByText('workspace-owner');
  expect(auth.completeNewPassword).toHaveBeenCalledWith(challenge, 'new-test-value', { name: 'Owner' });
  expect(api).toHaveBeenCalledWith('/session');
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  await screen.findByLabelText('Email');
  expect(auth.signOut).toHaveBeenCalledWith('workspace-owner');
});

it('keeps the workspace closed when the API denies a valid Cognito sign-in', async () => {
  jest.mocked(auth.signIn).mockResolvedValue(null);
  jest.mocked(api).mockRejectedValue(new Error('Workspace access denied.'));
  openPrivateResume();
  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'other@example.test' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'test-value' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Workspace access denied.');
  expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
});

it('requires email confirmation before signing in to a new private workspace', async () => {
  jest.mocked(auth.signUp).mockResolvedValue(false);
  jest.mocked(auth.confirmSignUp).mockResolvedValue(undefined);
  openPrivateResume();
  fireEvent.click(await screen.findByRole('button', { name: 'Create account' }));
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'New Member' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@example.test' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'example-password' } });
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'example-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create my account' }));
  fireEvent.change(await screen.findByLabelText('Email verification code'), { target: { value: '123456' } });
  expect(auth.signUp).toHaveBeenCalledWith('New Member', 'new@example.test', 'example-password');
  expect(api).not.toHaveBeenCalled();
  expect(screen.queryByLabelText('Password')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Verify email' }));
  await screen.findByLabelText('Password');
  expect(auth.confirmSignUp).toHaveBeenCalledWith('new@example.test', '123456');
  expect(api).not.toHaveBeenCalled();
});

it('resets a password using the emailed code without opening a workspace', async () => {
  jest.mocked(auth.forgotPassword).mockResolvedValue(undefined);
  jest.mocked(auth.resetPassword).mockResolvedValue(undefined);
  openPrivateResume();
  fireEvent.click(await screen.findByRole('button', { name: 'Forgot password?' }));
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'member@example.test' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send reset code' }));
  fireEvent.change(await screen.findByLabelText('Password reset code'), { target: { value: '123456' } });
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'new-password' } });
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'new-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Update password' }));
  await screen.findByLabelText('Password');
  expect(auth.resetPassword).toHaveBeenCalledWith('member@example.test', '123456', 'new-password');
  expect(api).not.toHaveBeenCalled();
});
