import { useRef, useState } from 'react';
import { ROOT, type BoxNode, type FontKey, type Theme, type Look, type Step } from '../core/model';
import { contrast, fonts, themes } from '../core/theme';
import { Category, Check, Choice, Field, PhotoInput, Pick } from './controls';
import { ColorField, ColorGroup, Palette } from './Palette';
import { change, get, openSample, patch, setLook, useEditor } from './store';

const colors = { bg: 'Тло', tint: 'Відтінок', ink: 'Текст', accent: 'Акцент' } as const;
const fontNames = Object.fromEntries(Object.entries(fonts).map(([key, font]) => [key, font.name]));

/** Вигляд усієї сторінки. Власні кольори й шрифти елементів залишаються. */
export function LookPanel() {
  const { page, sample } = useEditor();
  const { theme } = page;
  const [open, setOpen] = useState<keyof typeof colors | null>(null);
  const give = (value: Partial<Theme>, tag?: string) => { const now = get().page; change({ ...now, theme: { ...now.theme, ...value } }, { tag }); };
  const same = (other: Theme) => (Object.keys(other) as (keyof Theme)[]).every(key => key === 'space' || key === 'size' || other[key] === theme[key]);

  const background = useRef<HTMLLabelElement>(null);
  const root = page.nodes[ROOT] as BoxNode;
  const mode = root.photo ? 'photo' : root.look.gradient ? 'gradient' : 'color';
  return <ColorGroup>
    <Category title="Фон сторінки" open>
      <Choice label="Заливка" value={mode} options={{ color: 'Колір', gradient: 'Градієнт', photo: 'Фото' }} onChange={value => {
        if (value === 'photo') { background.current?.querySelector('input')?.click(); return; }
        patch(ROOT, { photo: undefined, look: { ...root.look, gradient: value === 'gradient' ? theme.tint : undefined } });
      }} />
      <ColorField label="Колір тла" value={theme.bg} shown={theme.bg} onChange={bg => give({ bg: bg ?? '#ffffff' }, 'color-bg')} />
      {root.look.gradient && <ColorField label="Другий колір" value={root.look.gradient} shown={root.look.gradient} onChange={gradient => setLook(ROOT, { gradient })} />}
      <label ref={background} hidden={!root.photo} className={root.photo ? 'plain is-file' : undefined}>
        Замінити фото
        <PhotoInput onPick={photo => patch(ROOT, { photo, look: { ...root.look, gradient: undefined } })} />
      </label>
      <p className="hint">Фон видно там, де секція не має власного тла.</p>
    </Category>
    <Category title="Ширина та поля" open>
      <Pick label="Ширина вмісту" value={root.look.width ?? 'normal'} options={{ narrow: 'Вузько', normal: 'Звичайно', wide: 'Широко', full: 'До країв' }} onChange={width => setLook(ROOT, { width: width as Look['width'] })} />
      {root.look.width !== 'full' && <Choice label="Бічні поля" value={String(root.look.padSide ?? 2)} options={{ 0: 'Без', 1: 'S', 2: 'M', 3: 'L', 4: 'XL' }} onChange={value => patch(ROOT, { look: { ...root.look, padSide: Number(value) as Step } })} />}
    </Category>
    <Category title="Тема і палітра" open>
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
    </Category>
    <Category title="Стилі сайту">
      <p className="hint">Ці стилі діють на всю сторінку. Власні налаштування елементів збережуться.</p>
      <div className="pair">
        <Pick label="Заголовки" value={theme.heading} options={fontNames} onChange={heading => give({ heading: heading as FontKey })} />
        <Pick label="Текст" value={theme.body} options={fontNames} onChange={body => give({ body: body as FontKey })} />
      </div>
      <Check label="Жирні заголовки" value={theme.bold} onChange={bold => give({ bold })} />
      <Choice label="Кути" value={String(theme.round)} options={{ 0: 'Прямі', 1: 'Легкі', 2: 'Середні', 3: 'Круглі' }} onChange={round => give({ round: Number(round) as Theme['round'] })} />
      <Choice label="Відступи" value={String(theme.space)} options={{ 0: 'Щільно', 1: 'Звичайно', 2: 'Просторо' }} onChange={space => give({ space: Number(space) as Theme['space'] })} />
      <Choice label="Розмір тексту" value={String(theme.size)} options={{ 0: 'Менший', 1: 'Звичайний', 2: 'Більший' }} onChange={size => give({ size: Number(size) as Theme['size'] })} />
    </Category>
    <Category title="Адаптивність">
      <p className="hint">До якої ширини екрана застосовувати кожен вигляд</p>
      <div className="pair">
        <Pick label="Телефон" value={String(root.look.phoneMax ?? 640)} options={{ 560: '560 px', 640: '640 px', 720: '720 px' }} onChange={v => setLook(ROOT, { phoneMax: Number(v) as Look['phoneMax'] })} />
        <Pick label="Планшет" value={String(root.look.tabletMax ?? 960)} options={{ 900: '900 px', 960: '960 px', 1080: '1080 px' }} onChange={v => setLook(ROOT, { tabletMax: Number(v) as Look['tabletMax'] })} />
      </div>
    </Category>
    <Category title="Налаштування сторінки">
      <Field label="Назва сторінки" value={page.title} note="Її видно на вкладці браузера й у пошуку." onChange={title => change({ ...get().page, title }, { tag: 'title' })} />
      <p className="hint">Пісочниця: усе лежить лише у вашому браузері.<br />
        <button type="button" className="link" onClick={() => { if (confirm('Повернути початковий вигляд цього прикладу? Ваші зміни в ньому зникнуть.')) openSample(sample, true); }}>Повернути початковий вигляд</button><br />
        Попередні варіанти: <a href="?1">перший</a>, <a href="?2">другий</a>
      </p>
    </Category>
  </ColorGroup>;
}
