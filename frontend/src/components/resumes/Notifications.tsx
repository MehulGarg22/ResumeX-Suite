import { useEffect, useRef, useState } from 'react';
import { Dialog, Toast } from './ui';

type Confirmation = { message: string; resolve: (accepted: boolean) => void };
export function notify(message: string) {
  window.dispatchEvent(new CustomEvent('ddg:notification', { detail: message }));
}
export function confirmAction(message: string): Promise<boolean> {
  return new Promise(resolve => window.dispatchEvent(new CustomEvent<Confirmation>('ddg:confirmation', { detail: { message, resolve } })));
}

export function Notifications() {
  const [messages, setMessages] = useState<{ id: number; message: string }[]>([]);
  const [confirmations, setConfirmations] = useState<Confirmation[]>([]);
  const pending = useRef<Confirmation[]>([]);
  const sequence = useRef(0);
  useEffect(() => {
    const toast = (event: Event) => {
      const message = (event as CustomEvent<string>).detail;
      setMessages(items => [...items, { id: ++sequence.current, message }]);
    };
    const confirm = (event: Event) => {
      pending.current = [...pending.current, (event as CustomEvent<Confirmation>).detail];
      setConfirmations(pending.current);
    };
    window.addEventListener('ddg:notification', toast);
    window.addEventListener('ddg:confirmation', confirm);
    return () => {
      window.removeEventListener('ddg:notification', toast);
      window.removeEventListener('ddg:confirmation', confirm);
      pending.current.forEach(item => item.resolve(false)); pending.current = [];
    };
  }, []);
  const answer = (accepted: boolean) => {
    pending.current[0]?.resolve(accepted);
    pending.current = pending.current.slice(1); setConfirmations(pending.current);
  };
  return <>
    <div className="notification-stack" aria-label="Notifications">
      {messages.map(item => <Toast key={item.id} message={item.message} dismiss={() => setMessages(items => items.filter(other => other.id !== item.id))} />)}
    </div>
    {confirmations[0] && <Dialog key={confirmations[0].message} title="Confirm your action" close={() => answer(false)}>
      <p className="confirmation-message">{confirmations[0].message}</p>
      <div className="confirmation-actions"><button autoFocus onClick={() => answer(false)}>Cancel</button><button className="primary" onClick={() => answer(true)}>Continue</button></div>
    </Dialog>}
  </>;
}
