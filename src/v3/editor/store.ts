import { useSyncExternalStore } from 'react';
import { newId, elements, flowOf, hasZones, zoneOf, lookOn, ROOT, type ElementKind, type Look, type Node, type Page, type Tree } from '../core/model';
import * as ops from '../core/ops';
import type { Place } from '../core/ops';
import { samples } from '../core/samples';

export type Panel = 'add' | 'tree' | 'node' | 'look';
export type Device = 'desktop' | 'phone';
interface Snap { page: Page; selected: string | null }
export interface State extends Snap {
  sample: string;
  inspector: boolean;
  tablet: boolean;
  extra: string[];
  style?: { kind: Node['kind']; look: Look };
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

const fresh = (sample: string) => ({ sample, extra: [], slide: undefined, page: load(sample), selected: null, past: [], future: [], hover: null, target: null, menu: false, drop: null, dragging: false, lifted: null, hint: null, reveal: null, saved: true, note: null });

const LAST = 'vilno-proba-3-last';
const first = localStorage.getItem(LAST) ?? '';
export const compact = matchMedia('(max-width: 920px)');
let state: State = { ...fresh(Object.hasOwn(samples, first) ? first : 'event'), inspector: true, tablet: false, panel: 'add', panelOpen: !compact.matches, device: compact.matches ? 'phone' : 'desktop' };
if (!compact.matches) state.selected = firstSection(state.page);
function firstSection(page: Page) {
  const root = page.nodes[ROOT];
  return root?.kind === 'box' ? root.children.find(id => !page.nodes[id]?.look.hidden) ?? null : null;
}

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
export function change(page: Page | null | undefined, options: { select?: string | null; tag?: string; lock?: boolean } = {}) {
  if (!page || page === state.page) return;
  if (!options.lock && Object.values(state.page.nodes).some(item => item !== page.nodes[item.id] && lockedAt(item.id))) {
    note('Елемент заблоковано. Розблокуйте його в «Будові».');
    return;
  }
  const now = Date.now();
  const same = !!options.tag && last.tag === options.tag && now - last.time < 1500 && state.past.length > 0;
  last = { tag: options.tag ?? '', time: now };
  const { selected } = state;
  clearTimeout(saving);
  saving = window.setTimeout(save, 500);
  set({
    page, future: [], extra: options.select === undefined ? state.extra.filter(id => page.nodes[id]) : [],
    inspector: state.inspector || !!options.select, saved: false, hint: null,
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
  set({ page: snap.page, selected, extra: [], note: null, hint: null, reveal: back && selected === back ? { id: back } : null, [from]: state[from].slice(0, -1), [to]: [...state[to], { page: state.page, selected: state.selected }], saved: false, target: null, menu: false });
}
export const undo = () => travel('past', 'future');
export const redo = () => travel('future', 'past');

export function openSample(sample: string, reset = false) {
  if (reset) { clearTimeout(saving); localStorage.removeItem(storeKey(sample)); } else save();
  last.tag = '';
  localStorage.setItem(LAST, sample);
  const next = fresh(sample);
  set({ ...next, selected: compact.matches ? null : firstSection(next.page), panel: 'add', panelOpen: !compact.matches });
}

export function showPanel(panel: Panel, target: Place | null = null) {
  if (panel === 'node' && !compact.matches) {
    set({ inspector: true, target: null, menu: false });
    return;
  }
  set({ panel, panelOpen: true, menu: false, target, hover: null, hint: null, reveal: state.selected && !target ? { id: state.selected } : null });
}

export function closePanel() {
  set({ panelOpen: false, menu: false, target: null, hover: null, hint: null });
  document.querySelector<HTMLButtonElement>(`.rail [data-panel="${state.panel}"]`)?.focus({ preventScroll: true });
}

export function select(id: string | null, from: 'page' | 'panel' | 'canvas' | 'typing' = 'page') {
  if (id === ROOT) id = null;
  if (!compact.matches) {
    if (id === state.selected && !state.extra.length && state.inspector && !state.target && !state.menu && !state.hint && from === 'typing') return;
    set({ selected: id, extra: [], inspector: !!id || state.inspector, hover: null, target: null, hint: null, menu: false, reveal: from === 'panel' && id ? { id } : null });
    return;
  }
  // На полотні відкриваємо властивості, у «Будові» лишаємося в дереві.
  const keep = from === 'panel' || (state.panelOpen && state.panel === 'tree');
  const panel = keep ? state.panel : id ? 'node' : state.panel === 'node' ? 'add' : state.panel;
  const panelOpen = from === 'typing' ? !compact.matches : from === 'canvas' ? !!id : state.panelOpen;
  if (!state.extra.length && id === state.selected && panel === state.panel && panelOpen === state.panelOpen && !state.target && !state.menu && !state.hint) return;
  set({ selected: id, extra: [], hover: null, target: null, hint: null, menu: false, panel, panelOpen, reveal: from === 'panel' && id ? { id } : null });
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
  if (node.kind === 'box') return { parent: selected, index: currentLook(node).reverse ? 0 : node.children.length };
  const parent = ops.parentOf(page, selected)!;
  const place = ops.besideChild(parent, selected, state.device);
  if (parent.look.layout === 'columns') return { ...place, zone: zoneOf(parent, node) };
  return place;
}

/** Після появи тексту курсор одразу в ньому. */
export let focusNext: string | null = null;
export const focused = () => { focusNext = null; };

export function add(tree: Tree, place: Place) {
  const done = ops.insert(state.page, place, tree);
  if (!done) return;
  if (tree.node.kind === 'text') focusNext = done.id;
  change(done.page, { select: done.id });
  if (state.page !== done.page) { focusNext = null; return; }
  const kind = tree.node.kind;
  if (!compact.matches) {
    set({ target: null, menu: false, drop: null, reveal: { id: done.id } });
    return;
  }
  const section = kind === 'box';
  const panel = section ? 'add' : 'node';
  const panelOpen = kind !== 'text' && !section;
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
  if (!state.selected || lockedAt(state.selected)) return;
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
  if (state.page === page) return;
  set({ target: null, hint: null, menu: false, reveal: next ? { id: next } : null });
  note('Видалено.', { label: 'Повернути', run: undo });
}
export function group() {
  if (selection().some(lockedAt)) return;
  const done = state.selected && ops.groupNodes(state.page, selection());
  if (!done) note('Оберіть елементи всередині однієї секції або групи.');
  if (done) change(done.page, { select: done.id });
}
export function ungroup() {
  const { page, selected } = state;
  const node = selected ? page.nodes[selected] : undefined;
  if (node?.kind === 'box') change(ops.unwrap(page, node.id), { select: node.children[0] ?? null });
}

export const patch = (id: string, value: object, tag?: string) => change(ops.patch(state.page, id, value), { tag: tag && `${id}-${tag}` });

/** Ці властивості на телефоні можуть бути іншими. Решта спільна для обох екранів. */
const perDevice = new Set<keyof Look>(['fixed', 'layout', 'cols', 'gap', 'pad', 'padTop', 'padBottom', 'padSide', 'above', 'below', 'keep', 'stick', 'align', 'valign', 'reverse', 'height', 'size', 'textSize', 'ratio', 'hidden']);
export function setLook(id: string, value: Look, tag?: string) {
  const split = (phone: boolean) => Object.fromEntries(Object.entries(value).filter(([key]) => phone === (state.device === 'phone' && perDevice.has(key as keyof Look)))) as Look;
  let page = state.page;
  if (Object.keys(split(false)).length) {
    const common = split(false);
    page = common.cell !== undefined && ops.parentOf(page, id) ? ops.placeInCell(page, ops.parentOf(page, id)!, id, common.cell)
      : common.inline !== undefined ? ops.setButtonRow(page, id, common.inline)
      : common.layout || common.cols ? ops.arrange(page, id, common) : ops.setLook(page, id, 'desktop', common);
  }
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
    if (event.code === 'KeyG' && state.selected && (!typing || state.extra.length)) {
      event.preventDefault(); if (event.shiftKey) ungroup(); else group(); return;
    }
    if (typing || !state.selected && event.code !== 'KeyV') return;
    if (state.extra.length) return;
    if (event.code === 'KeyC' && !getSelection()?.toString()) { event.preventDefault(); copy(); }
    if (event.code === 'KeyX') { event.preventDefault(); copy(); remove(); }
    if (event.code === 'KeyV') { event.preventDefault(); paste(); }
    if (event.code === 'KeyD') { event.preventDefault(); duplicate(); }
    return;
  }
  if (event.altKey && state.selected && !state.extra.length) {
    // У тексті Alt зі стрілкою вбік належить самому тексту.
    const back = event.code === 'ArrowUp' || (event.code === 'ArrowLeft' && !typing);
    const next = event.code === 'ArrowDown' || (event.code === 'ArrowRight' && !typing);
    if (back || next) { event.preventDefault(); step(back ? 'back' : 'next'); return; }
  }
  if (event.key === 'Escape') {
    if (state.dragging) return;
    if (state.extra.length) set({ extra: [] });
    else if (state.menu || state.target) set({ menu: false, target: null });
    else if (typing) (event.target as HTMLElement).blur();
    else if ((event.target as Element)?.closest?.('.properties')) set({ inspector: false });
    else if (state.panelOpen && (compact.matches || (event.target as Element)?.closest?.('.panel'))) closePanel();
    else if (state.selected) select(ops.parentOf(state.page, state.selected)?.id ?? null);
    return;
  }
  if (!typing && !state.extra.length && state.selected && (event.key === 'Delete' || event.key === 'Backspace')) { event.preventDefault(); remove(); }
}

export const selection = () => state.selected ? [state.selected, ...state.extra] : [];
export const lockedAt = (id: string) => ops.pathTo(state.page, id).find(at => state.page.nodes[at]?.locked);

export function lock(id: string) {
  const ancestor = lockedAt(id);
  if (ancestor && ancestor !== id) { select(ancestor, 'panel'); return; }
  change(ops.patch(state.page, id, { locked: !ancestor || undefined }), { lock: true, select: id });
}

export function toggleSelection(id: string) {
  const { page, selected } = state;
  const parent = ops.parentOf(page, id);
  if (!selected || selected === parent?.id || ops.isTop(page, selected) && !ops.isTop(page, id)) { select(id, 'panel'); return; }
  if (!parent || parent.id === ROOT || parent !== ops.parentOf(page, selected)) {
    note('Вибирайте елементи одного рівня всередині секції чи групи.');
    return;
  }
  if (lockedAt(id) || lockedAt(selected)) { note('Спершу розблокуйте елемент.'); return; }
  const ids = selection();
  if (ids.includes(id)) ids.splice(ids.indexOf(id), 1);
  else ids.push(id);
  set({ selected: ids.shift() ?? null, extra: ids, inspector: true, menu: false, target: null, hover: null });
}

export function placeSelection(zone: Look['zone']) {
  if (!state.selected || !zone) return;
  const parent = ops.parentOf(state.page, state.selected);
  if (!parent || !hasZones(parent.look)) return;
  const next = selection().reduce((page, id) => ops.setLook(page, id, 'desktop', { zone }), state.page);
  change(next);
}

export function copyStyle(id: string) {
  const { kind, look } = state.page.nodes[id]!;
  set({ style: { kind, look } });
  note('Стиль скопійовано. Виберіть елемент того самого типу й натисніть «Застосувати стиль».');
}
export function pasteStyle() {
  const { page, style } = state;
  if (!style) return;
  change(selection().reduce((next, id) => next.nodes[id]?.kind === style.kind ? ops.applyStyle(next, id, style.look) : next, page));
}

interface Component { name: string; tree: Tree; section: boolean }
const LIBRARY = 'vilno-proba-3-components';
export function library(): Component[] {
  try {
    const raw: Component[] = JSON.parse(localStorage.getItem(LIBRARY) ?? '[]');
    return raw.filter(item => typeof item?.name === 'string' && item.tree?.node.component);
  } catch { return []; }
}

/** Компоненти в різних прикладах пов’язує тільки явна команда «Оновити всі». */
export function saveComponent(id: string, name: string, update = false) {
  const { page, sample } = state;
  const source = page.nodes[id]!;
  const key = (update && source.component) || newId();
  if (update && Object.values(page.nodes).some(item => item.component === key && item.id !== id &&
    (ops.isInside(page, item.id, id) || ops.isInside(page, id, item.id)))) {
    note('Копія вкладена у власний компонент. Спочатку від’єднайте її.');
    return;
  }
  const next = ops.patch(page, id, { component: key });
  const tree = ops.extract(next, id);
  const items = library().filter(item => item.tree.node.component !== key);
  const writes = new Map<string, string>();
  const sync = (base: Page) => Object.values(base.nodes).reduce((current, node) => {
    if (node.id === id || node.component !== key || !current.nodes[node.id]) return current;
    if (ops.pathTo(current, node.id).some(at => current.nodes[at]?.locked) ||
        Object.values(current.nodes).some(item => item.locked && ops.isInside(current, item.id, node.id))) return current;
    return ops.replaceComponent(current, node.id, tree);
  }, base);
  const rollback = new Map<string, string | null>();
  try {
    writes.set(LIBRARY, JSON.stringify([{ name, tree, section: ops.isTop(page, id) }, ...items]));
    if (update) for (const other of Object.keys(samples)) {
      if (other === sample) continue;
      const stored = localStorage.getItem(storeKey(other));
      if (!stored?.includes(key)) continue;
      const before = load(other);
      const after = sync(before);
      if (after !== before) writes.set(storeKey(other), JSON.stringify(after));
    }
    const result = update ? sync(next) : next;
    for (const [key, value] of writes) {
      rollback.set(key, localStorage.getItem(key));
      localStorage.setItem(key, value);
    }
    change(result);
    note(update ? 'Оновлено незаблоковані копії.' : 'Збережено в «Додати → Мої блоки».');
  } catch {
    rollback.forEach((value, key) => value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value));
    note('Бракує місця для збереження компонента.');
  }
}

export function forgetComponent(key: string) {
  try {
    localStorage.setItem(LIBRARY, JSON.stringify(library().filter(item => item.tree.node.component !== key)));
    note('Блок прибрано з бібліотеки. На сторінках він залишився.');
  } catch { note('Не вдалось змінити бібліотеку.'); }
}
