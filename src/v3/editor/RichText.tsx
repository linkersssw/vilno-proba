import { useLayoutEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import type { ButtonNode, Run, TextNode } from '../core/model';
import { hasMark, join, linesOf, replaceRange, sameRuns, toggleMark, type Mark } from '../core/richText';
import { textTags } from '../core/View';
import { focused, focusNext, patch } from './store';

/*
 * Текст, який правлять просто на сторінці. Літери друкує сам браузер, а все інше (новий рядок, жирне, посилання,
 * вставлення) міняє шматки тексту, і вже з них будується сторінка. Тому чужа розмітка сюди не потрапляє.
 */

const lengthOf = (runs: Run[]) => runs.reduce((sum, run) => sum + run.text.length, 0);

/** Що зараз написано. Невідомі теги, які міг додати браузер, пропускаємо, а слова з них беремо. */
function read(host: HTMLElement): Run[] {
  const runs: Run[] = [];
  const walk = (node: globalThis.Node, look: Omit<Run, 'text'>) => {
    if (node.nodeType === 3) { runs.push({ ...look, text: (node.textContent ?? '').replace(/[\n\u200b]/g, '') }); return; }
    if (node.nodeType !== 1) return;
    const el = node as HTMLElement;
    const next = { ...look };
    if (el.tagName === 'B') next.bold = true;
    if (el.tagName === 'I') next.italic = true;
    if (el.dataset.link) next.link = el.dataset.link;
    el.childNodes.forEach(child => walk(child, next));
  };
  [...host.childNodes].forEach((child, i) => { if (i) runs.push({ text: '\n' }); walk(child, {}); });
  return join(runs);
}

function write(host: HTMLElement, runs: Run[], lineTag: string) {
  const doc = host.ownerDocument;
  host.replaceChildren(...(runs.length ? linesOf(runs).map(line => {
    const el = doc.createElement(lineTag);
    el.className = 'line';
    for (const run of line) {
      let node: globalThis.Node = doc.createTextNode(run.text);
      const around = (tag: string) => { const outer = doc.createElement(tag); outer.append(node); node = outer; return outer; };
      if (run.italic) around('i');
      if (run.bold) around('b');
      if (run.link) { const a = around('a'); a.dataset.link = run.link; a.setAttribute('href', '#'); }
      el.append(node);
    }
    if (!line.length) el.append(doc.createElement('br'));
    return el;
  }) : []));
}

const isTidy = (host: HTMLElement, lineTag: string) => [...host.childNodes].every(child => (child as HTMLElement).tagName === lineTag.toUpperCase())
  && !host.querySelector(`.line :not(b, i, a, br)`);

/** Місце курсора числом від початку тексту: воно переживає перебудову рядків. */
function offsetOf(host: HTMLElement, node: globalThis.Node, at: number): number {
  let total = 0;
  for (const [i, line] of [...host.childNodes].entries()) {
    if (i) total++;
    if (node === host) { if (i >= at) return i ? total - 1 : 0; } else if (line === node || line.contains(node)) {
      const range = host.ownerDocument.createRange();
      range.setStart(line, 0);
      range.setEnd(node, at);
      return total + range.toString().length;
    }
    total += line.textContent?.length ?? 0;
  }
  return total;
}

function pointAt(host: HTMLElement, offset: number): [globalThis.Node, number] {
  let left = offset;
  for (const line of host.childNodes) {
    const length = line.textContent?.length ?? 0;
    if (left <= length) {
      const walker = host.ownerDocument.createTreeWalker(line, 4);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const size = node.textContent!.length;
        if (left <= size) return [node, left];
        left -= size;
      }
      return [line, 0];
    }
    left -= length + 1;
  }
  return [host, host.childNodes.length];
}

export interface Range { from: number; to: number }
export function selectionIn(host: HTMLElement): Range | null {
  const selection = host.ownerDocument.getSelection();
  if (!selection?.rangeCount) return null;
  const range = selection.getRangeAt(0);
  if (!host.contains(range.startContainer) || !host.contains(range.endContainer)) return null;
  return { from: offsetOf(host, range.startContainer, range.startOffset), to: offsetOf(host, range.endContainer, range.endOffset) };
}
export function restore(host: HTMLElement, { from, to }: Range) {
  host.ownerDocument.getSelection()?.setBaseAndExtent(...pointAt(host, from), ...pointAt(host, to));
}

/** Позначити вибране жирним чи курсивом. Нічого не вибрано — весь текст. */
export function mark(host: HTMLElement, node: TextNode, name: Mark) {
  const range = selectionIn(host);
  const some = range && range.to > range.from ? range : { from: 0, to: lengthOf(node.runs) };
  patch(node.id, { runs: toggleMark(node.runs, some.from, some.to, name) });
  if (range) queueMicrotask(() => restore(host, range));
}
export const marked = (host: HTMLElement | null, node: TextNode, name: Mark) => {
  const range = host && selectionIn(host);
  const some = range && range.to > range.from ? range : { from: 0, to: lengthOf(node.runs) };
  return hasMark(node.runs, some.from, some.to, name);
};

interface HostProps { as: string; line: string; runs: Run[]; hint: string; single?: boolean; onChange: (runs: Run[]) => void; onMark?: (host: HTMLElement, mark: Mark) => void; attrs?: object }

function Host({ as: Tag, line, runs, hint, single, onChange, onMark, attrs }: HostProps) {
  const ref = useRef<HTMLElement>(null);
  const composing = useRef(false);
  const Any = Tag as 'div';

  useLayoutEffect(() => {
    const host = ref.current!;
    if (composing.current) return;
    if (sameRuns(read(host), runs) && isTidy(host, line)) return;
    const range = host.ownerDocument.activeElement === host ? selectionIn(host) : null;
    write(host, runs, line);
    if (range) restore(host, { from: Math.min(range.from, lengthOf(runs)), to: Math.min(range.to, lengthOf(runs)) });
  }, [runs, line]);

  function type(text: string) {
    const host = ref.current!;
    const range = selectionIn(host);
    if (!range) return;
    const next = replaceRange(runs, range.from, range.to, text);
    const at = range.from + text.length;
    write(host, next, line);
    restore(host, { from: at, to: at });
    onChange(next);
  }
  function sync() {
    const host = ref.current!;
    if (composing.current) return;
    const next = read(host);
    if (!isTidy(host, line)) {
      const range = selectionIn(host);
      write(host, next, line);
      if (range) restore(host, range);
    }
    onChange(next);
  }

  return (
    <Any
      {...attrs}
      ref={ref as never}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      role="textbox"
      aria-label={hint}
      aria-multiline={!single}
      data-hint={hint}
      data-blank={runs.length ? undefined : ''}
      onInput={sync}
      onCompositionStart={() => { composing.current = true; }}
      onCompositionEnd={() => { composing.current = false; sync(); }}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); if (!single) type('\n'); }
        if ((event.ctrlKey || event.metaKey) && (event.code === 'KeyB' || event.code === 'KeyI' || event.code === 'KeyU')) {
          event.preventDefault();
          if (event.code !== 'KeyU') onMark?.(ref.current!, event.code === 'KeyB' ? 'bold' : 'italic');
        }
      }}
      onPaste={(event: ClipboardEvent) => {
        event.preventDefault();
        const text = event.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n');
        type(single ? text.replace(/\s*\n\s*/g, ' ') : text.replace(/\n{2,}/g, '\n').replace(/\n$/, ''));
      }}
      onDrop={(event) => event.preventDefault()}
    />
  );
}

export function EditText({ node }: { node: TextNode }) {
  const { Tag, Line } = textTags(node);
  useLayoutEffect(() => {
    if (focusNext !== node.id) return;
    focused();
    // У рамці сторінки елемент уже стоїть, лишається перевести туди клавіатуру.
    const host = document.querySelector<HTMLIFrameElement>('.page-frame iframe')?.contentDocument?.getElementById(node.id);
    host?.ownerDocument.defaultView?.focus();
    host?.focus({ preventScroll: true });
  }, [node.id]);
  return (
    <Host as={Tag} line={Line} runs={node.runs} hint={node.role === 'body' || node.role === 'small' ? 'Пишіть тут' : 'Заголовок'}
      attrs={{ id: node.id, 'data-id': node.id, className: 'text', 'data-role': node.role, 'data-list': node.list }}
      onMark={(host, name) => mark(host, node, name)}
      onChange={runs => patch(node.id, { runs }, 'text')} />
  );
}

export function EditLabel({ node }: { node: ButtonNode }) {
  return <Host as="span" line="span" single runs={node.label ? [{ text: node.label }] : []} hint="Напис"
    attrs={{ className: 'label' }} onChange={runs => patch(node.id, { label: runs.map(run => run.text).join('') }, 'label')} />;
}
