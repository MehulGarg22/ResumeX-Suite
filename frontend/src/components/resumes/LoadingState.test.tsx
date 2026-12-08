import { act, render, screen } from '@testing-library/react';
import { LoadingState } from './LoadingState';

it('announces a real loading state without inventing percentage progress', () => {
  render(<LoadingState title="Opening your workspace…" heading />);
  expect(screen.getByRole('status').textContent).toContain('Opening your workspace…');
  // Do not suppress live announcements behind aria-busy until unmount.
  expect(screen.getByRole('status').hasAttribute('aria-busy')).toBe(false);
  expect(screen.getByRole('heading', { name: 'Opening your workspace…' })).toBeTruthy();
  expect(screen.queryByRole('progressbar')).toBeNull();
});

it('adds a slow-connection hint and cleans up its timer when the task changes', () => {
  jest.useFakeTimers();
  try {
    const { rerender, unmount } = render(<LoadingState inline title="Loading history…" />);
    act(() => { jest.advanceTimersByTime(10000); });
    expect(screen.getByText(/Taking longer/)).toBeTruthy();
    rerender(<LoadingState inline title="Saving revision…" />);
    expect(screen.queryByText(/Taking longer/)).toBeNull();
    unmount();
    expect(jest.getTimerCount()).toBe(0);
  } finally { jest.useRealTimers(); }
});
