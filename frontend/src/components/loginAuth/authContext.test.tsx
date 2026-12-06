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
