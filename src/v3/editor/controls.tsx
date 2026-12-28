import { useId, type ReactNode } from 'react';
import { addPhoto } from './assets';
import { Icon } from './Icon';
import { note } from './store';

type Reset = false | (() => void);
interface ChoiceProps<T extends string> { label: string; value: T | undefined; options: Partial<Record<T, ReactNode>>; titles?: Partial<Record<T, string>>; reset?: Reset; onChange: (value: T) => void }

/** Кілька варіантів поруч. reset з’являється, коли на телефоні інакше, ніж на комп’ютері. */
export function Choice<T extends string>({ label, value, options, titles, reset, onChange }: ChoiceProps<T>) {
  return (
    <div className="group" role="group" aria-label={label}>
      <Label text={label} reset={reset} />
      <div className="choice">
        {(Object.entries(options) as [T, ReactNode][]).map(([key, show]) => (
          <button type="button" key={key} aria-pressed={key === value} aria-label={titles?.[key]} title={titles?.[key]} onClick={() => { if (key !== value) onChange(key); }}>{show}</button>
        ))}
      </div>
    </div>
  );
}

export function Label({ text, reset }: { text: string; reset?: Reset }) {
  return <h3>{text}{reset !== undefined && <span className="scope" title="Лише на телефоні"><Icon name="phone" size={16} /></span>}
    {reset && <button type="button" className="link reset" title="Як на комп’ютері" aria-label={`${text} як на комп’ютері`} onClick={reset}><Icon name="undo" size={16} />Скинути</button>}
  </h3>;
}

export function Check({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return <label className="check"><input type="checkbox" checked={value} onChange={event => onChange(event.target.checked)} />{label}</label>;
}

export function Field({ label, value, hint, note, onChange }: { label: string; value: string; hint?: string; note?: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} value={value} placeholder={hint} aria-describedby={note ? id + 'n' : undefined} onChange={event => onChange(event.target.value)} />
      {note && <p className="hint" id={id + 'n'}>{note}</p>}
    </div>
  );
}

/** «Ще» пам’ятає, відкрите воно чи ні, поки людина ходить між елементами: хто раз розгорнув, тому воно потрібне. */
let moreOpen = false;
export function More({ changed, children }: { changed: boolean; children: ReactNode }) {
  return (
    <details className="more" open={moreOpen} onToggle={event => { moreOpen = event.currentTarget.open; }}>
      <summary>Ще{changed && <span>є зміни</span>}</summary>
      {children}
    </details>
  );
}

/** Саме поле файла. Кнопку навколо нього малює той, хто його показує. */
export function PhotoInput({ onPick }: { onPick: (src: string) => void }) {
  return <input type="file" accept="image/*" onChange={async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try { onPick(await addPhoto(file)); } catch { note('Не вдалося прочитати це фото. Спробуйте інше.'); }
  }} />;
}

export function Pick({ label, value, options, onChange }: { label: string; value: string; options: Record<string, string>; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={event => onChange(event.target.value)}>
        {Object.entries(options).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </div>
  );
}
