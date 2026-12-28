import { useId, useState } from 'react';
import { hex } from '../core/model';

/** Рядами: сірі, світлі, середні й темні відтінки тих самих кольорів. */
const ready = [
  '#ffffff', '#f4f4f2', '#dcdcd8', '#b3b3ae', '#80807b', '#4d4d49', '#262624', '#000000',
  '#fbe3e0', '#fdebd3', '#fdf5cc', '#e3f1d9', '#d8f0ec', '#dcebfa', '#e6e1f8', '#f9e0ec',
  '#d9483b', '#e8862e', '#f0c02f', '#5f9e45', '#2b9c8d', '#2f7fd0', '#7356c9', '#cf4a87',
  '#7d1f18', '#8a4510', '#7a5c08', '#2c5320', '#12544b', '#163f70', '#392673', '#74204a',
];

/** Готові кольори, поле для коду й вікно з будь-яким відтінком. */
export function Palette({ label, value, onChange }: { label: string; value: string | undefined; onChange: (color: string) => void }) {
  /** Поки код дописують, він ще не колір, тому живе окремо. */
  const [draft, setDraft] = useState<string | null>(null);
  const id = useId();
  const wrong = draft !== null && draft.trim() !== '' && !hex(draft);
  const pick = (color: string) => { setDraft(null); onChange(color); };

  return (
    <div className="palette" role="group" aria-label={label}>
      <div className="dots">{ready.map(color => <button type="button" key={color} style={{ background: color }} aria-label={color} title={color} aria-pressed={color === value} onClick={() => pick(color)} />)}</div>
      <div className="code">
        <label htmlFor={id}>Код</label>
        <input id={id} type="text" spellCheck={false} autoComplete="off" placeholder="#425c45" value={draft ?? value ?? ''} aria-invalid={wrong}
          onChange={event => { setDraft(event.target.value); const color = hex(event.target.value); if (color && color !== value) onChange(color); }} onBlur={() => setDraft(null)} />
        <input type="color" aria-label="Будь-який відтінок" title="Будь-який відтінок" value={value ?? '#ffffff'} onChange={event => pick(event.target.value)} />
      </div>
      {wrong && <p className="hint">Код — це 6 знаків: цифри й літери від a до f. Наприклад, #425c45.</p>}
    </div>
  );
}
