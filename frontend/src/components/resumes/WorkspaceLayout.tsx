import { type ReactNode, useState, type MouseEvent } from 'react';
import { FileText, LogOut, Sun, Moon, Layers3, Menu, LayoutGrid, CloudDownload } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { development, errorText } from '../../services/api';
import { useAuth } from '../loginAuth/authContext';
import type { Resume, Settings } from '../../models/resume';
import { LoadingState, WorkspaceSkeleton } from './LoadingState';
import { notify } from './Notifications';
import { Dialog } from './ui';

export type AppData = {
  owner: string; resumes: Resume[]; reload: () => Promise<void>; settings: Settings;
  updateSettings: (settings: Settings) => Promise<void>;
};
function Brand({ onClick }: { onClick?: (event: MouseEvent<HTMLAnchorElement>) => void }) {
  return <Link className="brand" to="/dashboard" onClick={onClick} aria-label="ResumeXSuite home"><span className="brand-mark"><Layers3 strokeWidth={1.8} /></span>
    <span><strong>ResumeX<span className="brand-light">Suite</span></strong><small>Dynamic Document Generation</small></span></Link>;
}
export function Header({ data, beforeSignOut, openBackup }: { data?: AppData; beforeSignOut?: () => Promise<unknown>; openBackup?: () => void }) {
  const { signOut, owner } = useAuth();
  const [leaving, setLeaving] = useState(false);
  const [menu, setMenu] = useState(false);
  const navigate = useNavigate();
  const appearance = async () => {
    if (!data) return;
    try { await data.updateSettings({ ...data.settings, theme: data.settings.theme === 'dark' ? 'light' : 'dark' }); }
    catch (error) { notify(errorText(error)); }
  };
  const leave = async () => {
    setLeaving(true);
    try { await beforeSignOut?.(); await signOut(); setMenu(false); notify(development ? 'Local workspace closed.' : 'You’re signed out of ResumeXSuite.'); }
    catch (error) { notify('Unable to sign out: ' + errorText(error)); }
    finally { setLeaving(false); }
  };
  const library = async () => {
    try { await beforeSignOut?.(); setMenu(false); navigate('/dashboard'); }
    catch (error) { notify('Save your edits before leaving: ' + errorText(error)); }
  };
  return <><header className="site-header"><div className="site-inner">
    <Brand onClick={beforeSignOut ? event => { event.preventDefault(); void library(); } : undefined} />
    <span className="header-context">YOUR CAREER, COMPOSED.</span>
    {(data || owner) && <div className="site-nav">
      {data && <button className="icon desktop-account-action" title="Toggle appearance" aria-label="Toggle appearance" onClick={() => void appearance()}>
        {data.settings.theme === 'dark' ? <Sun /> : <Moon />}
      </button>}
      <button className="quiet account-signout desktop-account-action" disabled={leaving} aria-busy={leaving} aria-label={development ? 'Exit local workspace' : 'Sign out'} title={development ? 'Exit local workspace' : 'Sign out'} onClick={() => void leave()}><LogOut /> <span>{development ? 'Exit local workspace' : 'Sign out'}</span></button>
      <button className="icon mobile-menu-toggle" aria-label="Open workspace navigation" aria-haspopup="dialog" aria-expanded={menu} onClick={() => setMenu(true)}><Menu /></button>
    </div>}
  </div></header>
    {menu && <Dialog title="Workspace navigation" close={() => { if (!leaving) setMenu(false); }}>
      <nav className="workspace-mobile-nav" aria-label="Workspace">
        <button disabled={leaving} onClick={() => void library()}><LayoutGrid /> Resume library</button>
        {openBackup && <button onClick={() => { setMenu(false); openBackup(); }}><CloudDownload /> Backup and restore</button>}
        {data && <button onClick={() => void appearance()}><Sun /> Toggle appearance</button>}
        <button disabled={leaving} aria-busy={leaving} onClick={() => void leave()}><LogOut /> {development ? 'Exit local workspace' : 'Sign out'}</button>
      </nav>
    </Dialog>}
  </>;
}
export function Screen({ title, children, introduction }: { title: string; children?: ReactNode; introduction?: ReactNode }) {
  return <><Header /><main className={introduction ? 'auth-shell' : 'screen'}>
    {introduction && <aside className="auth-story">{introduction}</aside>}
    <div className={introduction ? 'auth-form-side' : ''}><div className="screen-card">
      {introduction && <><span className="auth-form-icon" aria-hidden="true"><FileText /></span><span className="eyebrow">WELCOME TO YOUR STUDIO</span></>}
      <h1>{title}</h1>{children}</div></div>
  </main></>;
}

export function LoadingScreen({ title = 'Opening your workspace…', editor = false }: { title?: string; editor?: boolean }) {
  return <><Header /><main className="loading-screen">
    <div className="loading-stage"><LoadingState title={title} heading description={editor ? 'Bringing your content and document preview together.' : 'Gathering your resume library and workspace preferences.'} />
      <WorkspaceSkeleton editor={editor} />
    </div>
  </main></>;
}
