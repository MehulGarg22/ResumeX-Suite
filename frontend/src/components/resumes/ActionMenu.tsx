import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Dialog } from './ui';

/** One contextual surface, outside row stacking contexts and clipping. */
export function ActionMenu({ title, anchor, close, children }: {
  title: string; anchor: HTMLButtonElement; close: (restoreFocus?: boolean) => void; children: ReactNode;
}) {
  const popup = useRef<HTMLDivElement>(null);
  const mobile = window.matchMedia('(max-width: 640px)').matches;
  const dismiss = useRef(close);
  dismiss.current = close;
  useLayoutEffect(() => {
    const width = window.innerWidth;
    // Mobile browser bars and keyboards change height without changing the layout.
    const onResize = () => { if (!mobile || window.innerWidth !== width) dismiss.current(false); };
    window.addEventListener('resize', onResize);
    if (mobile) return () => window.removeEventListener('resize', onResize);
    const element = popup.current;
    if (!element) return;
    const bounds = anchor.getBoundingClientRect();
    const menu = element.getBoundingClientRect();
    element.style.left = Math.max(8, Math.min(bounds.right - menu.width, window.innerWidth - menu.width - 8)) + 'px';
    element.style.top = Math.max(8, Math.min(window.innerHeight - menu.height - 8,
      window.innerHeight - bounds.bottom - 8 >= menu.height ? bounds.bottom + 8 : bounds.top - menu.height - 8)) + 'px';
    element.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !element.contains(event.target) && !anchor.contains(event.target)) dismiss.current(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); dismiss.current(); }
    };
    const scroll = (event: Event) => {
      if (!(event.target instanceof Node) || !element.contains(event.target)) dismiss.current(false);
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape);
    window.addEventListener('scroll', scroll, true);
    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('scroll', scroll, true);
    };
  }, [anchor, mobile]);

  if (mobile) return createPortal(<Dialog title={title} hideTitle className="resume-options-sheet" closeOnBackdrop close={() => close()}>
    <div className="resume-option-items">{children}</div>
  </Dialog>, document.body);
  return createPortal(<div ref={popup} className="resume-options-popover" role="dialog" aria-label={title}
    onBlur={event => {
      if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget) && !anchor.contains(event.relatedTarget)) close(false);
    }} onKeyDown={event => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
      if (!buttons.length) return;
      event.preventDefault();
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 :
        (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next].focus();
    }}>
    <div className="resume-option-items">{children}</div>
  </div>, document.body);
}
