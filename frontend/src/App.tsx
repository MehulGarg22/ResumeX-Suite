import { HashRouter } from 'react-router-dom';
import MyRoutes from './components/routes/routes';
import { Notifications } from './components/resumes/Notifications';

export default function App() {
  return <HashRouter><MyRoutes /><Notifications /></HashRouter>;
}
