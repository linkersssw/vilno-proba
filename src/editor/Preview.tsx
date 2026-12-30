// Готовий сайт без редактора: посилання, меню й закріплена шапка працюють.

import { useEffect, useRef, useState } from 'react';
import type { PhotoBook } from '../core/looks.ts';
import type { Page } from '../core/model.ts';
import { Site } from '../core/Site.tsx';
import { Icon, useMedia } from './ui.tsx';

export function Preview({ page, photos, onClose }: { page: Page; photos: PhotoBook; onClose: () => void }) {
  const narrow = useMedia('(max-width: 699px)');
  const [asPhone, setAsPhone] = useState(false);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => back.current?.focus(), []);

  const framed = asPhone && !narrow;
  return (
    <div className={`preview ${framed ? 'preview-phone' : ''}`}>
      <div className="preview-page">
        <Site page={page} photos={photos} device={narrow || framed ? 'phone' : 'desktop'} />
      </div>
      <div className="preview-bar">
        <button ref={back} type="button" className="main-button" onClick={onClose}>Назад до редактора</button>
        {!narrow && (
          <div className="choice" role="group" aria-label="Пристрій">
            <button type="button" aria-pressed={!asPhone} onClick={() => setAsPhone(false)}><Icon name="desktop" />Комп’ютер</button>
            <button type="button" aria-pressed={asPhone} onClick={() => setAsPhone(true)}><Icon name="phone" />Телефон</button>
          </div>
        )}
      </div>
    </div>
  );
}
