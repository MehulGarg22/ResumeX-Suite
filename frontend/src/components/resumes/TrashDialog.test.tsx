import { act, fireEvent, render, screen } from '@testing-library/react';
import { TrashDialog, daysUntilPurge } from './TrashDialog';
import { newDraft } from './templates';
import { draftOf, resumeSchema } from '../../models/resume';
import type { Resume } from '../../models/resume';

const resume: Resume = { ...newDraft(), id: 'master', name: 'Engineering master', version: 1,
  createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' };
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});

it('keeps old resume JSON compatible and separates trash metadata from drafts', () => {
  expect(resumeSchema.parse(resume)).toEqual(resume);
  const trashed = { ...resume, deletedAt: '2026-12-01T00:00:00Z', purgeAt: '2026-12-21T00:00:00Z' };
  expect(resumeSchema.safeParse(trashed).success).toBe(true);
  expect(draftOf(trashed)).not.toHaveProperty('deletedAt');
  expect(draftOf(trashed)).not.toHaveProperty('purgeAt');
  expect(resumeSchema.safeParse({ ...trashed, purgeAt: '2026-12-20T00:00:00Z' }).success).toBe(false);
  expect(daysUntilPurge(trashed, Date.parse('2026-12-19T12:00:00Z'))).toBe(2);
});

it('defaults to recoverable trash and gates permanent master deletion behind name and detachment', async () => {
  const trash = jest.fn().mockResolvedValue(undefined), permanent = jest.fn().mockResolvedValue(undefined);
  render(<TrashDialog resume={resume} branches={[{ ...resume, id: 'branch', masterId: resume.id, name: 'Company branch' }]} close={jest.fn()} trash={trash} permanent={permanent} />);
  expect(screen.getByRole('alertdialog')).toBeTruthy();
  expect(screen.getByText('1 linked branch')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Move to Trash (20-day recovery)' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Delete permanently now' }));
  const remove = screen.getByRole('button', { name: 'Delete permanently now' }) as HTMLButtonElement;
  expect(remove.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Type the exact resume name to confirm'), { target: { value: resume.name } });
  expect(remove.disabled).toBe(true);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Detach linked branches as standalone resumes' }));
  expect(remove.disabled).toBe(false);
  expect(permanent).not.toHaveBeenCalled();
  await act(async () => { fireEvent.click(remove); });
  expect(permanent).toHaveBeenCalledTimes(1);
  expect(trash).not.toHaveBeenCalled();
});
