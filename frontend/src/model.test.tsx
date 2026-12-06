import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { pdfName } from './api';
import { dateLabel } from './fields';
import { draftSchema, order, safeUrl } from './model';
import { newDraft, templates } from './templates';
import { TextField } from './ui';

afterEach(cleanup);
describe('resume data', () => {
  it('validates defaults across all five templates', () => {
    for (const template of templates) expect(draftSchema.safeParse(newDraft(template.id)).success).toBe(true);
  });
  it('only converts HTTP and HTTPS URLs into clickable links', () => {
    expect(safeUrl('https://example.test')).toBe(true);
    expect(safeUrl('javascript:example')).toBe(false);
    expect(safeUrl('file:///etc/passwd')).toBe(false);
  });
  it('uses nonempty Windows-compatible PDF filenames', () => {
    expect(pdfName('...')).toBe('resume.pdf');
    expect(pdfName('CON')).toBe('_CON.pdf');
    expect(pdfName('Folder/John.PDF')).toBe('Folder-John.pdf');
  });
  it('preserves element identity through reordering and formats dates consistently', () => {
    const stable = { id: 'A' };
    expect(order([stable, { id: 'B' }], 0, 1)[1]).toBe(stable);
    expect(dateLabel('2026-12', 'numeric')).toBe('12/2026');
    expect(dateLabel('2026-12', 'long')).toBe('December 2026');
  });
});
it('labels input and exposes its validation message', () => {
  const update = vi.fn();
  render(<TextField label="Resume name" value="" change={update} problem="Enter a name." />);
  const input = screen.getByLabelText('Resume name');
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(document.getElementById(input.getAttribute('aria-describedby')!)?.textContent).toBe('Enter a name.');
  fireEvent.change(input, { target: { value: 'Engineering resume' } });
  expect(update).toHaveBeenCalledWith('Engineering resume');
});
