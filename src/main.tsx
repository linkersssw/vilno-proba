import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Без нічого — новий універсальний редактор. «?1» і «?2» відкривають попередні варіанти.
const old = new URLSearchParams(location.search);
const { App } = old.has('1') ? await import('./v1/App') : old.has('2') ? await import('./v2/App') : await import('./v3/editor/App');
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
