import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from './App';
import { Art } from './Art';
import { Icon, type IconName } from './Icon';
import { findEl, kinds, moveEl, sectionName, setEl, type El } from './model';
import pageCss from './page.css?inline';
import themesCss from '../themes.css?inline';

/** Жива сторінка в рамці. Тексти правлять просто на ній, а кнопки дій стоять біля вибраного. */
export function Canvas({ editor, sample, onKeyDown }: { editor: Editor; sample: string; onKeyDown: (event: KeyboardEvent) => void }) {
  const [doc, setDoc] = useState<Document | null>(null);
  const { page, pick } = editor;
  const listener = useRef(onKeyDown);
  listener.current = onKeyDown;

  useEffect(() => {
    if (!doc) return;
    const listen = (event: KeyboardEvent) => listener.current(event);
    doc.addEventListener('keydown', listen);
    return () => doc.removeEventListener('keydown', listen);
  }, [doc]);

  useEffect(() => {
    if (doc) doc.body.dataset.theme = page.theme;
  }, [doc, page.theme]);

  // Інший приклад починається згори, а не там, де догорнули попередній.
  useEffect(() => { doc?.defaultView?.scrollTo(0, 0); }, [doc, sample]);

  // Вибрали в панелі або щойно додали — показуємо це місце.
  const picked = pick.kind === 'none' ? '' : pick.id;
  useEffect(() => {
    const target = picked && doc?.querySelector(`[data-id="${picked}"]`);
    const view = doc?.defaultView;
    if (!target || !view) return;
    const box = target.getBoundingClientRect();
    if (box.top >= 0 && box.top <= view.innerHeight * .7) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    view.scrollTo({ top: view.scrollY + box.top - 90, behavior: calm ? 'auto' : 'smooth' });
  }, [doc, picked]);

  return (
    <div className="page-frame">
      <iframe
        title="Ваша сторінка"
        srcDoc={'<!DOCTYPE html><html lang="uk"><head><meta charset="utf-8"></head><body></body></html>'}
        onLoad={(event) => setDoc(event.currentTarget.contentDocument)}
      />
      {doc && createPortal(<style>{themesCss + pageCss}</style>, doc.head)}
      {doc && createPortal(<Sections editor={editor} />, doc.body)}
    </div>
  );
}

function Sections({ editor }: { editor: Editor }) {
  const { page, pick, adding, select, add } = editor;
  const pickedSection = pick.kind === 'section' ? pick.id : pick.kind === 'el' ? findEl(page, pick.id)?.section.id : undefined;

  function click(event: MouseEvent<HTMLElement>) {
    const target = event.target as Element;
    if (target.closest('button')) return;
    const el = target.closest<HTMLElement>('[data-el]')?.dataset.el;
    const item = target.closest<HTMLElement>('[data-section]')?.dataset.section;
    if (el) { if (pick.kind !== 'el' || pick.id !== el) select({ kind: 'el', id: el }); }
    else if (item) select({ kind: 'section', id: item });
    else select({ kind: 'none' });
  }

  return (
    <div className="page" onClick={click}>
      {page.sections.map((item, at) => {
        const active = pickedSection === item.id;
        const chosen = pick.kind === 'section' && active;
        return (
          <section key={item.id} data-id={item.id} data-section={item.id} data-tone={item.tone} data-active={active || undefined} data-chosen={chosen || undefined}>
            <span className="tag">Секція «{sectionName(item)}»</span>
            {chosen && <Tools editor={editor} name="секцію" up={at > 0} down={at < page.sections.length - 1} />}
            <div className="columns" data-count={item.columns.length}>
              {item.columns.map((column, i) => (
                <div className="column" key={i}>
                  {column.map(el => {
                    const on = pick.kind === 'el' && pick.id === el.id;
                    return (
                      <div key={el.id} className={`el el-${el.kind}`} data-id={el.id} data-el={el.id} data-chosen={on || undefined}>
                        {on && <Tools editor={editor} name={kinds[el.kind].name.toLowerCase()} up={!!moveEl(page, el.id, -1)} down={!!moveEl(page, el.id, 1)} />}
                        <Element el={el} set={(next, tag) => editor.change(setEl(page, next), `${el.id}-${tag}`)} />
                      </div>
                    );
                  })}
                  {(active || column.length === 0) && (
                    <button type="button" className="add-el" data-on={(adding && 'section' in adding && adding.section === item.id && adding.column === i) || undefined}
                      onClick={() => add({ section: item.id, column: i })}><Icon name="plus" size={18} />Додати елемент</button>
                  )}
                </div>
              ))}
            </div>
            {active && <button type="button" className="add-section" onClick={() => add({ at: at + 1 })}><Icon name="plus" size={18} />Секція</button>}
          </section>
        );
      })}
      {page.sections.length === 0 && <button type="button" className="add-first" onClick={() => add({ at: 0 })}><Icon name="plus" />Додати першу секцію</button>}
    </div>
  );
}

function Tools({ editor, name, up, down }: { editor: Editor; name: string; up: boolean; down: boolean }) {
  const tool = (icon: IconName, label: string, run: () => void, disabled = false) => (
    <button type="button" aria-label={`${label} ${name}`} title={label} disabled={disabled} onClick={run}><Icon name={icon} size={18} /></button>
  );
  return (
    <div className="tools" contentEditable={false}>
      {tool('up', 'Вище', () => editor.move(-1), !up)}
      {tool('down', 'Нижче', () => editor.move(1), !down)}
      {tool('copy', 'Скопіювати', editor.copy)}
      {tool('trash', 'Видалити', editor.remove)}
    </div>
  );
}

function Element({ el, set }: { el: El; set: (next: El, tag: string) => void }) {
  switch (el.kind) {
    case 'heading':
      return <Editable as={el.big ? 'h1' : 'h2'} value={el.text} hint="Заголовок" onChange={text => set({ ...el, text }, 'text')} />;
    case 'text':
      return <Editable as="p" value={el.text} hint="Натисніть і пишіть" lines onChange={text => set({ ...el, text }, 'text')} />;
    case 'photo':
      return <Photo src={el.src} shape={el.shape} />;
    case 'button':
      return <span className={el.quiet ? 'btn is-quiet' : 'btn'}><Editable value={el.text} hint="Напис на кнопці" onChange={text => set({ ...el, text }, 'text')} /></span>;
    case 'quote':
      return (
        <blockquote>
          <Editable as="p" value={el.text} hint="Що сказав клієнт" lines onChange={text => set({ ...el, text }, 'text')} />
          <Editable as="cite" value={el.author} hint="Ім’я" onChange={author => set({ ...el, author }, 'author')} />
        </blockquote>
      );
    case 'list':
      return (
        <ul>
          {el.rows.map(row => {
            const cell = (field: 'name' | 'note' | 'value', hint: string) => (
              <Editable value={row[field]} hint={hint} onChange={value => set({ ...el, rows: el.rows.map(item => (item.id === row.id ? { ...item, [field]: value } : item)) }, row.id + field)} />
            );
            return (
              <li key={row.id}>
                <span className="row-name">{cell('name', 'Назва')}</span>
                <b>{cell('value', 'Ціна чи час')}</b>
                <small data-empty={!row.note || undefined}>{cell('note', 'Уточнення')}</small>
              </li>
            );
          })}
        </ul>
      );
  }
}

function Photo({ src, shape }: { src: string; shape: string }) {
  if (!src) return <div className="photo is-empty" data-shape={shape}><Icon name="photo" size={32} /><span>Місце для фото</span></div>;
  if (src.startsWith('art:')) return <div className="photo" data-shape={shape}><Art name={src.slice(4)} /></div>;
  return <img className="photo" data-shape={shape} src={src} alt="" />;
}

interface EditableProps { as?: 'span' | 'p' | 'h1' | 'h2' | 'cite'; value: string; hint: string; lines?: boolean; onChange: (value: string) => void }

/** Текст, який правлять на місці. Сам пише в DOM лише чужі зміни, інакше курсор стрибав би на початок. */
function Editable({ as: Tag = 'span', value, hint, lines, onChange }: EditableProps) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (ref.current && ref.current.textContent !== value) ref.current.textContent = value;
  }, [value]);
  return (
    <Tag
      ref={ref as never}
      className="edit"
      data-hint={hint}
      role="textbox"
      aria-label={hint}
      aria-multiline={lines}
      spellCheck={false}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      onKeyDown={event => { if (event.key === 'Enter' && !lines) event.preventDefault(); }}
      onInput={event => {
        const box = event.currentTarget as HTMLElement;
        const text = box.textContent ?? '';
        if (!text.trim()) box.textContent = '';
        onChange(text.trim() ? text : '');
      }}
    />
  );
}
