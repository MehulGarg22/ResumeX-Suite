import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Navigate, Outlet, Route, Routes, useOutletContext } from 'react-router-dom';
import { all, api, development, errorText } from '../../services/api';
import type { Resume, Settings } from '../../models/resume';
import { AuthProvider, useAuth } from '../loginAuth/authContext';
import RouteGuard from '../loginAuth/RouteGuard';
import LandingPage from '../landingpage';
import Footer from '../footer/footer';
import { Dashboard } from '../resumes/Dashboard';
import { EditorRoute } from '../resumes/Editor';
import { LoadingScreen, Screen, type AppData } from '../resumes/WorkspaceLayout';

// Keep the initial HTML loading surface mounted through authentication AND data
// hydration. React never replaces it with a second startup animation.
function Ready({ children }: { children: ReactNode }) {
  useLayoutEffect(() => { document.getElementById('ddg-boot')?.remove(); }, []);
  return <>{children}</>;
}
function StartupLoading() {
  return document.getElementById('ddg-boot') ? null : <LoadingScreen />;
}

function Workspace() {
  const { owner } = useAuth();
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [settings, setSettings] = useState<Settings>();
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    Promise.all([all<Resume>('/resumes'), api<Settings>('/settings')]).then(([items, appearance]) => {
      if (active) { setResumes(items); setSettings(appearance); }
    }).catch(e => { if (active) setError(errorText(e)); });
    return () => { active = false; };
  }, [owner]);
  useEffect(() => {
    if (!settings) return;
    document.documentElement.dataset.theme = settings.theme;
    try { localStorage.setItem('ddg:appearance', settings.theme); } catch { /* Storage can be unavailable in private browsing. */ }
  }, [settings]);
  if (error) return <Unavailable message={error} />;
  if (!settings || !owner) return <StartupLoading />;
  const data: AppData = {
    owner, resumes, settings, reload: async () => setResumes(await all<Resume>('/resumes')),
    updateSettings: async next => setSettings(await api<Settings>('/settings', 'PUT', next)),
  };
  return <Ready><Outlet context={data} /></Ready>;
}

function Library() { return <Dashboard data={useOutletContext<AppData>()} />; }
function ResumeEditor() { return <EditorRoute data={useOutletContext<AppData>()} />; }

function Unavailable({ message }: { message: string }) {
  return <Ready><Screen title="Workspace unavailable"><p className="notice error" role="alert">{message}</p>
    <button onClick={() => location.reload()}>Retry</button></Screen></Ready>;
}

function Layout() {
  const { isLoading, error, owner } = useAuth();
  if (isLoading) return <StartupLoading />;
  return <>{development && error ? <Unavailable message={error} /> : owner ? <Outlet /> : <Ready><Outlet /></Ready>}<Footer /></>;
}

export default function MyRoutes() {
  return <AuthProvider><Routes><Route element={<Layout />}>
    <Route path="/" element={<LandingPage />} />
    <Route element={<RouteGuard />}><Route element={<Workspace />}>
      <Route path="/dashboard" element={<Library />} />
      <Route path="/resume/:resumeId" element={<ResumeEditor />} />
    </Route></Route>
    <Route path="*" element={<Navigate replace to="/dashboard" />} />
  </Route></Routes></AuthProvider>;
}
