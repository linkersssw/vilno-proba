import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <main>
      <h1>Редактор Vilno</h1>
      <p>Починаємо з чистого аркуша. Тут буде новий редактор.</p>
    </main>
  </StrictMode>,
);
