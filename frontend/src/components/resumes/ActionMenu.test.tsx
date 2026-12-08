import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { ActionMenu } from './ActionMenu';

function Example() {
  const [selected, setSelected] = useState<{ name: string; anchor: HTMLButtonElement }>();
  return <>
    {['First', 'Second'].map(name => <button key={name} onClick={event => setSelected({ name, anchor: event.currentTarget })}>More {name}</button>)}
    <button>Outside</button>
    {selected && <ActionMenu key={selected.name} title={selected.name + ' options'} anchor={selected.anchor} close={(restore = true) => {
      if (restore) selected.anchor.focus();
      setSelected(undefined);
    }}><button onClick={() => setSelected(undefined)}>Rename</button><button disabled>Delete</button><button>Duplicate</button></ActionMenu>}
  </>;
}

beforeEach(() => {
  window.matchMedia = jest.fn().mockReturnValue({ matches: false });
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});

it('shows only the selected resume options and closes after choosing an action', () => {
  render(<Example />);
  fireEvent.click(screen.getByRole('button', { name: 'More First' }));
  expect(screen.getByRole('dialog', { name: 'First options' })).toBeTruthy();
  expect(screen.queryByText('First options')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'More Second' }));
  expect(screen.queryByRole('dialog', { name: 'First options' })).toBeNull();
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('supports outside dismissal, Escape focus restoration and keyboard navigation', () => {
  render(<Example />);
  const trigger = screen.getByRole('button', { name: 'More First' });
  fireEvent.click(trigger);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Rename' }));
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Duplicate' }));
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
  fireEvent.click(trigger);
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('uses a closable sheet on phones instead of an anchored row dropdown', () => {
  jest.mocked(window.matchMedia).mockReturnValue({ matches: true } as MediaQueryList);
  render(<Example />);
  fireEvent.click(screen.getByRole('button', { name: 'More First' }));
  expect(screen.getByRole('dialog').classList.contains('resume-options-sheet')).toBe(true);
  expect(screen.getByRole('heading', { name: 'First options' }).classList.contains('sr-only')).toBe(true);
  fireEvent(window, new Event('resize'));
  expect(screen.getByRole('dialog')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'More First' }));
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});
