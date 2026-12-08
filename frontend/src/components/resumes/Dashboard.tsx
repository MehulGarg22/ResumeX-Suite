import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Archive, ArchiveRestore, ChevronDown, ChevronRight, CloudDownload, Download, FileClock, FileText, GitBranch, LayoutGrid, List, Plus, Search, Upload, Pencil, Copy, Trash2, Ellipsis } from 'lucide-react';
import { all, api, ApiError, downloadBlob, errorText, fileDownload, uploadOriginal } from '../../services/api';
import { TemplateThumbnail } from './design';
import { HistoryDialog } from './history';
import { draftOf, type Export, type Resume, type TemplateId } from '../../models/resume';
import { newDraft, templateFor, templates } from './templates';
import { BackupDialog, ImportDialog } from './transfer';
import { BranchDialog, Dialog, SelectField, TextField, Toast } from './ui';
import { Header, type AppData } from './WorkspaceLayout';
import { LoadingState } from './LoadingState';
import { companyBranch, createResume, editableCopy, familyPath, resumeForest, type ResumeNode } from './resumeActions';
import { ActionMenu } from './ActionMenu';
import { TrashDialog, daysUntilPurge } from './TrashDialog';

const formatDate = (time: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(time));
export function Dashboard({ data }: { data: AppData }) {
  const { resumes, reload, settings, updateSettings } = data;
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'updated' | 'created' | 'name'>('updated');
  const [archived, setArchived] = useState(false);
  const [trashView, setTrashView] = useState(false);
  const [deleting, setDeleting] = useState<Resume>();
  const [emptying, setEmptying] = useState(false);
  const [emptyAcknowledged, setEmptyAcknowledged] = useState(false);
  const live = resumes.filter(resume => !resume.deletedAt);
  const trashed = resumes.filter(resume => resume.deletedAt);
  const [modal, setModal] = useState<'create' | 'import' | 'backup' | ''>('');
  const [history, setHistory] = useState<Resume>();
  const [edit, setEdit] = useState<{ kind: 'rename' | 'duplicate'; resume: Resume; name: string }>();
  const [template, setTemplate] = useState<TemplateId>('classic');
  const [name, setName] = useState('');
  const [files, setFiles] = useState<Export[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [tree, setTree] = useState(() => { try { return localStorage.getItem('ddg:dashboard:view') === 'tree'; } catch { return false; } });
  const [track, setTrack] = useState('all');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [branch, setBranch] = useState<Resume>();
  const [actionMenu, setActionMenu] = useState<{ resume: Resume; anchor: HTMLButtonElement; inTree: boolean }>();
  const closeActions = (restoreFocus = true) => {
    setActionMenu(undefined);
    if (restoreFocus && actionMenu?.anchor.isConnected) actionMenu.anchor.focus();
  };
  const chooseAction = (action: () => void) => { closeActions(); action(); };
  useEffect(() => { setActionMenu(undefined); }, [resumes, tree, query, archived, trashView, sort, track]);
  const changeView = (value: 'tree' | 'grid' | 'list') => {
    const isTree = value === 'tree';
    setTree(isTree);
    try { localStorage.setItem('ddg:dashboard:view', value); } catch { /* Storage is optional in private browsing. */ }
    if (!isTree) void work(() => updateSettings({ ...settings, layout: value }));
  };
  useEffect(() => {
    let alive = true;
    all<Export>('/backup/exports').then(result => {
      if (alive) setFiles(result.filter(item => item.status === 'complete').sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    }).catch(error => { if (alive) setError(errorText(error)); });
    return () => { alive = false; };
  }, [resumes, history]);
  const work = async (action: () => Promise<void>) => {
    setBusy(true); setNotice(''); setError('');
    try { await action(); } catch (error) { setError(errorText(error)); } finally { setBusy(false); }
  };
  const open = (resume: Resume) => navigate('/resume/' + resume.id);
  const compare = (a: Resume, b: Resume) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'created' ? b.createdAt.localeCompare(a.createdAt) : b.updatedAt.localeCompare(a.updatedAt);
  const forest = resumeForest(live, compare);
  const rootFor = new Map<string, string>();
  const parentFor = new Map<string, Resume>();
  const descendants = new Map<string, number>();
  const indexFamily = (node: ResumeNode, root: string): number => {
    rootFor.set(node.resume.id, root);
    const count = node.children.reduce((total, child) => { parentFor.set(child.resume.id, node.resume); return total + 1 + indexFamily(child, root); }, 0);
    descendants.set(node.resume.id, count); return count;
  };
  forest.forEach(root => indexFamily(root, root.resume.id));
  const search = query.trim().toLowerCase();
  const activeTrack = !trashView && tree && forest.some(node => node.resume.id === track) ? track : 'all';
  const rows = resumes.filter(resume => (trashView ? Boolean(resume.deletedAt) : !resume.deletedAt && resume.archived === archived) && (activeTrack === 'all' || rootFor.get(resume.id) === activeTrack) &&
    [...familyPath(resume, resumes).map(item => item.name), resume.targetCompany, resume.targetRole].join(' ').toLowerCase().includes(search)).sort(compare);
  const matches = new Set(rows.map(resume => resume.id));
  const prune = (nodes: ResumeNode[]): ResumeNode[] => nodes.flatMap(node => {
    const children = prune(node.children);
    return matches.has(node.resume.id) || children.length ? [{ ...node, children }] : [];
  });
  const visibleTree = prune(forest);
  const toneFor = (resume: Resume) => /full[\s-]*stack/i.test(resume.name) ? 0 : /back[\s-]*end/i.test(resume.name) ? 1 : /front[\s-]*end/i.test(resume.name) ? 4 :
    Array.from(resume.id).reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 6, 0);
  const archiveResume = (resume: Resume) => void work(async () => {
    await api('/resumes/' + resume.id, 'PUT', { version: resume.version, draft: { ...draftOf(resume), archived: !resume.archived } });
    await reload(); setNotice(resume.archived ? 'Resume restored.' : 'Resume archived.');
  });
  const removeResume = (resume: Resume) => setDeleting(resume);
  const actions = (resume: Resume, inTree = false) => {
    const latest = files.find(file => file.resumeId === resume.id);
    return <div className={inTree ? 'tree-actions' : 'card-actions'}>
      <button className={inTree ? undefined : 'card-open'} onClick={() => open(resume)} aria-label={'Open ' + resume.name}>Open</button>
      <button className="icon" aria-label={'View history for ' + resume.name} title="History" onClick={() => setHistory(resume)}><FileClock /></button>
      <button className="icon" aria-label={'Download latest PDF for ' + resume.name} title="Download latest PDF" disabled={busy || !latest} onClick={() => void work(async () => {
        if (latest) downloadBlob(await fileDownload('/resumes/' + resume.id + '/exports/' + latest.id + '/download'), latest.filename);
      })}><Download /></button>
      <button className="quiet resume-options-trigger" aria-label={'More actions for ' + resume.name} aria-haspopup="dialog" aria-expanded={actionMenu?.resume.id === resume.id}
        onClick={event => setActionMenu(actionMenu?.resume.id === resume.id ? undefined : { resume, anchor: event.currentTarget, inTree })}>More <Ellipsis aria-hidden="true" /></button>
    </div>;
  };
  const treeNode = (node: ResumeNode, depth: number, root: Resume): ReactNode => {
    const { resume } = node;
    const parent = parentFor.get(resume.id) ?? resumes.find(item => item.id === resume.masterId);
    const expanded = Boolean(search) || !collapsed.has(resume.id);
    const context = !matches.has(resume.id);
    const latest = files.find(file => file.resumeId === resume.id);
    return <li key={resume.id} className="tree-node" style={{ '--tree-depth': Math.min(depth, 3) } as CSSProperties}>
      <article className={'tree-row' + (depth ? ' tree-branch-row' : '') + (context ? ' tree-context' : '')} data-form-tone={toneFor(root)}>
        <div className="tree-heading">
          {node.children.length ? <button className="icon tree-toggle" aria-label={(expanded ? 'Collapse ' : 'Expand ') + resume.name} aria-expanded={expanded} aria-controls={'tree-children-' + resume.id} disabled={Boolean(search)} onClick={() => setCollapsed(previous => {
            const next = new Set(previous); if (next.has(resume.id)) next.delete(resume.id); else next.add(resume.id); return next;
          })}>{expanded ? <ChevronDown /> : <ChevronRight />}</button> : <span className="tree-leaf" aria-hidden="true"><GitBranch /></span>}
          <div className="tree-node-copy">
            <button className="tree-title quiet" onClick={() => open(resume)}>{resume.name}</button>
            <div className="tree-badges">
              <span className="track-badge">{resume.masterId ? parent ? 'Company branch' : 'Standalone' : 'Master'}</span>
              {Boolean(descendants.get(resume.id)) && <span className="tree-meta-pill">{descendants.get(resume.id)} branches</span>}
              {resume.targetCompany && <span className="company-pill">{resume.targetCompany}</span>}
              {resume.archived && <span className="tree-meta-pill">Archived</span>}
              {context && <span className="tree-meta-pill">Context · {resume.archived ? 'Archived' : 'Active'}</span>}
              {latest && <span className="tree-meta-pill">PDF · {formatDate(latest.createdAt)}</span>}
            </div>
            <p className="tree-role">{resume.targetRole || (resume.masterId ? 'Ready to tailor for a role' : 'Reusable profile master')}</p>
            <small className="muted">{parent ? 'Master · ' + parent.name + ' · ' : resume.masterId ? 'Parent unavailable · ' : ''}{templateFor(resume.snapshot.template).name} · Edited {formatDate(resume.updatedAt)}{depth > 1 ? ' · Depth ' + depth : ''}</small>
          </div>
        </div>
        <div className="tree-node-tools">{!resume.masterId && <button className="primary" onClick={() => setBranch(resume)}><Plus /> Branch for company</button>}{actions(resume, true)}</div>
      </article>
      {node.children.length > 0 && <ul id={'tree-children-' + resume.id} className="tree-children" hidden={!expanded}>{node.children.map(child => treeNode(child, depth + 1, root))}</ul>}
    </li>;
  };
  return <><Header data={data} openBackup={() => setModal('backup')} />
    {actionMenu && <ActionMenu key={actionMenu.resume.id} title="Resume actions" anchor={actionMenu.anchor} close={closeActions}>
      <button onClick={() => chooseAction(() => setEdit({ kind: 'rename', resume: actionMenu.resume, name: actionMenu.resume.name }))}><Pencil /> Rename</button>
      <button onClick={() => chooseAction(() => setEdit({ kind: 'duplicate', resume: actionMenu.resume, name: actionMenu.resume.name + ' copy' }))}><Copy /> Duplicate</button>
      {!actionMenu.resume.masterId && !actionMenu.inTree && <button onClick={() => chooseAction(() => setBranch(actionMenu.resume))}><GitBranch /> Branch for company</button>}
      <button disabled={busy} onClick={() => chooseAction(() => archiveResume(actionMenu.resume))}>{actionMenu.resume.archived ? <ArchiveRestore /> : <Archive />}{actionMenu.resume.archived ? 'Restore to active' : 'Archive'}</button>
      <div className="resume-option-divider" />
      <button className="danger" disabled={busy} onClick={() => chooseAction(() => removeResume(actionMenu.resume))}><Trash2 /> Remove resume…</button>
    </ActionMenu>}
    <main className="dashboard library-shell">
    <aside className="library-sidebar" aria-label="Workspace navigation">
      <span className="eyebrow">YOUR WORKSPACE</span>
      <button className="sidebar-item selected" onClick={() => { setQuery(''); setArchived(false); setTrashView(false); setTrack('all'); }}><LayoutGrid /> Resume library <span>{live.length}</span></button>
      <button className="sidebar-item" onClick={() => { setTrashView(true); setQuery(''); }}><Trash2 /> Trash <span>{trashed.length}</span></button>
      <div className="sidebar-tracks"><span className="eyebrow">PROFILE TRACKS</span>
        {forest.length ? forest.map(({ resume }) => <button key={resume.id} data-form-tone={toneFor(resume)} onClick={() => { changeView('tree'); setTrack(resume.id); }}><span className="track-dot" />{resume.name}<small>{(descendants.get(resume.id) ?? 0) + 1}</small></button>) : <p className="muted">Your master profiles will appear here.</p>}
      </div>
      <div className="sidebar-bottom"><div className="sidebar-note"><GitBranch /><strong>One master. Many paths.</strong><p>Keep a complete profile, then branch out for each opportunity.</p></div>
        <button className="sidebar-item" onClick={() => setModal('backup')}><CloudDownload /> Backup and restore</button>
      </div>
    </aside>
    <div className="library-main">
    <section className="dashboard-intro">
      <div><span className="eyebrow">THE RESUME STUDIO</span><h1>Your resumes</h1><p className="muted">A strong foundation for every next step.</p></div>
      <div className="flex wrap gap">
        <button onClick={() => setModal('import')}><Upload /> Import resume</button>
        <button className="primary" onClick={() => { setName(''); setTemplate('classic'); setModal('create'); }}><Plus /> New resume</button>
      </div>
    </section>
    <div className="library-overview" aria-label="Library overview">
      <div><span>Master profiles</span><strong>{live.filter(item => !item.masterId).length.toString().padStart(2, '0')}</strong><small>Your complete experience</small></div>
      <div><span>Tailored branches</span><strong>{live.filter(item => item.masterId).length.toString().padStart(2, '0')}</strong><small>Built for each opportunity</small></div>
      <div><span>Saved PDFs</span><strong>{files.length.toString().padStart(2, '0')}</strong><small>Ready when you are</small></div>
    </div>
    <section aria-label="Resume library">
      <div className="library-toolbar">
        <div className="tabs filter-tabs">
          <button aria-pressed={!trashView && !archived} onClick={() => { setTrashView(false); setArchived(false); }}>Active <span>{live.filter(item => !item.archived).length}</span></button>
          <button aria-pressed={!trashView && archived} onClick={() => { setTrashView(false); setArchived(true); }}>Archived <span>{live.filter(item => item.archived).length}</span></button>
          <button aria-pressed={trashView} onClick={() => setTrashView(true)}>Trash <span>{trashed.length}</span></button>
        </div>
        <div className="library-actions">
          <label className="search-field"><Search /><span className="sr-only">Search resumes</span><input value={query} placeholder="Search resumes" onChange={event => setQuery(event.target.value)} /></label>
          <select aria-label="Sort resumes" value={sort} onChange={event => setSort(event.target.value as typeof sort)}>
            <option value="updated">Last modified</option><option value="created">Recently created</option><option value="name">Name A–Z</option>
          </select>
          {!trashView && <div className="view-buttons">
            <button className="icon" aria-label="Card view" aria-pressed={!tree && settings.layout === 'grid'} onClick={() => changeView('grid')}><LayoutGrid /></button>
            <button className="icon" aria-label="List view" aria-pressed={!tree && settings.layout === 'list'} onClick={() => changeView('list')}><List /></button>
            <button className="icon" aria-label="Tree view" aria-pressed={tree} onClick={() => changeView('tree')}><GitBranch /></button>
          </div>}
        </div>
      </div>
      {tree && !trashView && <div className="tree-library-tools">
        <div className="track-filters" role="group" aria-label="Profile track filters"><button aria-pressed={activeTrack === 'all'} onClick={() => setTrack('all')}>All Masters</button>
          {forest.map(({ resume }) => <button key={resume.id} className="track-filter" data-form-tone={toneFor(resume)} aria-pressed={activeTrack === resume.id} onClick={() => setTrack(resume.id)}>{resume.name}</button>)}
        </div>
        <div className="flex wrap gap"><button onClick={() => setCollapsed(new Set())}>Expand all</button><button disabled={Boolean(search)} onClick={() => setCollapsed(new Set(resumes.map(item => item.id)))}>Collapse all</button><small className="muted">{rows.length} matching {rows.length === 1 ? 'resume' : 'resumes'}{search ? ' · matching ancestor paths expanded' : ''}</small></div>
      </div>}
      {error && !edit && <p className="notice error" role="alert">{error}</p>}
      {notice && <Toast key={notice} message={notice} dismiss={() => setNotice('')} />}
      {busy && <LoadingState inline title="Updating your library…" />}
      {trashView && <div className="trash-notice"><div><strong>20-day recovery</strong><p>Items in Trash are permanently deleted after 20 days, including their saved revisions, PDFs, and original files.</p></div>
        {trashed.length > 0 && <button className="danger" onClick={() => { setEmptyAcknowledged(false); setEmptying(true); }}>Empty Trash</button>}</div>}
      {rows.length === 0 ? <section className="empty-library">
        <div className="empty-icon"><FileText /></div>
        <h2>{query ? 'No matching resumes' : trashView ? 'Trash is empty' : archived ? 'No archived resumes' : 'Start your first resume'}</h2>
        {!query && !archived && !trashView && <p className="muted">Use New resume above to choose a template, or import an existing document.</p>}
      </section> : trashView ? <div className="trash-list">{rows.map(resume => <article className="trash-card" key={resume.id}>
        <div><strong>{resume.name}</strong><span className="track-badge">{resume.masterId ? 'Branch' : 'Master'}</span>
          <p className="muted">Deleted {formatDate(resume.deletedAt!)} · <span className={'trash-countdown' + (daysUntilPurge(resume) <= 3 ? ' urgent' : '')}>Purges in {daysUntilPurge(resume)} days</span></p>
        </div><div className="trash-card-actions"><button className="primary" disabled={busy} onClick={() => void work(async () => {
          await api('/resumes/' + resume.id + '/restore-trash', 'POST', { version: resume.version }); await reload(); setNotice('Resume restored with its saved versions and files.');
        })}>Restore</button><button className="danger" disabled={busy} onClick={() => setDeleting(resume)}>Delete permanently now</button></div>
      </article>)}</div> : tree ? <ul className="resume-tree" aria-label="Resume family trees">{visibleTree.map(node => treeNode(node, 0, node.resume))}</ul> : <div className={settings.layout === 'grid' ? 'resume-grid' : 'resume-list'}>
        {rows.map(resume => {
          const latest = files.find(file => file.resumeId === resume.id);
          const target = [resume.targetRole, resume.targetCompany].filter(Boolean).join(' · ');
          return <article className="resume-card" key={resume.id}>
            <button className="card-link" onClick={() => open(resume)}>
              <TemplateThumbnail id={resume.snapshot.template} />
              <span className="card-text"><strong>{resume.name}</strong><small>{target || templateFor(resume.snapshot.template).name}</small>
                <small className="muted">Edited {formatDate(resume.updatedAt)}{latest ? ' · PDF ' + formatDate(latest.createdAt) : ''}</small></span>
            </button>
            {actions(resume)}
          </article>;
        })}
      </div>}
    </section>
    <footer className="library-footer"><span className="muted">Your story. Thoughtfully organised.</span></footer>
    </div>
  </main>
  {deleting && <TrashDialog resume={deleting} branches={resumes.filter(item => item.masterId === deleting.id)} close={() => setDeleting(undefined)} trash={async () => {
    await api('/resumes/' + deleting.id + '/trash', 'POST', { version: deleting.version }); await reload(); setNotice('Moved to Trash. You have 20 days to restore this resume.');
  }} permanent={async () => {
    await api('/resumes/' + deleting.id + '?cascade=true&permanent=true&detachBranches=true&version=' + deleting.version, 'DELETE'); await reload(); setNotice('Resume permanently deleted.');
  }} />}
  {emptying && <Dialog role="alertdialog" title="Empty Trash permanently?" close={() => { if (!busy) setEmptying(false); }}>
    <p>Delete {trashed.length} resumes and all their saved revisions, PDFs and original files now? Surviving branches become standalone resumes.</p>
    <label className="toggle"><input type="checkbox" checked={emptyAcknowledged} onChange={event => setEmptyAcknowledged(event.target.checked)} />I understand this cannot be undone.</label>
    <div className="trash-dialog-actions"><button disabled={busy} onClick={() => setEmptying(false)}>Cancel</button><button className="danger-solid" disabled={busy || !emptyAcknowledged} onClick={() => void work(async () => {
      await api('/resumes/trash?confirmed=true', 'DELETE'); await reload(); setEmptying(false); setNotice('Trash emptied permanently.');
    })}>Empty Trash</button></div>{error && <p className="notice error" role="alert">{error}</p>}
  </Dialog>}
  {branch && <BranchDialog source={branch} parents={live} close={() => setBranch(undefined)} create={async details => {
    const created = await companyBranch(branch, branch.snapshot, details); await reload(); open(created);
  }} />}
  {modal === 'create' && <Dialog title="Create a resume" close={() => setModal('')}>
    <TextField label="Resume name" value={name} change={setName} hint="You can rename it later." />
    <SelectField label="Template" value={template} options={templates.map(template => ({ value: template.id, label: template.name }))} change={setTemplate} />
    <button className="primary" disabled={busy} onClick={() => void work(async () => {
      const resume = await createResume({ ...newDraft(template), name: name.trim() || 'Untitled resume' }); await reload(); open(resume);
    })}><Plus /> Create resume</button>
    {error && <p className="notice error" role="alert">{error}</p>}
  </Dialog>}
  {modal === 'import' && <ImportDialog close={() => setModal('')} apply={async (content, _replace, source, resumeId) => {
    const draft = newDraft();
    const imported = { ...draft, name: 'Imported resume', snapshot: { ...draft.snapshot, content: { ...draft.snapshot.content, ...content } } };
    const resume = await createResume(imported, resumeId).catch(async error => {
      if (!(error instanceof ApiError) || error.status !== 409) throw error;
      const saved = await api<Resume>('/resumes/' + resumeId);
      return api<Resume>('/resumes/' + resumeId, 'PUT', { version: saved.version, draft: imported });
    });
    if (source) await uploadOriginal(resume.id, source.file, source.id);
    await reload(); open(resume);
  }} />}
  {modal === 'backup' && <BackupDialog close={() => setModal('')} restored={() => void reload()} />}
  {history && <HistoryDialog resume={history} current={history.snapshot} close={() => setHistory(undefined)} restore={async revision => {
    await api('/resumes/' + history.id + '/revisions/' + revision.id + '/restore?version=' + history.version, 'POST');
    await reload(); setNotice('Revision restored as the working draft.');
  }} branch={async revision => {
    const resume = await editableCopy(history, revision.snapshot, history.name + ' variant', true); await reload(); open(resume);
  }} />}
  {edit && <Dialog title={edit.kind === 'rename' ? 'Rename resume' : 'Duplicate resume'} close={() => setEdit(undefined)}>
    <TextField label="Resume name" value={edit.name} change={name => setEdit({ ...edit, name })} />
    <button className="primary" disabled={busy || !edit.name.trim()} onClick={() => void work(async () => {
      if (edit.kind === 'rename') {
        await api('/resumes/' + edit.resume.id, 'PUT', { version: edit.resume.version, draft: { ...draftOf(edit.resume), name: edit.name.trim() } });
        await reload(); setEdit(undefined);
      } else {
        const resume = await editableCopy(edit.resume, edit.resume.snapshot, edit.name.trim(), false); await reload(); open(resume);
      }
    })}>{edit.kind === 'rename' ? 'Save name' : 'Create copy'}</button>
    {error && <p className="notice error" role="alert">{error}</p>}
  </Dialog>}
  </>;
}

