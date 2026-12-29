import { createContext, useContext, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { hex } from '../core/model';
import { useEditor } from './store';
import { Icon } from './Icon';

/** Рядами: сірі, світлі, середні й темні відтінки тих самих кольорів. */
const ready = [
  '#ffffff', '#f4f4f2', '#dcdcd8', '#b3b3ae', '#80807b', '#4d4d49', '#262624', '#000000',
  '#fbe3e0', '#fdebd3', '#fdf5cc', '#e3f1d9', '#d8f0ec', '#dcebfa', '#e6e1f8', '#f9e0ec',
  '#d9483b', '#e8862e', '#f0c02f', '#5f9e45', '#2b9c8d', '#2f7fd0', '#7356c9', '#cf4a87',
  '#7d1f18', '#8a4510', '#7a5c08', '#2c5320', '#12544b', '#163f70', '#392673', '#74204a',
];

const RECENT = 'vilno-proba-3-colors';
function recentColors(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT) ?? '[]');
    return Array.isArray(list) ? list.filter(c => hex(c) === c).slice(0, 6) : [];
  } catch { return []; }
}
function remember(color: string) {
  const list = [color, ...recentColors().filter(c => c !== color)].slice(0, 6);
  try { localStorage.setItem(RECENT, JSON.stringify(list)); } catch { /* Палітра працює і без памʼяті. */ }
}

interface PaletteProps {
  label: string;
  value?: string;
  onChange: (color: string) => void;
  showTheme?: boolean;
  onReset?: () => void;
}

/** Поки код дописують, він ще не колір, тому живе окремо. */
export function Palette({ label, value, onChange, showTheme = true, onReset }: PaletteProps) {
  const { page: { theme } } = useEditor();
  const [draft, setDraft] = useState<string | null>(null);
  const [recent] = useState(recentColors);
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const palette = ref.current!;
    const body = palette.closest('.panel-body');
    if (body && palette.getBoundingClientRect().bottom > body.getBoundingClientRect().bottom) {
      const trigger = palette.previousElementSibling;
      (trigger?.matches('.tones, .colors, .paint-toggle') ? trigger : palette).scrollIntoView({ block: 'start' });
    }
  }, []);
  const wrong = draft !== null && draft.trim() !== '' && !hex(draft);
  const pick = (color: string) => { setDraft(null); remember(color); onChange(color); };
  const dots = (colors: string[], caption: string) => (
    <div className="swatches">
      <span>{caption}</span>
      <div className="dots">{colors.map((color, index) => <button type="button" key={index} style={{ background: color }} aria-label={color} title={color} aria-pressed={color === value} onClick={() => pick(color)} />)}</div>
    </div>
  );

  return (
    <div ref={ref} className="palette" role="group" aria-label={label}>
      <div className="code">
        <label htmlFor={id}>HEX</label>
        <input id={id} type="text" spellCheck={false} autoComplete="off" placeholder="#425c45" value={draft ?? value ?? ''} aria-invalid={wrong}
          onChange={event => { setDraft(event.target.value); const color = hex(event.target.value); if (color && color !== value) onChange(color); }}
          onBlur={() => { if (hex(draft)) remember(hex(draft)!); setDraft(null); }} />
        <input type="color" aria-label="Будь-який відтінок" title="Будь-який відтінок" value={value ?? '#ffffff'} onChange={event => pick(event.target.value)} />
      </div>
      {wrong && <p className="hint">Введіть 3 або 6 знаків, наприклад #425c45.</p>}
      {onReset && <button className="link auto-color" type="button" onClick={onReset}><Icon name="undo" size={16} />Автоматичний колір</button>}
      {showTheme && dots([theme.bg, theme.tint, theme.ink, theme.accent], 'Кольори теми')}
      {!!recent.length && dots(recent, 'Нещодавні')}
      {dots(ready, 'Палітра')}
    </div>
  );
}

const Colors = createContext<{ active: string; open: (id: string) => void } | null>(null);

/** Відкриваємо одну палітру за раз, щоб на телефоні не шукати наступне поле внизу. */
export function ColorGroup({ children }: { children: ReactNode }) {
  const [active, open] = useState('');
  return <Colors.Provider value={{ active, open }}>{children}</Colors.Provider>;
}

/** Одна й та сама кнопка кольору для тексту, тла, рамки та лінії. */
export function ColorField({ label, value, shown, onChange }: {
  label: string; value?: string; shown: string; onChange: (value?: string) => void;
}) {
  const { active, open } = useContext(Colors)!;
  const id = useId();
  const expanded = active === id;
  return <div className="paint">
    <button className="paint-toggle" type="button" aria-label={label} aria-expanded={expanded} onClick={() => open(expanded ? '' : id)}>
      <i style={{ background: value ?? shown }} />{label}<span>{value ?? 'Авто'}</span><Icon name="open" size={16} />
    </button>
    {expanded && <Palette label={label} value={value ?? shown} onChange={onChange}
      onReset={value ? () => { onChange(undefined); open(''); } : undefined} />}
    {value && shown !== value && <p className="hint">Для кращого контрасту на сторінці використано {shown}.</p>}
  </div>;
}
