import { useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import type { Resume } from '../../models/resume';
import { errorText } from '../../services/api';
import { Dialog } from './ui';

export function daysUntilPurge(resume: Resume, now = Date.now()) {
  return Math.max(0, Math.ceil((Date.parse(resume.purgeAt ?? '') - now) / 86_400_000) || 0);
}

export function TrashDialog({ resume, branches, close, trash, permanent }: {
  resume: Resume; branches: Resume[]; close: () => void;
  trash: () => Promise<void>; permanent: () => Promise<void>;
}) {
  const [final, setFinal] = useState(Boolean(resume.deletedAt));
  const [name, setName] = useState('');
  const [detach, setDetach] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const perform = async (action: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await action(); close(); } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  };
  return <Dialog className="trash-confirmation" role="alertdialog" title={final ? 'Delete permanently now?' : !resume.masterId ? 'Before you remove this master' : 'Move this resume to Trash?'} close={() => { if (!busy) close(); }}>
    <div className="trash-caution"><AlertTriangle aria-hidden="true" /><p>{final ? 'This action cannot be undone.' : '20 days to recover. Your work stays intact.'}</p></div>
    <p className="trash-resume-name">{resume.name}</p>
    {branches.length > 0 && <div className="trash-branches"><strong>{branches.length} linked {branches.length === 1 ? 'branch' : 'branches'}</strong>
      <ul>{branches.map(branch => <li key={branch.id}>{branch.name}{branch.deletedAt ? ' (in Trash)' : ''}</li>)}</ul>
      <p>{final ? 'Surviving branches will become standalone resumes. Their content and saved files will be kept.' : 'Branches remain accessible with their links intact. If this master is permanently purged later, surviving branches become standalone resumes.'}</p>
    </div>}
    <p>{final ? 'Permanently delete this resume and all its saved revisions, PDFs and original files.' : 'Moving to Trash keeps all revisions, PDFs, and links safe for 20 days before permanent deletion. Restoring brings everything back, including its previous archive status.'}</p>
    {final && <>
      <label className="field">Type the exact resume name to confirm<input value={name} onChange={event => setName(event.target.value)} autoComplete="off" spellCheck={false} /></label>
      {branches.length > 0 && <label className="toggle"><input type="checkbox" checked={detach} onChange={event => setDetach(event.target.checked)} />Detach linked branches as standalone resumes</label>}
    </>}
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="trash-dialog-actions">
      <button disabled={busy} onClick={close}>Cancel</button>
      {!final && <button className="primary" disabled={busy} onClick={() => void perform(trash)}><Trash2 />Move to Trash (20-day recovery)</button>}
      {final ? <button className="danger-solid" disabled={busy || name !== resume.name || branches.length > 0 && !detach} onClick={() => void perform(permanent)}>Delete permanently now</button>
        : <button className="quiet danger trash-permanent-option" disabled={busy} onClick={() => setFinal(true)}>Delete permanently now</button>}
    </div>
  </Dialog>;
}
