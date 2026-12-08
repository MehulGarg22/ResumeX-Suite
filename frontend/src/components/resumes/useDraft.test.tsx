import { act, renderHook } from '@testing-library/react';
import { api } from '../../services/api';
import { newDraft } from './templates';
import { useDraft } from './useDraft';
import type { Resume } from '../../models/resume';
import { resumeSchema } from '../../models/resume';

jest.mock('../../services/api', () => ({ api: jest.fn(), errorText: String }));

it('keeps local content when rebasing a branch detached by master purge', async () => {
  localStorage.clear();
  const initial: Resume = resumeSchema.parse({ ...newDraft(), id: 'branch', masterId: 'master', version: 1,
    createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' });
  const latest = { ...initial, masterId: null, version: 2 };
  jest.mocked(api).mockResolvedValueOnce(latest).mockImplementationOnce(async (_path, _method, body) =>
    ({ ...latest, ...(body as { draft: object }).draft, version: 3 }));
  const { result, unmount } = renderHook(() => useDraft(initial, 'test-owner'));
  act(() => result.current.change({ ...result.current.draft, name: 'My unsaved edits' }));
  await act(async () => { await result.current.resolve(true); });
  expect(api).toHaveBeenLastCalledWith('/resumes/branch', 'PUT', expect.objectContaining({
    version: 2, draft: expect.objectContaining({ masterId: null, name: 'My unsaved edits' }),
  }));
  expect(result.current.status).toBe('Saved');
  unmount();
  localStorage.clear();
});
