import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// Offline shell for the installed app. Not inside an embedding frame, where service workers are refused.
if ('serviceWorker' in navigator && import.meta.env.PROD && !import.meta.env.VITE_EMBEDDED) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
