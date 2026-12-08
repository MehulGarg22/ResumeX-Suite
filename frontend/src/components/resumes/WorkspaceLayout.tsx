import { type ReactNode } from 'react';
import { FileText, LogOut, Sun, Moon, Layers3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { development, errorText } from '../../services/api';
import { useAuth } from '../loginAuth/authContext';
import type { Resume, Settings } from '../../models/resume';
import { LoadingState, WorkspaceSkeleton } from './LoadingState';

export type AppData = {
  owner: string; resumes: Resume[]; reload: () => Promise<void>; settings: Settings;
  updateSettings: (settings: Settings) => Promise<void>;
};
function Brand() {
  return <Link className="brand" to="/dashboard" aria-label="ResumeXSuite home"><span className="brand-mark"><Layers3 strokeWidth={1.8} /></span>
    <span><strong>ResumeX<span className="brand-light">Suite</span></strong><small>Dynamic Document Generation</small></span></Link>;
}
export function Header({ data }: { data?: AppData }) {
  const { signOut } = useAuth();
  return <header className="site-header"><div className="site-inner">
    <Brand />
    <span className="header-context">YOUR CAREER, COMPOSED.</span>
    {data && <div className="site-nav">
      <button className="icon" title="Toggle appearance" aria-label="Toggle appearance"
        onClick={() => void data.updateSettings({ ...data.settings, theme: data.settings.theme === 'dark' ? 'light' : 'dark' }).catch(error => alert(errorText(error)))}>
        {data.settings.theme === 'dark' ? <Sun /> : <Moon />}
      </button>
      {!development && <button className="quiet" onClick={() => {
        if (confirm('Sign out and clear any local draft recovery copies from this browser?')) void signOut();
      }}><LogOut /> <span>Sign out</span></button>}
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
