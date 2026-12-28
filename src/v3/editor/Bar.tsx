import { useEffect, useState } from 'react';
import { kindName, type Page, type TextNode } from '../core/model';
import { parentOf, pathTo } from '../core/ops';
import { linkAt, setLink } from '../core/richText';
import { pageFrame } from './drag';
import { Icon, type IconName } from './Icon';
import { mark, marked, restore, selectionIn, type Range } from './RichText';
import { duplicate, patch, remove, select, set, step, steps, useEditor } from './store';

/**
 * Дії з вибраним. Смуга стоїть над сторінкою завжди на тому самому місці: не закриває сусідній текст,
 * і кнопка не тікає з-під курсора, коли елемент поїхав. Тому «вище» можна натиснути кілька разів поспіль.
 */
export function Bar() {
  const { page, selected } = useEditor();
  return (
    <div className="bar" role="toolbar" aria-label="Дії з вибраним" onMouseDown={event => { if (!(event.target as Element).closest('input')) event.preventDefault(); }}>
      {selected && page.nodes[selected] ? <Actions key={selected} page={page} id={selected} /> : <p>Натисніть на сторінці те, що хочете змінити.</p>}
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
        {linkAt(node.kind === 'text' ? node.runs : [], link.range.from, link.range.to) && tool('close', 'Прибрати посилання', () => saveLink(''), { word: 'Прибрати' })}
      </form>
    );
  }
  return <>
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
    {tool('copy', 'Дублювати, Ctrl+D', duplicate, { word: 'Дублювати' })}
    {tool('trash', 'Видалити, Delete', remove, { word: 'Видалити' })}
  </>;
}
