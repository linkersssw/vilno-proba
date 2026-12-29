import { useSyncExternalStore } from 'react';
import { elements, flowOf, headerParts, lookOn, ROOT, type ElementKind, type Look, type Node, type Page, type Tree } from '../core/model';
import * as ops from '../core/ops';
import type { Place } from '../core/ops';
import { samples } from '../core/samples';

export type Panel = 'add' | 'tree' | 'node' | 'look';
export type Device = 'desktop' | 'phone';
interface Snap { page: Page; selected: string | null }
export interface State extends Snap {
  sample: string;
  past: Snap[];
  future: Snap[];
  hover: string | null;
  panel: Panel;
  panelOpen: boolean;
  device: Device;
  /** Куди ляже наступний елемент, якщо людина натиснула «+». */
  target: Place | null;
  /** Відкрите віконце «+» просто на сторінці. */
  menu: boolean;
  /** Поки тягнуть: куди впаде, якщо відпустити. */
  drop: Place | null;
  dragging: boolean;
  /** Елемент, який зараз переносять. Коли тягнуть новий з панелі, тут порожньо. */
  lifted: string | null;
  /** Навели на щось у «Додати»: показуємо, куди воно ляже, якщо натиснути. */
  hint: Place | null;
  /** Показати це на сторінці, навіть якщо воно за краєм екрана. Щоразу новий об’єкт, щоб спрацювало й двічі поспіль. */
  reveal: { id: string } | null;
  slide?: { id: string; index: number };
  saved: boolean;
  note: Note | null;
}
interface Note { text: string; action?: { label: string; run: () => void } }

const storeKey = (sample: string) => `vilno-proba-3-${sample}`;
const CLIP = 'vilno-proba-3-clip';

function load(sample: string): Page {
  const fallback = samples[sample]!.make();
  try {
    return ops.repair(JSON.parse(localStorage.getItem(storeKey(sample)) ?? 'null'), fallback);
  } catch {
    return fallback;
  }
}

const fresh = (sample: string) => ({ sample, slide: undefined, page: load(sample), selected: null, past: [], future: [], hover: null, target: null, menu: false, drop: null, dragging: false, lifted: null, hint: null, reveal: null, saved: true, note: null });

const LAST = 'vilno-proba-3-last';
const first = localStorage.getItem(LAST) ?? '';
export const compact = matchMedia('(max-width: 920px)');
let state: State = { ...fresh(Object.hasOwn(samples, first) ? first : 'event'), panel: 'add', panelOpen: !compact.matches, device: compact.matches ? 'phone' : 'desktop' };
const listeners = new Set<() => void>();
let last = { tag: '', time: 0 };
let saving = 0;
let hiding = 0;

export const get = () => state;
export function set(change: Partial<State>) {
  state = { ...state, ...change };
  listeners.forEach(listen => listen());
}
export const useEditor = () => useSyncExternalStore(listen => { listeners.add(listen); return () => listeners.delete(listen); }, get);

function save() {
  clearTimeout(saving);
  if (state.saved) return;
  try {
    localStorage.setItem(storeKey(state.sample), JSON.stringify(state.page));
    set({ saved: true });
  } catch {
    note('Не вдалося зберегти: у браузері скінчилося місце.');
  }
}
addEventListener('pagehide', save);

export function note(text: string, action?: Note['action']) {
  set({ note: { text, action } });
  clearTimeout(hiding);
  hiding = window.setTimeout(() => set({ note: null }), action ? 7000 : 4000);
}

/** Єдиний шлях змінити сторінку. tag з’єднує набір тексту чи рух повзунка в одну дію для «Скасувати». */
export function change(page: Page | null | undefined, options: { select?: string | null; tag?: string } = {}) {
  if (!page || page === state.page) return;
  const now = Date.now();
  const same = !!options.tag && last.tag === options.tag && now - last.time < 1500 && state.past.length > 0;
  last = { tag: options.tag ?? '', time: now };
  const { selected } = state;
  clearTimeout(saving);
  saving = window.setTimeout(save, 500);
  set({
    page, future: [], saved: false, hint: null,
    // «Повернути» в повідомленні скасовує останню зміну. Сталася нова — кнопка вже була б не про те.
    note: state.note?.action ? null : state.note,
    past: same ? state.past : [...state.past.slice(-199), { page: state.page, selected }],
    selected: options.select === undefined ? selected : options.select,
  });
}

function travel(from: 'past' | 'future', to: 'past' | 'future') {
  const snap = state[from].at(-1);
  if (!snap) return;
  last.tag = '';
  clearTimeout(saving);
  saving = window.setTimeout(save, 500);
  // Повернулося видалене — його й вибираємо, щоб було видно, що саме повернулося.
  const back = snap.selected && !state.page.nodes[snap.selected] ? snap.selected : null;
  const selected = [back, state.selected, snap.selected].find(id => id && snap.page.nodes[id]) ?? null;
  set({ page: snap.page, selected, note: null, hint: null, reveal: back && selected === back ? { id: back } : null, [from]: state[from].slice(0, -1), [to]: [...state[to], { page: state.page, selected: state.selected }], saved: false, target: null, menu: false });
}
export const undo = () => travel('past', 'future');
export const redo = () => travel('future', 'past');

export function openSample(sample: string, reset = false) {
  if (reset) { clearTimeout(saving); localStorage.removeItem(storeKey(sample)); } else save();
  last.tag = '';
  localStorage.setItem(LAST, sample);
  set({ ...fresh(sample), panel: 'add', panelOpen: !compact.matches });
}

export function showPanel(panel: Panel, target: Place | null = null) {
  set({ panel, panelOpen: true, menu: false, target, hover: null, hint: null, reveal: state.selected && !target ? { id: state.selected } : null });
}

export function closePanel() {
  set({ panelOpen: false, menu: false, target: null, hover: null, hint: null });
  document.querySelector<HTMLButtonElement>(`.rail [data-panel="${state.panel}"]`)?.focus({ preventScroll: true });
}

export function select(id: string | null, from: 'page' | 'panel' | 'canvas' | 'typing' = 'page') {
  if (id === ROOT) id = null;
  // На полотні відкриваємо властивості, у «Будові» лишаємося в дереві.
  const keep = from === 'panel' || (state.panelOpen && state.panel === 'tree');
  const panel = keep ? state.panel : id ? 'node' : state.panel === 'node' ? 'add' : state.panel;
  const panelOpen = from === 'typing' ? !compact.matches : from === 'canvas' ? !!id : state.panelOpen;
  if (id === state.selected && panel === state.panel && panelOpen === state.panelOpen && !state.target && !state.menu && !state.hint) return;
  set({ selected: id, hover: null, target: null, hint: null, menu: false, panel, panelOpen, reveal: from === 'panel' && id ? { id } : null });
}

const looksEmpty = (node: Node) => node.kind === 'box' && node.children.length > 0 && !node.look.tone && !node.look.fill && !node.look.border && !node.photo;

/**
 * Що вибрати, коли натиснули сюди. Групи без тла й рамки не видно: людина бачить секцію або картку
 * й чекає саме її. Невидиму групу беруть подвійним натисканням, зі шляху вгорі або в «Будові».
 */
export function pickAt(id: string | null): string | null {
  const path = id && id !== ROOT ? ops.pathTo(state.page, id) : [];
  return path.findLast((at, i) => i === 0 || at === state.selected || !looksEmpty(state.page.nodes[at]!)) ?? null;
}
/** Подвійне натискання: на один рівень глибше від вибраного. */
export function pickDeeper(id: string) {
  const path = ops.pathTo(state.page, id);
  select(path[path.indexOf(state.selected ?? '') + 1] ?? id);
}

/** Новий елемент лягає туди, де натиснули «+», інакше — у вибрану порожню групу або одразу після вибраного. */
export function placeForNew(section: boolean): Place {
  const { page, selected, target } = state;
  if (target) return target;
  const root = page.nodes[ROOT];
  const end = { parent: ROOT, index: root?.kind === 'box' ? root.children.length : 0 };
  if (!selected) return end;
  const [top] = ops.pathTo(page, selected);
  if (section) return { beside: top!, side: 'bottom' };
  const node = page.nodes[selected]!;
  if (node.kind === 'box' && (selected === top || !node.children.length)) return { parent: selected, index: currentLook(node).reverse ? 0 : node.children.length };
  const parent = ops.parentOf(page, selected)!;
  return ops.besideChild(parent, selected, state.device);
}

/** Після появи тексту курсор одразу в ньому. */
export let focusNext: string | null = null;
export const focused = () => { focusNext = null; };

export function add(tree: Tree, place: Place) {
  const done = ops.insert(state.page, place, tree);
  if (!done) return;
  if (tree.node.kind === 'text') focusNext = done.id;
  change(done.page, { select: done.id });
  const kind = tree.node.kind;
  const section = kind === 'box' && !headerParts(done.page, done.page.nodes[done.id]);
  const panel = section ? 'add' : 'node';
  const panelOpen = kind === 'text' || section ? state.panelOpen && !compact.matches : true;
  set({ target: null, menu: false, drop: null, panelOpen, reveal: { id: done.id }, panel });
}
export const addKind = (kind: ElementKind, place = placeForNew(false)) => add(elements[kind].make(), place);

export function moveTo(id: string, place: Place) {
  change(ops.move(state.page, id, place), { select: id });
  set({ reveal: { id } });
}
/** Куди можна посунути вибране й чи це вбік. Рахуємо так, як видно на екрані: зворотний порядок міняє кінці місцями. */
export function steps() {
  const { page, selected, device } = state;
  const parent = selected ? ops.parentOf(page, selected) : undefined;
  if (!selected || !parent) return { across: false, back: null, next: null };
  const flip = !!lookOn(parent, device).reverse;
  const [back, next] = ([-1, 1] as const).map(by => ops.stepPlace(page, selected, flip ? -by as -1 | 1 : by));
  return { across: parent.id !== ROOT && flowOf(parent, device) !== 'column', back: back!, next: next! };
}
export function step(way: 'back' | 'next') {
  const place = steps()[way];
  if (place) moveTo(state.selected!, place);
}
export function copy() {
  if (!state.selected) return;
  localStorage.setItem(CLIP, JSON.stringify({ tree: ops.extract(state.page, state.selected), section: ops.isTop(state.page, state.selected) }));
  note('Скопійовано. Вставити: Ctrl+V.');
}
export function paste() {
  try {
    const clip = JSON.parse(localStorage.getItem(CLIP) ?? 'null') as { tree?: Tree; section?: boolean } | null;
    // Секція стає поруч із секцією, а не всередині неї.
    if (clip?.tree) add(clip.tree, placeForNew(!!clip.section));
  } catch { /* У буфері не наше — вставляти нічого. */ }
}
export function duplicate() {
  const done = state.selected && ops.duplicate(state.page, state.selected, state.device);
  if (!done) return;
  change(done.page, { select: done.id });
  set({ reveal: { id: done.id } });
}
export function remove() {
  const { page, selected } = state;
  const parent = selected && ops.parentOf(page, selected);
  if (!selected || !parent) return;
  const at = parent.children.indexOf(selected);
  const next = parent.children[at + 1] ?? parent.children[at - 1] ?? (parent.id === ROOT ? null : parent.id);
  change(ops.remove(page, selected), { select: next });
  set({ target: null, hint: null, menu: false, reveal: next ? { id: next } : null });
  note('Видалено.', { label: 'Повернути', run: undo });
}
export function group() {
  const done = state.selected && ops.wrap(state.page, state.selected);
  if (done) change(done.page, { select: done.id });
}
export function ungroup() {
  const { page, selected } = state;
  const node = selected ? page.nodes[selected] : undefined;
  if (node?.kind === 'box') change(ops.unwrap(page, node.id), { select: node.children[0] ?? null });
}

export const patch = (id: string, value: object, tag?: string) => change(ops.patch(state.page, id, value), { tag: tag && `${id}-${tag}` });

/** Ці властивості на телефоні можуть бути іншими. Решта спільна для обох екранів. */
const perDevice = new Set<keyof Look>(['layout', 'cols', 'gap', 'pad', 'padTop', 'padBottom', 'padSide', 'above', 'below', 'keep', 'stick', 'align', 'valign', 'reverse', 'height', 'size', 'textSize', 'ratio', 'hidden']);
export function setLook(id: string, value: Look, tag?: string) {
  const split = (phone: boolean) => Object.fromEntries(Object.entries(value).filter(([key]) => phone === (state.device === 'phone' && perDevice.has(key as keyof Look)))) as Look;
  let page = state.page;
  if (Object.keys(split(false)).length) page = ops.setLook(page, id, 'desktop', split(false));
  if (Object.keys(split(true)).length) page = ops.setLook(page, id, 'phone', split(true));
  change(page, { tag: tag && `${id}-${tag}` });
}
/** Прибирає зміну для телефона: далі тут знову те, що на комп’ютері. */
export const resetPhone = (id: string, keys: (keyof Look)[]) => change(ops.resetPhone(state.page, id, keys));
export const currentLook = (node: Node) => lookOn(node, state.device);

/** Сховане зникає зі сторінки, тому кажемо, де його потім шукати. */
export function hide(id: string, hidden: boolean) {
  const phone = state.device === 'phone';
  setLook(id, { hidden: phone ? hidden : hidden || undefined });
  if (hidden) note(`Сховано${phone ? ' на телефоні' : ''}. Лишилося в «Будові».`, { label: 'Повернути', run: undo });
}

const isTyping = (target: EventTarget | null) => {
  const el = target as HTMLElement | null;
  return !!el?.closest && (el.isContentEditable || !!el.closest('input:not([type=range]):not([type=color]), textarea, select'));
};

export function onKey(event: KeyboardEvent) {
  const typing = isTyping(event.target);
  // Клавіша, а не літера: в українській розкладці на місці Z стоїть «я».
  if (event.ctrlKey || event.metaKey) {
    if (event.code === 'KeyZ') { event.preventDefault(); if (event.shiftKey) redo(); else undo(); return; }
    if (event.code === 'KeyY') { event.preventDefault(); redo(); return; }
    if (event.code === 'KeyS') { event.preventDefault(); save(); return; }
    if (typing || !state.selected && event.code !== 'KeyV') return;
    if (event.code === 'KeyC' && !getSelection()?.toString()) { event.preventDefault(); copy(); }
    if (event.code === 'KeyX') { event.preventDefault(); copy(); remove(); }
    if (event.code === 'KeyV') { event.preventDefault(); paste(); }
    if (event.code === 'KeyD') { event.preventDefault(); duplicate(); }
    if (event.code === 'KeyG') { event.preventDefault(); if (event.shiftKey) ungroup(); else group(); }
    return;
  }
  if (event.altKey && state.selected) {
    // У тексті Alt зі стрілкою вбік належить самому тексту.
    const back = event.code === 'ArrowUp' || (event.code === 'ArrowLeft' && !typing);
    const next = event.code === 'ArrowDown' || (event.code === 'ArrowRight' && !typing);
    if (back || next) { event.preventDefault(); step(back ? 'back' : 'next'); return; }
  }
  if (event.key === 'Escape') {
    if (state.dragging) return;
    if (state.menu || state.target) set({ menu: false, target: null });
    else if (typing) (event.target as HTMLElement).blur();
    else if (state.panelOpen && (compact.matches || (event.target as Element)?.closest?.('.panel'))) closePanel();
    else if (state.selected) select(ops.parentOf(state.page, state.selected)?.id ?? null);
    return;
  }
  if (!typing && state.selected && (event.key === 'Delete' || event.key === 'Backspace')) { event.preventDefault(); remove(); }
}
