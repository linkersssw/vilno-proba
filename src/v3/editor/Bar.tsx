import { useEffect, useRef, useState } from 'react';
import { kindName, type Page, type TextNode } from '../core/model';
import { parentOf, pathTo } from '../core/ops';
import { linkAt, setLink } from '../core/richText';
import { pageFrame, startDrag } from './drag';
import { Icon, type IconName } from './Icon';
import { mark, marked, restore, selectionIn, type Range } from './RichText';
import { group, lock, lockedAt, currentLook, duplicate, hide, patch, remove, select, set, showPanel, step, steps, useEditor } from './store';

/**
 * Стрілки лишаються на місці, тож «вище» можна натиснути кілька разів поспіль.
 * На телефоні дії під сторінкою, щоб до них можна було дотягтися великим пальцем.
 */
export function Bar() {
  const { page, selected, target, menu, extra } = useEditor();
  return (
    <div className="bar" role="toolbar" aria-label="Дії з вибраним" onMouseDown={event => { if (!(event.target as Element).closest('input, .other')) event.preventDefault(); }}>
      {target && !menu ? <p><Icon name="plus" size={17} />Виберіть секцію для цього місця</p>
        : selected && lockedAt(selected) ? <button type="button" onClick={() => lock(lockedAt(selected)!)}><Icon name="lock" />Розблокувати</button>
        : extra.length ? <><p>Вибрано {extra.length + 1}</p><button type="button" onClick={group}><Icon name="out" />Згрупувати</button><button type="button" onClick={() => set({ extra: [] })}><Icon name="close" />Скасувати вибір</button></>
        : selected && page.nodes[selected] ? <Actions key={selected} page={page} id={selected} />
        : <p><Icon name="cursor" size={17} />Виберіть елемент на сторінці, щоб змінити його</p>}
    </div>
  );
}

const pageDoc = () => pageFrame()?.contentDocument ?? null;

function Actions({ page, id }: { page: Page; id: string }) {
  const node = page.nodes[id]!;
  const path = pathTo(page, id);
  const [link, setLinkField] = useState<{ range: Range; value: string } | null>(null);
  const [, refresh] = useState(0);
  const host = () => pageDoc()?.getElementById(id) ?? null;
  // Жирне чи ні залежить від того, що позначено, а про це каже лише сама сторінка.
  useEffect(() => {
    const doc = node.kind === 'text' ? pageDoc() : null;
    if (!doc) return;
    const again = () => refresh(count => count + 1);
    doc.addEventListener('selectionchange', again);
    return () => doc.removeEventListener('selectionchange', again);
  }, [node.kind]);

  const { across, back, next } = steps();
  const tool = (icon: IconName, label: string, run: () => void, extra: { off?: boolean; on?: boolean; word?: string; className?: string } = {}) => (
    <button type="button" className={extra.className} aria-label={label} title={label} disabled={extra.off} aria-pressed={extra.on} onClick={run}><Icon name={icon} size={18} />{extra.word && <span>{extra.word}</span>}</button>
  );
  const textTools = (text: TextNode) => <>
    {tool('bold', 'Жирний, Ctrl+B', () => mark(host()!, text, 'bold'), { on: marked(host(), text, 'bold') })}
    {tool('italic', 'Курсив, Ctrl+I', () => mark(host()!, text, 'italic'), { on: marked(host(), text, 'italic') })}
    {tool('link', 'Посилання', () => {
      const all = text.runs.reduce((sum, run) => sum + run.text.length, 0);
      const range = selectionIn(host()!);
      const some = range && range.to > range.from ? range : { from: 0, to: all };
      setLinkField({ range: some, value: linkAt(text.runs, some.from, some.to) });
    })}
    <i />
  </>;
  function backToText(range: Range) {
    queueMicrotask(() => {
      const el = host();
      if (!el) return;
      el.ownerDocument.defaultView?.focus();
      el.focus({ preventScroll: true });
      restore(el, range);
    });
  }
  function saveLink(value: string) {
    if (node.kind === 'text' && link) patch(id, { runs: setLink(node.runs, link.range.from, link.range.to, value.trim()) });
    if (link) backToText(link.range);
    setLinkField(null);
  }

  if (link) {
    return (
      <form onSubmit={event => { event.preventDefault(); saveLink(link.value); }} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); backToText(link.range); setLinkField(null); } }}>
        <input autoFocus aria-label="Куди веде посилання" placeholder="Сайт, пошта або телефон" value={link.value} onChange={event => setLinkField({ ...link, value: event.target.value })} />
        {tool('check', 'Готово', () => saveLink(link.value), { word: 'Готово' })}
        {linkAt(node.kind === 'text' ? node.runs : [], link.range.from, link.range.to) && tool('trash', 'Прибрати посилання', () => saveLink(''), { word: 'Прибрати' })}
        {tool('close', 'Скасувати зміну посилання', () => { backToText(link.range); setLinkField(null); })}
      </form>
    );
  }
  return <>
    <button type="button" className="move-handle" title="Потягніть на нове місце або натисніть, щоб налаштувати"
      aria-label={`Налаштувати або перетягнути — ${kindName(page, id)}`} onPointerDown={event => startDrag(event.nativeEvent, { move: id })} onClick={() => showPanel('node')}>
      <Icon name="grip" size={22} />{node.kind !== 'text' && <b>{kindName(page, id)}</b>}
    </button>
    <nav className="path" aria-label="Що вибрано й де воно лежить">
      {path.map(at => (at === id
        ? <b key={at} aria-current="true">{kindName(page, at)}</b>
        : <button type="button" key={at} title="Вибрати це" onClick={() => select(at)} onPointerEnter={() => set({ hover: at })} onPointerLeave={() => set({ hover: null })}>{kindName(page, at)}</button>))}
    </nav>
    {path.length > 1 && tool('out', 'Вибрати групу навколо, Esc', () => select(parentOf(page, id)!.id), { className: 'is-out' })}
    {node.kind === 'text' && textTools(node)}
    {tool(across ? 'left' : 'up', across ? 'Перенести лівіше, Alt+←' : 'Перенести вище, Alt+↑', () => step('back'), { off: !back })}
    {tool(across ? 'right' : 'down', across ? 'Перенести правіше, Alt+→' : 'Перенести нижче, Alt+↓', () => step('next'), { off: !next })}
    <i />
    {tool('copy', 'Дублювати, Ctrl+D', duplicate, { word: 'Дублювати', className: 'direct' })}
    {tool('trash', 'Видалити, Delete', remove, { word: 'Видалити', className: 'direct' })}
    <OtherActions page={page} id={id} />
  </>;
}

function OtherActions({ page, id }: { page: Page; id: string }) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const parent = pathTo(page, id).at(-2);
  const hidden = !!currentLook(page.nodes[id]!).hidden;
  useEffect(() => {
    if (!open) return;
    const doc = pageDoc();
    const away = (event: Event) => {
      if (!(event.target as Element).closest('.other')) setOpen(false);
    };
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
      anchor.current?.focus();
    };
    document.addEventListener('pointerdown', away);
    doc?.addEventListener('pointerdown', away);
    document.addEventListener('keydown', cancel, true);
    doc?.addEventListener('keydown', cancel, true);
    return () => {
      document.removeEventListener('pointerdown', away);
      doc?.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', cancel, true);
      doc?.removeEventListener('keydown', cancel, true);
    };
  }, [open]);
  return <div className="other" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <button type="button" ref={anchor} aria-label="Інші дії" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="more" /></button>
    {open && <div className="actions-menu" onClick={() => setOpen(false)}>
      {parent && <button type="button" onClick={() => select(parent)}><Icon name="out" />Вибрати групу</button>}
      <button type="button" onClick={duplicate}><Icon name="copy" />Дублювати</button>
      <button type="button" onClick={() => hide(id, !hidden)}><Icon name={hidden ? 'eye' : 'hidden'} />{hidden ? 'Показати' : 'Сховати'}</button>
      <button type="button" onClick={remove}><Icon name="trash" />Видалити</button>
    </div>}
  </div>;
}
