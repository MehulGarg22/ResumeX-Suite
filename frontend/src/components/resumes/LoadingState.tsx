import { useEffect, useState } from 'react';
import { Layers3, LoaderCircle } from 'lucide-react';

export function LoadingMark() {
  return <LoaderCircle className="loading-mark" aria-hidden="true" />;
}

export function LoadingState({ title, description, inline = false, heading = false }: {
  title: string; description?: string; inline?: boolean; heading?: boolean;
}) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    const timer = setTimeout(() => setSlow(true), 10000);
    return () => clearTimeout(timer);
  }, [title]);
  return <div className={inline ? 'loading-state loading-inline' : 'loading-state'} role="status" aria-live="polite" aria-atomic="true">
    {inline ? <LoadingMark /> : <div className="loading-emblem" aria-hidden="true"><Layers3 /><span /></div>}
    <div className="loading-copy">
      {heading ? <><span className="eyebrow">RESUMEXSUITE STUDIO</span><h1>{title}</h1></> : <strong>{title}</strong>}
      {description && <p>{description}</p>}
      {slow && <small className="loading-slow">Taking longer than usual. Please check your connection.</small>}
    </div>
  </div>;
}

export function WorkspaceSkeleton({ editor = false }: { editor?: boolean }) {
  return <div className={'workspace-skeleton' + (editor ? ' skeleton-editor' : '')} aria-hidden="true">
    <div className="skeleton-nav"><i /><i /><i /></div>
    <div className="skeleton-heading"><i /><i /></div>
    <div className="skeleton-cards">{[0, 1, 2].map(index => <div className="skeleton-card" key={index}><span /><i /><i /><i /></div>)}</div>
  </div>;
}
