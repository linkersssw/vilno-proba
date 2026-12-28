import { useState } from 'react';
import type { FontKey, Theme } from '../core/model';
import { contrast, fonts, themes } from '../core/theme';
import { Check, Choice, Field, Pick } from './controls';
import { Palette } from './Palette';
import { kindName } from '../core/model';
import { change, get, openSample, set, useEditor } from './store';

const colors = { bg: 'Тло', tint: 'Відтінок', ink: 'Текст', accent: 'Акцент' } as const;
const fontNames = Object.fromEntries(Object.entries(fonts).map(([key, font]) => [key, font.name]));

/** Вигляд усієї сторінки. Елементи кольорів і шрифтів не знають, тому тут міняється все одразу. */
export function LookPanel() {
  const { page, sample, selected } = useEditor();
  const { theme } = page;
  const [open, setOpen] = useState<keyof typeof colors | null>(null);
  const give = (value: Partial<Theme>, tag?: string) => { const now = get().page; change({ ...now, theme: { ...now.theme, ...value } }, { tag }); };
  const same = (other: Theme) => (Object.keys(other) as (keyof Theme)[]).every(key => key === 'space' || key === 'size' || other[key] === theme[key]);

  return <>
    <h2>Вигляд сторінки</h2>
    <p className="lead">Міняється вся сторінка одразу.{selected && <> Щоб змінити лише вибране: <button type="button" className="link" onClick={() => set({ panel: 'node' })}>налаштувати «{kindName(page, selected)}»</button></>}</p>
    <div className="themes">
      {Object.entries(themes).map(([name, item]) => (
        <button type="button" key={name} aria-pressed={same(item)} onClick={() => give({ ...item, space: theme.space, size: theme.size })}>
          <span className="swatch" style={{ background: item.bg, color: item.ink, fontFamily: fonts[item.heading].css, fontWeight: item.bold ? 700 : 400 }}>Аа<i style={{ background: item.accent }} /><i style={{ background: item.tint }} /></span>{name}
        </button>
      ))}
    </div>
    <h3>Кольори</h3>
    <div className="colors">
      {(Object.keys(colors) as (keyof typeof colors)[]).map(key => (
        <button type="button" key={key} aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)}><i style={{ background: theme[key] }} />{colors[key]}</button>
      ))}
    </div>
    {open && <Palette key={open} label={colors[open]} value={theme[open]} onChange={color => give({ [open]: color }, `color-${open}`)} />}
    {contrast(theme.ink, theme.bg) < 4.5 && <p className="hint">Текст і тло надто схожі, тому на сторінці текст трохи сильніший.</p>}
    <div className="pair">
      <Pick label="Заголовки" value={theme.heading} options={fontNames} onChange={heading => give({ heading: heading as FontKey })} />
      <Pick label="Текст" value={theme.body} options={fontNames} onChange={body => give({ body: body as FontKey })} />
    </div>
    <Check label="Жирні заголовки" value={theme.bold} onChange={bold => give({ bold })} />
    <Choice label="Кути" value={String(theme.round)} options={{ 0: 'Прямі', 1: 'Легкі', 2: 'Середні', 3: 'Круглі' }} onChange={round => give({ round: Number(round) as Theme['round'] })} />
    <Choice label="Відступи" value={String(theme.space)} options={{ 0: 'Щільно', 1: 'Звичайно', 2: 'Просторо' }} onChange={space => give({ space: Number(space) as Theme['space'] })} />
    <Choice label="Розмір тексту" value={String(theme.size)} options={{ 0: 'Менший', 1: 'Звичайний', 2: 'Більший' }} onChange={size => give({ size: Number(size) as Theme['size'] })} />
    <Field label="Назва сторінки" value={page.title} note="Її видно на вкладці браузера й у пошуку." onChange={title => change({ ...get().page, title }, { tag: 'title' })} />
    <p className="hint">Пісочниця: усе лежить лише у вашому браузері.<br />
      <button type="button" className="link" onClick={() => { if (confirm('Повернути початковий вигляд цього прикладу? Ваші зміни в ньому зникнуть.')) openSample(sample, true); }}>Повернути початковий вигляд</button><br />
      Попередні варіанти: <a href="?1">перший</a>, <a href="?2">другий</a>
    </p>
  </>;
}
