import { useId, useState, type ReactNode } from 'react';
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

export function Category({ title, children, open = false, badge }: { title: string; children: ReactNode; open?: boolean; badge?: string }) {
  const [show, toggle] = useState(open);
  return <section className="category">
    <button type="button" className="category-title" aria-expanded={show} onClick={() => toggle(!show)}>
      <Icon name="open" size={15} />{title}{badge && <span>{badge}</span>}
    </button>
    {show && <div className="category-body">{children}</div>}
  </section>;
}

/** Дрібні налаштування лишаються відкритими, поки людина ходить між елементами. */
const unfolded = new Set<string>();
export function More({ title = 'Ще', changed, children }: { title?: string; changed: boolean; children: ReactNode }) {
  return (
    <details className="more" open={unfolded.has(title)} onToggle={event => { if (event.currentTarget.open) unfolded.add(title); else unfolded.delete(title); }}>
      <summary>{title}{changed && <span>є зміни</span>}</summary>
      {children}
    </details>
  );
}

/** Саме поле файла. Кнопку навколо нього малює той, хто його показує. */
type PhotoPicker = { multiple?: false; onPick: (src: string) => void } | { multiple: true; onPick: (sources: string[]) => void };
export function PhotoInput(props: PhotoPicker) {
  return <input type="file" accept="image/*" multiple={props.multiple} onChange={async event => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    const sources: string[] = [];
    // На телефоні декодуємо лише одну велику світлину за раз.
    for (const file of files) {
      try { sources.push(await addPhoto(file)); } catch { note('Не вдалося прочитати фото. Спробуйте інше.'); }
    }
    if (!sources.length) return;
    if (props.multiple) props.onPick(sources);
    else props.onPick(sources[0]!);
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
