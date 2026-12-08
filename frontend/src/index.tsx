import { createRoot } from 'react-dom/client';
import App from './App';
import './ddg.css';
import './studio.css';

// Apply appearance before the first React paint, including authentication loaders.
try {
  const theme = localStorage.getItem('ddg:appearance');
  document.documentElement.dataset.theme = theme && ['light', 'dark', 'system'].includes(theme) ? theme : 'system';
} catch { document.documentElement.dataset.theme = 'system'; }
createRoot(document.getElementById('root')!).render(<App />);
