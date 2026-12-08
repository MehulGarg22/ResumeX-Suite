import { act, fireEvent, render, screen } from '@testing-library/react';
import { Toast } from './ui';
import { Notifications, notify, confirmAction, confirmDeletion } from './Notifications';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

it('keeps a notification visible for six seconds and cleans up its timer', () => {
  const dismiss = jest.fn();
  const view = render(<Toast message="Resume saved" dismiss={dismiss} />);
  act(() => { jest.advanceTimersByTime(5999); });
  expect(dismiss).not.toHaveBeenCalled();
  act(() => { jest.advanceTimersByTime(1); });
  expect(dismiss).toHaveBeenCalledTimes(1);
  view.unmount(); expect(jest.getTimerCount()).toBe(0);
});

it('supports manual removal without blocking the page', () => {
  render(<Notifications />);
  act(() => { notify('You’re signed out.'); });
  expect(screen.getByRole('status').textContent).toBe('You’re signed out.');
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
  expect(screen.queryByRole('status')).toBeNull();
  expect(jest.getTimerCount()).toBe(0);
});

it('requires an explicit choice before destructive actions and cancels on close', async () => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  const view = render(<Notifications />);
  let answer: Promise<boolean>;
  act(() => { answer = confirmAction('Delete this resume?'); });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await expect(answer!).resolves.toBe(false);
  act(() => { answer = confirmAction('Restore this revision?'); });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await expect(answer!).resolves.toBe(true);
  act(() => { answer = confirmAction('Delete a file?'); });
  view.unmount();
  await expect(answer!).resolves.toBe(false);
});

it('warns that deletion is irreversible and deletes only after explicit confirmation', async () => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  render(<Notifications />);
  const remove = jest.fn();
  let answer: Promise<void>;
  const request = () => confirmDeletion('Delete this saved PDF?').then(accepted => { if (accepted) remove(); });
  act(() => { answer = request(); });
  expect(screen.getByRole('dialog', { name: 'Delete permanently?' })).toBeTruthy();
  expect(screen.getByText('This action cannot be undone.')).toBeTruthy();
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await answer!;
  expect(remove).not.toHaveBeenCalled();
  act(() => { answer = request(); });
  fireEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));
  await answer!;
  expect(remove).toHaveBeenCalledTimes(1);
});
