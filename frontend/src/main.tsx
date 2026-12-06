import { useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { Archive, ArrowLeft, CloudDownload, Copy, Download, FileClock, FilePlus2, FileText, LayoutGrid, List, LogOut, Moon, Plus, Redo2, Save, Search, Sun, Undo2, Upload } from 'lucide-react';
import { all, api, ApiError, development, downloadBlob, errorText, fileDownload, initializeAuth, signIn, signOut, uploadOriginal } from './api';
import { ContentEditor } from './content';
import { DesignEditor, TemplateThumbnail } from './design';
import { CopyDialog, ExportDialog, HistoryDialog, photoData, RevisionDialog, saveRevision } from './history';
import { draftOf, draftSchema, id, type Content, type Draft, type Export, type Resume, type Settings, type Snapshot, type TemplateId } from './model';
import { PdfViewer, usePreview } from './preview';
import { checks } from './quality';
import { newDraft, templateFor, templates } from './templates';
import { BackupDialog, ImportDialog } from './transfer';
import { Dialog, SelectField, TextField } from './ui';
import { useDraft } from './useDraft';
import './ddg.css';

const defaultSettings: Settings = { theme: 'system', layout: 'grid' };
const formatDate = (time: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(time));
type AppData = {
  owner: string; resumes: Resume[]; reload: () => Promise<void>; settings: Settings;
  updateSettings: (settings: Settings) => Promise<void>;
};
function Brand() {
  return <div className="brand"><span className="brand-mark"><FileText strokeWidth={2.4} /></span>
    <span><strong>Dynamic Document Generation</strong><small>Resume builder</small></span></div>;
}
function Header({ data }: { data?: AppData }) {
  return <header className="site-header"><div className="site-inner">
    <Brand />
    {data && <div className="site-nav">
      <button className="icon" title="Toggle appearance" aria-label="Toggle appearance"
        onClick={() => void data.updateSettings({ ...data.settings, theme: data.settings.theme === 'dark' ? 'light' : 'dark' }).catch(error => alert(errorText(error)))}>
        {data.settings.theme === 'dark' ? <Sun /> : <Moon />}
      </button>
      {!development && <button className="quiet" onClick={() => {
        if (confirm('Sign out and clear any local draft recovery copies from this browser?')) void signOut(data.owner);
      }}><LogOut /> <span>Sign out</span></button>}
    </div>}
  </div></header>;
}
function Screen({ title, children }: { title: string; children?: ReactNode }) {
  return <><Header /><main className="screen"><div className="screen-card"><h1>{title}</h1>{children}</div></main></>;
}
function Login({ error }: { error?: string }) {
  const [failure, setFailure] = useState(error ?? '');
  return <Screen title="Sign in to your workspace">
    <p className="muted">Open your private resumes, variants, and saved PDFs.</p>
    <button className="primary" onClick={() => void signIn().catch(error => setFailure(errorText(error)))}>Sign in</button>
    {failure && <p className="notice error" role="alert">{failure}</p>}
  </Screen>;
}
async function createResume(draft: Draft, resumeId = id()) {
  return api<Resume>('/resumes', 'POST', { ...draftSchema.parse(draft), id: resumeId });
}
async function editableCopy(resume: Resume, snapshot: Snapshot, name: string, variant: boolean) {
  return createResume({
    ...draftOf(resume), snapshot, name, archived: false, masterId: variant ? resume.masterId ?? resume.id : null,
  });
}
function Dashboard({ data }: { data: AppData }) {
  const { resumes, reload, settings, updateSettings } = data;
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'updated' | 'created' | 'name'>('updated');
  const [archived, setArchived] = useState(false);
  const [modal, setModal] = useState<'create' | 'import' | 'backup' | ''>('');
  const [history, setHistory] = useState<Resume>();
  const [edit, setEdit] = useState<{ kind: 'rename' | 'duplicate'; resume: Resume; name: string }>();
  const [template, setTemplate] = useState<TemplateId>('classic');
  const [name, setName] = useState('');
  const [files, setFiles] = useState<Export[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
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
  const rows = resumes.filter(resume => resume.archived === archived && [resume.name, resume.targetCompany, resume.targetRole].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  rows.sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'created' ? b.createdAt.localeCompare(a.createdAt) : b.updatedAt.localeCompare(a.updatedAt));
  return <><Header data={data} /><main className="dashboard">
    <section className="dashboard-intro">
      <div><h1>Your resumes</h1><p className="muted">Create a master resume and tailor copies for individual roles.</p></div>
      <div className="flex wrap gap">
        <button onClick={() => setModal('import')}><Upload /> Import resume</button>
        <button className="primary" onClick={() => { setName(''); setTemplate('classic'); setModal('create'); }}><Plus /> New resume</button>
      </div>
    </section>
    <section aria-label="Resume library">
      <div className="library-toolbar">
        <div className="tabs filter-tabs">
          <button aria-pressed={!archived} onClick={() => setArchived(false)}>Active <span>{resumes.filter(item => !item.archived).length}</span></button>
          <button aria-pressed={archived} onClick={() => setArchived(true)}>Archived <span>{resumes.filter(item => item.archived).length}</span></button>
        </div>
        <div className="library-actions">
          <label className="search-field"><Search /><span className="sr-only">Search resumes</span><input value={query} placeholder="Search resumes" onChange={event => setQuery(event.target.value)} /></label>
          <select aria-label="Sort resumes" value={sort} onChange={event => setSort(event.target.value as typeof sort)}>
            <option value="updated">Last modified</option><option value="created">Recently created</option><option value="name">Name A–Z</option>
          </select>
          <div className="view-buttons">
            <button className="icon" aria-label="Card view" aria-pressed={settings.layout === 'grid'} onClick={() => void work(() => updateSettings({ ...settings, layout: 'grid' }))}><LayoutGrid /></button>
            <button className="icon" aria-label="List view" aria-pressed={settings.layout === 'list'} onClick={() => void work(() => updateSettings({ ...settings, layout: 'list' }))}><List /></button>
          </div>
        </div>
      </div>
      {error && !edit && <p className="notice error" role="alert">{error}</p>}
      {notice && <p className="notice" role="status">{notice}</p>}
      {rows.length === 0 ? <section className="empty-library">
        <div className="empty-icon"><FileText /></div>
        <h2>{query ? 'No matching resumes' : archived ? 'No archived resumes' : 'Start your first resume'}</h2>
        {!query && !archived && <button onClick={() => { setName(''); setTemplate('classic'); setModal('create'); }}><FilePlus2 /> Create blank resume</button>}
      </section> : <div className={settings.layout === 'grid' ? 'resume-grid' : 'resume-list'}>
        {rows.map(resume => {
          const latest = files.find(file => file.resumeId === resume.id);
          const target = [resume.targetRole, resume.targetCompany].filter(Boolean).join(' · ');
          return <article className="resume-card" key={resume.id}>
            <button className="card-link" onClick={() => open(resume)}>
              <TemplateThumbnail id={resume.snapshot.template} />
              <span className="card-text"><strong>{resume.name}</strong><small>{target || templateFor(resume.snapshot.template).name}</small>
                <small className="muted">Edited {formatDate(resume.updatedAt)}{latest ? ' · PDF ' + formatDate(latest.createdAt) : ''}</small></span>
            </button>
            <div className="card-actions">
              <button className="icon" aria-label={'View history for ' + resume.name} title="History" onClick={() => setHistory(resume)}><FileClock /></button>
              <button className="icon" aria-label={'Download latest PDF for ' + resume.name} title="Download latest PDF" disabled={busy || !latest} onClick={() => void work(async () => {
                if (latest) downloadBlob(await fileDownload('/resumes/' + resume.id + '/exports/' + latest.id + '/download'), latest.filename);
              })}><Download /></button>
              <details className="card-menu"><summary aria-label={'More actions for ' + resume.name}>More</summary>
                <div className="menu-popup">
                  <button onClick={() => setEdit({ kind: 'rename', resume, name: resume.name })}>Rename</button>
                  <button onClick={() => setEdit({ kind: 'duplicate', resume, name: resume.name + ' copy' })}>Duplicate</button>
                  <button disabled={busy} onClick={() => void work(async () => {
                    await api('/resumes/' + resume.id, 'PUT', { version: resume.version, draft: { ...draftOf(resume), archived: !resume.archived } });
                    await reload(); setNotice(resume.archived ? 'Resume restored.' : 'Resume archived.');
                  })}><Archive /> {resume.archived ? 'Restore' : 'Archive'}</button>
                  <button className="danger" onClick={() => {
                    if (confirm('Permanently delete this resume and its saved revisions, PDFs, and original files?')) void work(async () => {
                      await api('/resumes/' + resume.id + '?cascade=true', 'DELETE'); await reload();
                    });
                  }}>Delete</button>
                </div>
              </details>
            </div>
          </article>;
        })}
      </div>}
    </section>
    <footer className="library-footer"><button className="quiet" onClick={() => setModal('backup')}><CloudDownload /> Backup and restore</button></footer>
  </main>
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

function EditorRoute({ data }: { data: AppData }) {
  const { resumeId } = useParams();
  const [state, setState] = useState<{ resume?: Resume; error?: string }>({});
  const navigate = useNavigate();
  useEffect(() => {
    let active = true;
    setState({});
    api<Resume>('/resumes/' + resumeId).then(resume => { if (active) setState({ resume }); })
      .catch(error => { if (active) setState({ error: errorText(error) }); });
    return () => { active = false; };
  }, [resumeId]);
  if (!state.resume) return <Screen title={state.error || 'Opening resume…'}><button onClick={() => navigate('/')}>Back to resumes</button></Screen>;
  return <Editor key={state.resume.id} initial={state.resume} data={data} />;
}
function Editor({ initial, data }: { initial: Resume; data: AppData }) {
  const navigate = useNavigate();
  const state = useDraft(initial, data.owner);
  const { draft } = state;
  const [tab, setTab] = useState<'content' | 'design' | 'quality'>('content');
  const [mobile, setMobile] = useState<'editor' | 'preview'>('editor');
  const [modal, setModal] = useState<'revision' | 'history' | 'download' | 'copy' | 'import' | 'variant' | ''>('');
  const [photo, setPhoto] = useState<{ id: string; url?: string; error?: string }>();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const { snapshot } = draft;
  const photoId = snapshot.design.header.photo !== 'none' && !snapshot.content.hiddenFields.includes('photo') ? snapshot.content.photoId : null;
  useEffect(() => {
    let active = true;
    if (photoId) photoData(snapshot).then(url => { if (active) setPhoto({ id: photoId, url }); }).catch(error => {
      if (active) setPhoto({ id: photoId, error: errorText(error) });
    });
    return () => { active = false; };
  }, [photoId]);
  const matchingPhoto = photo?.id === photoId ? photo : undefined;
  const preview = usePreview(snapshot, matchingPhoto?.url, !photoId || Boolean(matchingPhoto?.url));
  const renderError = matchingPhoto?.error || preview.error;
  const issues = checks(snapshot, preview.shown, renderError);
  const group = draft.masterId ?? initial.id;
  const variants = data.resumes.filter(resume => resume.id === group || resume.masterId === group);
  const updateSnapshot = (snapshot: Snapshot) => state.change({ ...draft, snapshot });
  const back = async (destination: string) => {
    if (state.dirty()) {
      try { await state.save(); }
      catch { if (!confirm('Your changes are in this browser’s draft recovery. Leave the editor?')) return; }
    }
    void data.reload().catch(() => undefined);
    navigate(destination);
  };
  const capture = async () => {
    const image = photoId ? matchingPhoto?.url ?? await photoData(snapshot) : undefined;
    return preview.capture(snapshot, image);
  };
  const patch = (values: Partial<Draft>) => state.change({ ...draft, ...values });
  return <>
    <Header data={data} />
    <main className="editor-shell">
      <div className="editor-toolbar">
        <div className="editor-identity">
          <button className="icon" title="Back to resumes" aria-label="Back to resumes" onClick={() => void back('/')}><ArrowLeft /></button>
          <input className="resume-name" aria-label="Resume name" maxLength={300} value={draft.name} onChange={event => patch({ name: event.target.value })} />
          <select aria-label="Switch resume variant" value={initial.id} onChange={event => void back('/resume/' + event.target.value)}>
            {variants.map(resume => <option key={resume.id} value={resume.id}>{resume.id === group ? 'Master · ' : ''}{resume.name}</option>)}
            {!variants.some(item => item.id === initial.id) && <option value={initial.id}>{draft.name}</option>}
          </select>
        </div>
        <div className="editor-actions">
          <span className={'save-status ' + state.status.toLowerCase()} role="status">{state.status}</span>
          <button className="icon" disabled={!state.past} aria-label="Undo" title="Undo" onClick={state.undo}><Undo2 /></button>
          <button className="icon" disabled={!state.future} aria-label="Redo" title="Redo" onClick={state.redo}><Redo2 /></button>
          <button aria-label="Save draft" title="Save draft" onClick={() => void state.save().catch(error => setError(errorText(error)))}><Save /><span>Save</span></button>
          <button aria-label="Save named revision" title="Save named revision" onClick={() => setModal('revision')}><FileClock /><span>Revision</span></button>
          <button className="primary" onClick={() => setModal('download')}><Download /><span>Download</span></button>
        </div>
      </div>
      {(state.message || error || notice) && <div className="editor-notice">
        <p className={'notice' + (error || state.status === 'Conflict' ? ' error' : '')} role={error || state.status === 'Conflict' ? 'alert' : 'status'}>{state.message || error || notice}</p>
        {!development && /sign in/i.test(state.message || error) && <button onClick={() => void signIn().catch(error => setError(errorText(error)))}>Sign in again</button>}
        {state.status === 'Conflict' && <div className="flex wrap gap">
          <button onClick={() => { if (confirm('Replace browser edits with the copy currently saved in the cloud?')) void state.resolve(false).catch(error => setError(errorText(error))); }}>Use cloud draft</button>
          <button onClick={() => { if (confirm('Overwrite the newer cloud draft with your current browser edits?')) void state.resolve(true).catch(error => setError(errorText(error))); }}>Keep my edits</button>
        </div>}
      </div>}
      <div className="mobile-tabs tabs">
        <button aria-pressed={mobile === 'editor'} onClick={() => setMobile('editor')}>Editor</button>
        <button aria-pressed={mobile === 'preview'} onClick={() => setMobile('preview')}>Preview</button>
      </div>
      <div className={'editor-split show-' + mobile}>
        <section className="editor-panel" aria-label="Resume editor">
          <div className="editor-tabs tabs">
            <button aria-pressed={tab === 'content'} onClick={() => setTab('content')}>Content</button>
            <button aria-pressed={tab === 'design'} onClick={() => setTab('design')}>Design</button>
            <button aria-pressed={tab === 'quality'} onClick={() => setTab('quality')}>Checks <span>{issues.length}</span></button>
          </div>
          <div className="editor-scroll panel-stack">
            {tab === 'content' && <>
              <div className="editor-panel-heading"><h1>Resume content</h1>
                <button className="quiet" onClick={() => setModal('import')}><Upload /> Import</button>
              </div>
              <ContentEditor content={snapshot.content} change={content => updateSnapshot({ ...snapshot, content })}
                changePhoto={photoId => state.change(current => ({
                  ...current, snapshot: { ...current.snapshot, content: { ...current.snapshot.content, photoId } },
                }))} />
              <details className="disclosure"><summary>Variant and filing details</summary><div className="detail-body">
                <div className="field-grid">
                  <TextField label="Target role" value={draft.targetRole} change={targetRole => patch({ targetRole })} />
                  <TextField label="Target company" value={draft.targetCompany} change={targetCompany => patch({ targetCompany })} />
                </div>
                <TextField label="Job description" value={draft.jobDescription} change={jobDescription => patch({ jobDescription })} type="textarea" max={4000} />
                <TextField label="Internal notes" value={draft.notes} change={notes => patch({ notes })} type="textarea" max={4000} />
                <TextField label="Preferred PDF filename" value={draft.filename} change={filename => patch({ filename })} />
                <div className="flex wrap gap">
                  <button onClick={() => { setName(draft.name + ' variant'); setModal('variant'); }}><Plus /> Create variant</button>
                  <button onClick={() => setModal('copy')}><Copy /> Copy sections</button>
                  <button onClick={() => setModal('history')}><FileClock /> Open history</button>
                </div>
              </div></details>
              <p className="muted recovery-note">Unsaved edits can be recovered in this browser. Recovery copies may contain personal information and are cleared on sign-out.</p>
            </>}
            {tab === 'design' && <><h1>Resume design</h1><DesignEditor snapshot={snapshot} change={updateSnapshot} resumes={data.resumes.filter(resume => resume.id !== initial.id)} /></>}
            {tab === 'quality' && <>
              <h1>Document checks</h1>
              {issues.length ? <ul className="quality-list">{issues.map(issue => <li key={issue}>{issue}</li>)}</ul> : <p className="notice">No issues detected in the current draft.</p>}
            </>}
          </div>
        </section>
        <div className="preview-panel"><PdfViewer blob={preview.shown?.blob} pending={preview.pending && !renderError} error={renderError} /></div>
      </div>
    </main>
    {modal === 'download' && <ExportDialog initial={draft.filename || draft.name} capture={capture} save={state.save} resume={initial.id} close={() => setModal('')} />}
    {modal === 'revision' && <RevisionDialog close={() => setModal('')} save={async (name, notes) => {
      await state.save(); await saveRevision(initial.id, snapshot, name, notes); setNotice('Revision saved.');
    }} />}
    {modal === 'history' && <HistoryDialog resume={{ ...initial, ...draft }} current={snapshot} close={() => setModal('')}
      restore={async revision => {
        const latest = await state.save();
        const next = await api<Resume>('/resumes/' + initial.id + '/revisions/' + revision.id + '/restore?version=' + latest.version, 'POST');
        state.replace(next); setNotice('Revision restored as the working draft.');
      }} branch={async revision => {
        const saved = await state.save();
        const branch = await editableCopy(saved, revision.snapshot, saved.name + ' variant', true); await data.reload();
        setModal(''); navigate('/resume/' + branch.id);
      }} />}
    {modal === 'copy' && <CopyDialog resumes={data.resumes.filter(resume => resume.id !== initial.id)} original={snapshot} close={() => setModal('')}
      copy={async (source, selected) => {
        const latest = await state.save();
        state.replace(await api<Resume>('/resumes/' + initial.id + '/copy-sections', 'POST', {
          version: latest.version, sourceId: source.id, sourceVersion: source.version, sectionIds: selected,
        })); setNotice('Sections copied.');
      }} />}
    {modal === 'import' && <ImportDialog existing close={() => setModal('')} apply={async (content: Partial<Content>, replace, source) => {
      const merged = replace ? { ...snapshot.content, ...content } : {
        ...snapshot.content, personal: { ...content.personal, ...Object.fromEntries(Object.entries(snapshot.content.personal).filter(([, value]) => value.trim())) },
        sections: [...snapshot.content.sections, ...(content.sections ?? [])],
      };
      if (merged.sections.length > 40) throw new Error('Remove sections or select fewer before importing.');
      if (source) await uploadOriginal(initial.id, source.file, source.id);
      updateSnapshot({ ...snapshot, content: merged });
    }} />}
    {modal === 'variant' && <Dialog title="Create independent variant" close={() => setModal('')}>
      <TextField label="Variant name" value={name} change={setName} />
      <button className="primary" disabled={!name.trim()} onClick={async () => {
        try {
          const saved = await state.save();
          const variant = await editableCopy(saved, saved.snapshot, name.trim(), true);
          await data.reload(); setModal(''); navigate('/resume/' + variant.id);
        } catch (error) { setError(errorText(error)); }
      }}>Create variant</button>
      {error && <p className="notice error" role="alert">{error}</p>}
    </Dialog>}
  </>;
}

function App() {
  const [owner, setOwner] = useState<string>();
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [login, setLogin] = useState(false);
  const reload = async () => setResumes(await all<Resume>('/resumes'));
  useEffect(() => {
    initializeAuth().then(async authenticated => {
      if (!authenticated) { setLogin(true); return; }
      const session = await api<{ owner: string }>('/session');
      const [items, appearance] = await Promise.all([all<Resume>('/resumes'), api<Settings>('/settings')]);
      setOwner(session.owner); setResumes(items); setSettings(appearance);
    }).catch(error => {
      setError(errorText(error));
      if (!development && (!(error instanceof ApiError) || error.status === 401)) setLogin(true);
    }).finally(() => setBusy(false));
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);
  const updateSettings = async (next: Settings) => setSettings(await api<Settings>('/settings', 'PUT', next));
  if (busy) return <Screen title="Opening your workspace…" />;
  if (login) return <Login error={error} />;
  if (!owner) return <Screen title="Workspace unavailable"><p role="alert" className="notice error">{error}</p><button onClick={() => location.reload()}>Retry</button></Screen>;
  const data = { owner, resumes, reload, settings, updateSettings };
  return <HashRouter><Routes>
    <Route path="/" element={<Dashboard data={data} />} />
    <Route path="/resume/:resumeId" element={<EditorRoute data={data} />} />
    <Route path="*" element={<Dashboard data={data} />} />
  </Routes></HashRouter>;
}
createRoot(document.getElementById('root')!).render(<App />);
