import { fireEvent, render, screen } from '@testing-library/react';
import { newSection, sectionDesignSchema } from '../../models/resume';
import { CertificationLayout } from './design';
import { certificationCellWidth } from './certificationLayout';

it('allocates exactly three or four PDF cells including the requested gaps', () => {
  expect(certificationCellWidth(528, 3, 12)).toBe(168);
  expect(certificationCellWidth(528, 4, 16)).toBe(120);
  expect(() => certificationCellWidth(80, 4, 48)).toThrow(/Reduce the number/);
});

it('persists certification columns and independent spacing through real controls', () => {
  const section = { ...newSection('certifications'), design: { certLayout: 'grid' as const, certColumns: 3 } };
  const change = jest.fn();
  render(<CertificationLayout section={section} change={change} />);
  fireEvent.change(screen.getByLabelText('Certificates per row'), { target: { value: '4' } });
  expect(change.mock.calls.at(-1)?.[0].design.certColumns).toBe(4);
  fireEvent.change(screen.getByLabelText('Horizontal space (pt)'), { target: { value: '18' } });
  expect(change.mock.calls.at(-1)?.[0].design.certColumnGap).toBe(18);
  fireEvent.change(screen.getByLabelText('Vertical space (pt)'), { target: { value: '11' } });
  expect(change.mock.calls.at(-1)?.[0].design.certRowGap).toBe(11);
  expect(sectionDesignSchema.safeParse({ certLayout: 'grid', certColumns: 4, certColumnGap: 18, certRowGap: 11 }).success).toBe(true);
  expect(sectionDesignSchema.safeParse({ certColumns: 5 }).success).toBe(false);
});
