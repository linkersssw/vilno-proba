import { useEffect, useRef, useState } from 'react';
import { Canvas } from './Canvas';
import './editor.css';
import { Flower, Icon } from './Icon';
import { copyEl, copySection, findEl, mapSection, moveEl, moveSection, removeEl, type El, type Page, type Section } from './model';
import { Panel } from './Panel';
import { samples } from './samples';

/** Що вибрано. Елемент знає свою секцію сам, тому тут або секція, або елемент. */
export type Pick = { kind: 'none' } | { kind: 'section'; id: string } | { kind: 'el'; id: string };
/** Куди додаємо: новий елемент у стовпчик або нову секцію на місце at. */
export type Adding = null | { section: string; column: number } | { at: number };

export interface Editor {
  page: Page;
  pick: Pick;
  adding: Adding;
  select: (pick: Pick) => void;
  add: (where: Adding) => void;
  insertEl: (el: El) => void;
  insertSection: (item: Section) => void;
  /** tag з’єднує набір тексту в одну дію для «Скасувати». */
  change: (next: Page, tag?: string) => void;
  move: (step: -1 | 1) => void;
  copy: () => void;
  remove: () => void;
}

const store = (key: string) => `vilno-proba-2-${key}`;
function load(key: string): Page {
  try {
    const saved = localStorage.getItem(store(key));
    if (saved) return JSON.parse(saved) as Page;
  } catch { /* Зіпсоване сховище — починаємо з прикладу. */ }
  return samples[key]!.make();
}

const NONE: Pick = { kind: 'none' };

export function App() {
  const [key, setKey] = useState('nails');
  const [page, setPage] = useState(() => load('nails'));
  const [past, setPast] = useState<Page[]>([]);
  const [future, setFuture] = useState<Page[]>([]);
  const [pick, setPick] = useState<Pick>(NONE);
  const [adding, setAdding] = useState<Adding>(null);
  const [phone, setPhone] = useState(false);
  const [saved, setSaved] = useState(true);
  const [note, setNote] = useState('');
  const last = useRef({ tag: '', time: 0 });

  function change(next: Page, tag = '') {
    const now = Date.now();
    const same = tag !== '' && last.current.tag === tag && now - last.current.time < 1500;
    last.current = { tag, time: now };
    if (!same) setPast([...past.slice(-99), page]);
    setFuture([]);
    setPage(next);
    setSaved(false);
  }

  function travel(from: Page[], setFrom: (pages: Page[]) => void, to: Page[], setTo: (pages: Page[]) => void) {
    const target = from.at(-1);
    if (!target) return;
    last.current.tag = '';
    setFrom(from.slice(0, -1));
    setTo([...to, page]);
    setPage(target);
    setSaved(false);
    setAdding(null);
  }
  const undo = () => travel(past, setPast, future, setFuture);
  const redo = () => travel(future, setFuture, past, setPast);

  const keys = useRef((_: KeyboardEvent) => {});
  keys.current = (event) => {
    if (event.key === 'Escape') { setAdding(null); setPick(NONE); }
    // Клавіша, а не літера: в українській розкладці на місці Z стоїть «я».
    if (!(event.ctrlKey || event.metaKey) || (event.code !== 'KeyZ' && event.code !== 'KeyY')) return;
    event.preventDefault();
    if (event.code === 'KeyY' || event.shiftKey) redo(); else undo();
  };
  useEffect(() => {
    const listen = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  useEffect(() => {
    if (saved) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(store(key), JSON.stringify(page));
        setSaved(true);
      } catch {
        setNote('У браузері скінчилося місце. Приберіть одне з фото.');
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [key, page, saved]);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(''), 4000);
    return () => clearTimeout(timer);
  }, [note]);

  function open(next: string, fresh = false) {
    if (fresh) localStorage.removeItem(store(next));
    else if (!saved) localStorage.setItem(store(key), JSON.stringify(page));
    setKey(next);
    setPage(load(next));
    setPast([]);
    setFuture([]);
    setPick(NONE);
    setAdding(null);
    setSaved(true);
  }

  const editor: Editor = {
    page, pick, adding, change,
    select: (next) => { setPick(next); setAdding(null); },
    add: setAdding,
    insertEl(el) {
      if (!adding || !('section' in adding)) return;
      change(mapSection(page, adding.section, item => ({ ...item, columns: item.columns.map((column, i) => (i === adding.column ? [...column, el] : column)) })));
      setAdding(null);
      setPick({ kind: 'el', id: el.id });
    },
    insertSection(item) {
      if (!adding || !('at' in adding)) return;
      change({ ...page, sections: page.sections.toSpliced(adding.at, 0, item) });
      setAdding(null);
      setPick({ kind: 'section', id: item.id });
    },
    move(step) {
      if (pick.kind === 'none') return;
      const next = pick.kind === 'el' ? moveEl(page, pick.id, step) : moveSection(page, pick.id, step);
      if (next) change(next);
    },
    copy() {
      if (pick.kind === 'el') {
        const at = findEl(page, pick.id);
        if (!at) return;
        const twin = copyEl(at.el);
        change(mapSection(page, at.section.id, item => ({ ...item, columns: item.columns.map((column, i) => (i === at.column ? column.toSpliced(at.index + 1, 0, twin) : column)) })));
        setPick({ kind: 'el', id: twin.id });
      } else if (pick.kind === 'section') {
        const index = page.sections.findIndex(item => item.id === pick.id);
        const twin = copySection(page.sections[index]!);
        change({ ...page, sections: page.sections.toSpliced(index + 1, 0, twin) });
        setPick({ kind: 'section', id: twin.id });
      }
    },
    remove() {
      if (pick.kind === 'el') {
        const at = findEl(page, pick.id);
        change(removeEl(page, pick.id));
        setPick(at ? { kind: 'section', id: at.section.id } : NONE);
        setNote('Елемент видалено. Повернути можна стрілкою «Скасувати» вгорі.');
      } else if (pick.kind === 'section') {
        change({ ...page, sections: page.sections.filter(item => item.id !== pick.id) });
        setPick(NONE);
        setNote('Секцію видалено. Повернути можна стрілкою «Скасувати» вгорі.');
      }
    },
  };

  return (
    <div className="editor">
      <header className="bar">
        <h1><Flower />Vilno</h1>
        <div className="switch" role="group" aria-label="Приклад сторінки">
          {Object.entries(samples).map(([name, sample]) => (
            <button type="button" key={name} aria-pressed={name === key} onClick={() => open(name)}>{sample.name}</button>
          ))}
        </div>
        <p className="state" role="status">{saved ? 'Збережено' : 'Зберігаємо…'}</p>
        <div className="tools">
          <button type="button" aria-label="Скасувати" title="Скасувати, Ctrl+Z" disabled={!past.length} onClick={undo}><Icon name="undo" /></button>
          <button type="button" aria-label="Повторити" title="Повторити, Ctrl+Y" disabled={!future.length} onClick={redo}><Icon name="redo" /></button>
        </div>
        <div className="switch" role="group" aria-label="Як показати сторінку">
          <button type="button" aria-label="Комп’ютер" title="Комп’ютер" aria-pressed={!phone} onClick={() => setPhone(false)}><Icon name="desktop" /></button>
          <button type="button" aria-label="Телефон" title="Телефон" aria-pressed={phone} onClick={() => setPhone(true)}><Icon name="phone" /></button>
        </div>
      </header>
      <Panel editor={editor} reset={() => open(key, true)} />
      <main className={phone ? 'stage is-phone' : 'stage'}>
        <Canvas editor={editor} sample={key} onKeyDown={(event) => keys.current(event)} />
      </main>
      {note && <p className="note" role="status">{note}</p>}
    </div>
  );
}
