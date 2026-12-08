import { useEffect, useState } from 'react';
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
  if (!settings || !owner) return <LoadingScreen />;
  const data: AppData = {
    owner, resumes, settings, reload: async () => setResumes(await all<Resume>('/resumes')),
    updateSettings: async next => setSettings(await api<Settings>('/settings', 'PUT', next)),
  };
  return <Outlet context={data} />;
}

function Library() { return <Dashboard data={useOutletContext<AppData>()} />; }
function ResumeEditor() { return <EditorRoute data={useOutletContext<AppData>()} />; }

function Unavailable({ message }: { message: string }) {
  return <Screen title="Workspace unavailable"><p className="notice error" role="alert">{message}</p>
    <button onClick={() => location.reload()}>Retry</button></Screen>;
}

function Layout() {
  const { isLoading, error } = useAuth();
  return <>{isLoading ? <LoadingScreen />
    : development && error ? <Unavailable message={error} /> : <Outlet />}<Footer /></>;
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
