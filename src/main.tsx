import '@fontsource-variable/literata';
import '@fontsource-variable/onest';
import '@fontsource-variable/unbounded';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './editor/App.tsx';
import { loadPhotos } from './editor/photos.ts';
import './editor/editor.css';

// Фото читаємо до першого показу, інакше на мить видно місця без них.
const savedPhotos = await loadPhotos();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App savedPhotos={savedPhotos} />
  </StrictMode>,
);
