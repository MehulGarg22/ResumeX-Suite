import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './authContext';

export default function RouteGuard() {
  const { owner } = useAuth();
  const location = useLocation();
  return owner ? <Outlet /> : <Navigate to="/" replace state={{ from: location.pathname }} />;
}
