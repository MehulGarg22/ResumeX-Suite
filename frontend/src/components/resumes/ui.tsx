import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowUp, GripVertical, X, CircleCheck } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { order, type Resume } from '../../models/resume';
import { familyPath, type BranchDetails } from './resumeActions';
import { LoadingState } from './LoadingState';

export function BranchDialog({ source, parents, close, create }: { source: Resume; parents: Resume[]; close: () => void; create: (details: BranchDetails) => Promise<void> }) {
  const masters = parents.filter(resume => resume.masterId === null);
  const initialParent = familyPath(source, parents)[0];
  const [parentId, setParentId] = useState(masters.find(item => item.id === initialParent?.id)?.id ?? masters[0]?.id ?? '');
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [description, setDescription] = useState('');
  const [customName, setCustomName] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const parent = masters.find(item => item.id === parentId);
  const suggestion = company.trim() ? (parent?.name ?? source.name) + ' — ' + company.trim() : source.name + ' variant';
  const name = customName ?? suggestion.slice(0, 300);
  return <Dialog title="Create independent variant" close={close}>
    <p className="muted">Start with a copy of this resume, tailor it for a company, and keep the master unchanged.</p>
    <TextField label="Variant name" value={name} change={setCustomName} hint="Suggested from the master and company until you enter your own name." />
    <div className="field-grid">
      <TextField label="Target company" value={company} change={setCompany} />
      <TextField label="Target role" value={role} change={setRole} />
    </div>
    <SelectField label="Parent linkage" value={parentId} options={[{ value: '', label: 'Choose a master' }, ...masters.map(resume => ({ value: resume.id, label: resume.name }))]} change={setParentId} />
    <small className="muted">Company branches link directly to a master. Changing the parent changes the association; the copied content still comes from {source.name}.</small>
    <details className="nested"><summary>Job description (optional)</summary><div className="detail-body"><TextField label="Job description" value={description} change={setDescription} type="textarea" max={4000} /></div></details>
    {!masters.length && <p className="notice">Create a master resume first using New resume. This resume has no available master.</p>}
    <button className="primary" disabled={busy || !name.trim() || !parent} onClick={async () => {
      setBusy(true); setError('');
      try { await create({ name: name.trim(), targetCompany: company.trim(), targetRole: role.trim(), jobDescription: description, parentId }); close(); }
      catch (error) { setError(error instanceof Error ? error.message : 'Unable to create the branch.'); }
      finally { setBusy(false); }
    }}>Create variant</button>
    {busy && <LoadingState inline title="Creating your company branch…" />}
    {error && <p className="notice error" role="alert">{error}</p>}
  </Dialog>;
}

export function Toast({ message, dismiss }: { message: string; dismiss: () => void }) {
  const close = useRef(dismiss);
  close.current = dismiss;
  useEffect(() => {
    const remove = setTimeout(() => close.current(), 6000);
    return () => { clearTimeout(remove); };
  }, [message]);
  return <div className="toast studio-toast">
    <CircleCheck className="toast-symbol" aria-hidden="true" />
    <span role="status" aria-live="polite" aria-atomic="true">{message}</span>
    <button className="icon" aria-label="Dismiss notification" onClick={dismiss}><X /></button>
    <span className="toast-lifetime" aria-hidden="true" />
  </div>;
}

export function SplitHandle({ value, change }: { value: number; change: (value: number) => void }) {
  const [dragging, setDragging] = useState(false);
  const start = useRef(value);
  const move = (element: HTMLElement, clientX: number) => {
    const bounds = element.parentElement?.getBoundingClientRect();
    if (bounds?.width) change(Math.max(30, Math.min(68, Math.round((clientX - bounds.left) / bounds.width * 100))));
  };
  return <div className={'split-handle' + (dragging ? ' dragging' : '')} role="separator" tabIndex={0}
    aria-orientation="vertical" aria-label="Resize editor and preview panels" aria-controls="resume-editor-panel resume-preview-panel"
    aria-valuemin={30} aria-valuemax={68} aria-valuenow={value} aria-valuetext={value + '% editor, ' + (100 - value) + '% preview'}
    onPointerDown={event => { if (event.button !== 0) return; start.current = value; event.currentTarget.focus(); event.currentTarget.setPointerCapture(event.pointerId); setDragging(true); }}
    onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event.currentTarget, event.clientX); }}
    onPointerUp={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); setDragging(false); }}
    onLostPointerCapture={() => setDragging(false)} onPointerCancel={() => { change(start.current); setDragging(false); }}
    onKeyDown={event => {
      const next = event.key === 'ArrowLeft' ? value - (event.shiftKey ? 5 : 1) : event.key === 'ArrowRight' ? value + (event.shiftKey ? 5 : 1) : event.key === 'Home' ? 30 : event.key === 'End' ? 68 : undefined;
      if (next !== undefined) { event.preventDefault(); change(Math.max(30, Math.min(68, next))); }
    }}><span aria-hidden="true" /></div>;
}

export function Dialog({ title, children, close, wide = false, className = '', closeOnBackdrop = false, hideTitle = false, role = 'dialog' }: { title: string; children: ReactNode; close: () => void; wide?: boolean; className?: string; closeOnBackdrop?: boolean; hideTitle?: boolean; role?: 'dialog' | 'alertdialog' }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const label = useRef(close);
  label.current = close;
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const previous = document.activeElement;
    dialog.showModal();
    const cancel = (event: Event) => { event.preventDefault(); label.current(); };
    dialog.addEventListener('cancel', cancel);
    return () => {
      dialog.removeEventListener('cancel', cancel);
      dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);
  return <dialog ref={ref} role={role} className={['dialog', wide ? 'wide' : '', className].filter(Boolean).join(' ')} aria-labelledby={titleId} onClick={event => {
    if (!closeOnBackdrop || event.target !== event.currentTarget) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close();
  }}>
    <header><h2 id={titleId} className={hideTitle ? 'sr-only' : undefined}>{title}</h2><button className="icon" aria-label="Close" onClick={close}><X /></button></header>
    <div className="dialog-body">{children}</div>
  </dialog>;
}
export function Toggle({ name, checked, change, disabled }: { name: string; checked: boolean; change: (checked: boolean) => void; disabled?: boolean }) {
  return <label className="toggle"><input type="checkbox" checked={checked} onChange={e => change(e.target.checked)} disabled={disabled} /><span>{name}</span></label>;
}
export function TextField({ label, value, change, type = 'text', max = 300, problem, hint }: {
  label: string; value: string; change: (value: string) => void; type?: string; max?: number; problem?: string; hint?: string;
}) {
  const key = useId();
  const common = { id: key, value, maxLength: max, 'aria-invalid': Boolean(problem), 'aria-describedby': problem || hint ? key + '-help' : undefined };
  return <div className={'field' + (type === 'textarea' ? ' field-wide' : '')}>
    <label htmlFor={key}>{label}</label>
    {type === 'textarea'
      ? <textarea rows={3} {...common} onChange={e => change(e.target.value)} />
      : <input {...common} type={type} onChange={e => change(e.target.value)} />}
    {(problem || hint) && <small id={key + '-help'} className={problem ? 'invalid' : 'muted'}>{problem || hint}</small>}
  </div>;
}
export function SelectField<T extends string>({ label, value, options, change, disabled }: {
  label: string; value: T; options: readonly (T | { value: T; label: string })[]; change: (value: T) => void; disabled?: boolean;
}) {
  return <label className="field">{label}<select value={value} disabled={disabled} onChange={e => change(e.target.value as T)}>
    {options.map(option => typeof option === 'string' ? <option key={option} value={option}>{option.slice(0, 1).toUpperCase() + option.slice(1)}</option> : <option key={option.value} value={option.value}>{option.label}</option>)}
  </select></label>;
}
function SortableRow({ id, label, go, first, last, children }: {
  id: string; label: string; go: (direction: number) => void; first: boolean; last: boolean; children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition } = useSortable({ id });
  return <div className="sortable-row" ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}>
    <div className="order-buttons">
      <button className="icon drag" aria-label={'Drag ' + label} title={'Drag ' + label} ref={setActivatorNodeRef} {...attributes} {...listeners}><GripVertical /></button>
      <button className="icon" aria-label={'Move ' + label + ' up'} disabled={first} onClick={() => go(-1)}><ArrowUp /></button>
      <button className="icon" aria-label={'Move ' + label + ' down'} disabled={last} onClick={() => go(1)}><ArrowDown /></button>
    </div>
    <div className="sortable-content">{children}</div>
  </div>;
}
export function Reorder<T extends { id: string }>({ items, label, change, render }: {
  items: T[]; label: (item: T, index: number) => string; change: (items: T[]) => void; render: (item: T, index: number) => ReactNode;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  return <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => {
    if (over && active.id !== over.id) change(order(items, items.findIndex(item => item.id === active.id), items.findIndex(item => item.id === over.id)));
  }}>
    <SortableContext items={items} strategy={verticalListSortingStrategy}>
      {items.map((item, index) => <SortableRow key={item.id} id={item.id} label={label(item, index)} first={index === 0} last={index === items.length - 1} go={direction => change(order(items, index, index + direction))}>
        {render(item, index)}
      </SortableRow>)}
    </SortableContext>
  </DndContext>;
}
