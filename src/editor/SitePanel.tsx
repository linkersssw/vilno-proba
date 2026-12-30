// Усе, що стосується сайту цілком: спільний вигляд, новий сайт, копія у файлі.

import { useRef } from 'react';
import { CORNERS, FONTS, PALETTES } from '../core/looks.ts';
import type { Page, SiteLook } from '../core/model.ts';
import type { Commit } from './state.ts';
import { Choice, Field, Icon } from './ui.tsx';

export function SitePanel({ page, onCommit, onNew, onSave, onOpen, onHelp }: {
  page: Page;
  onCommit: Commit;
  onNew: () => void;
  onSave: () => void;
  onOpen: (file: File) => void;
  onHelp: () => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const set = (site: Partial<SiteLook>) => onCommit({ ...page, site: { ...page.site, ...site } });
  return (
    <div className="site-panel">
      <section>
        <h3>Вигляд сайту</h3>
        <p className="hint">Міняється в усіх блоках одразу.</p>
        <Field label="Кольори">
          <div className="palettes">
            {Object.entries(PALETTES).map(([key, color]) => (
              <button key={key} type="button" aria-pressed={page.site.palette === key} onClick={() => set({ palette: key })}>
                <i style={{ background: color.base }}>
                  <b style={{ background: color.dark }} />
                  <b style={{ background: color.accent }} />
                  <b style={{ background: color.soft }} />
                </i>
                {color.name}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Шрифти">
          <div className="fonts">
            {Object.entries(FONTS).map(([key, font]) => (
              <button key={key} type="button" aria-pressed={page.site.fonts === key} onClick={() => set({ fonts: key })}>
                <b style={{ fontFamily: font.head, fontWeight: font.weight }}>Жук</b>
                {font.name}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Кути">
          <Choice value={page.site.corners} options={Object.entries(CORNERS).map(([value, corner]) => ({ value, label: corner.name }))} onPick={(corners) => set({ corners })} />
        </Field>
      </section>
      <section>
        <h3>Твій сайт</h3>
        <p className="hint">Зберігається сам, але лише в цьому браузері. Телефон може його стерти, якщо довго не заходити, тому важливе збережи у файл.</p>
        <button type="button" className="wide-button" onClick={onSave}><Icon name="download" /> Зберегти копію у файл</button>
        <button type="button" className="wide-button" onClick={() => file.current?.click()}><Icon name="file" /> Відкрити з файлу</button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(event) => {
            const picked = event.target.files?.[0];
            event.target.value = '';
            if (picked) onOpen(picked);
          }}
        />
        <button type="button" className="wide-button" onClick={onNew}><Icon name="plus" /> Почати новий сайт</button>
        <button type="button" className="wide-button" onClick={onHelp}>Як користуватися</button>
      </section>
    </div>
  );
}
