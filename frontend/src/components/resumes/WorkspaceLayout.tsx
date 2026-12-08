import { type ReactNode, useState } from 'react';
import { FileText, LogOut, Sun, Moon, Layers3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { development, errorText } from '../../services/api';
import { useAuth } from '../loginAuth/authContext';
import type { Resume, Settings } from '../../models/resume';
import { LoadingState, WorkspaceSkeleton } from './LoadingState';
import { notify } from './Notifications';

export type AppData = {
  owner: string; resumes: Resume[]; reload: () => Promise<void>; settings: Settings;
  updateSettings: (settings: Settings) => Promise<void>;
};
function Brand() {
  return <Link className="brand" to="/dashboard" aria-label="ResumeXSuite home"><span className="brand-mark"><Layers3 strokeWidth={1.8} /></span>
    <span><strong>ResumeX<span className="brand-light">Suite</span></strong><small>Dynamic Document Generation</small></span></Link>;
}
export function Header({ data, beforeSignOut }: { data?: AppData; beforeSignOut?: () => Promise<unknown> }) {
  const { signOut, owner } = useAuth();
  const [leaving, setLeaving] = useState(false);
  return <header className="site-header"><div className="site-inner">
    <Brand />
    <span className="header-context">YOUR CAREER, COMPOSED.</span>
    {(data || owner) && <div className="site-nav">
      {data && <button className="icon" title="Toggle appearance" aria-label="Toggle appearance"
        onClick={() => void data.updateSettings({ ...data.settings, theme: data.settings.theme === 'dark' ? 'light' : 'dark' }).catch(error => notify(errorText(error)))}>
        {data.settings.theme === 'dark' ? <Sun /> : <Moon />}
      </button>}
      <button className="quiet account-signout" disabled={leaving} aria-busy={leaving} aria-label={development ? 'Exit local workspace' : 'Sign out'} title={development ? 'Exit local workspace' : 'Sign out'} onClick={async () => {
        setLeaving(true);
        try {
          await beforeSignOut?.();
          await signOut();
          notify(development ? 'Local workspace closed.' : 'You’re signed out of ResumeXSuite.');
        } catch (error) { notify('Unable to sign out: ' + errorText(error)); }
        finally { setLeaving(false); }
      }}><LogOut /> <span>{development ? 'Exit local workspace' : 'Sign out'}</span></button>
    </div>}
  </div></header>;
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
