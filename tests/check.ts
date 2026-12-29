/*
 * Робить зі сторінками-прикладами тисячі випадкових дій і стежить, щоб елементи не губилися, стара сторінка
 * не мінялася, збережене читалося, а текст на будь-якому тлі лишався видним. Запуск: npm test.
 */
import * as ops from '../src/v3/core/ops';
import { buttonPaint, colorsAt, menuFor } from '../src/v3/core/appearance';
import { ROOT, orderedChildren, zoneMenu, headerParts, hex, href, elements, box, button, image, iconOf, lookOn, smallWidth, text, type Look, type Page, type BoxNode, type Run } from '../src/v3/core/model';
import { samples } from '../src/v3/core/samples';
import { sections } from '../src/v3/core/presets';
import { pageCss, smallCols, stuckId } from '../src/v3/core/css';
import { themes, contrast, readable, fillVars } from '../src/v3/core/theme';
import * as rt from '../src/v3/core/richText';
/* Лише те, що тут треба від Node, щоб не додавати бібліотеку з його типами. */
declare const process: { env: Record<string, string | undefined>; exit(code: number): never };
let bad = 0, n = 0;
const ok = (c: unknown, m: string) => { n++; if (!c) { bad++; if (bad < 25) console.log('FAIL', m); } };
/* Випадок щоразу інший, але його можна повторити: SEED=число npm test. */
const seed = Number(process.env.SEED) || Date.now() % 1e9;
let state = seed;
const R = (k: number) => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * k);
};
const pick = <T,>(a: T[]) => a[R(a.length)]!;
function sound(p: Page, m: string) {
  const seen = new Set<string>();
  const go = (id: string) => { ok(!seen.has(id), m + ' двічі ' + id); seen.add(id); const x = p.nodes[id]; ok(x, m + ' нема ' + id); ok(x?.id === id, m + ' id');
    if (x?.kind === 'box') { if (x.look.cols) ok(x.look.cols.length >= 1 && x.look.cols.length <= 6 && x.look.cols.every(c => c >= 1), m + ' cols ' + x.look.cols); x.children.forEach(go); } };
  go(ROOT); ok(seen.size === Object.keys(p.nodes).length, m + ' сироти ' + (Object.keys(p.nodes).length - seen.size));
  ok((p.nodes[ROOT] as BoxNode).children.every(id => p.nodes[id]!.kind === 'box'), m + ' не секція вгорі');
}
const leaves = (p: Page) => Object.values(p.nodes).filter(x => x.kind !== 'box').map(x => x.id).sort().join();
for (const [k, s] of Object.entries(samples)) {
  for (let r = 0; r < 60; r++) {
    let p = s.make(); sound(p, k);
    for (let i = 0; i < 60; i++) {
      const before = JSON.stringify(p), ids = Object.keys(p.nodes).filter(x => x !== ROOT), id = pick(ids), to = pick(ids);
      const place: ops.Place = !ids.length ? { parent: ROOT, index: 0 } : R(2) ? { beside: to, side: pick(['top', 'bottom', 'left', 'right']) } : { parent: p.nodes[to]!.kind === 'box' ? to : ROOT, index: R(5) };
      const was = p, a = ids.length ? R(8) : 0; let q: Page | null | undefined;
      if (a === 0) q = ops.insert(p, place, R(2) ? pick(Object.values(elements)).make() : pick([...sections]).make())?.page;
      if (a === 1) q = ops.remove(p, id);
      if (a === 2 || a === 7) { q = ops.move(p, id, place); if (q) ok(leaves(q) === leaves(p), 'move губить елементи'); }
      if (a === 3) { const s = ops.stepPlace(p, id, pick([1, -1] as const)); q = s && ops.move(p, id, s); ok(!s || q, 'крок без руху'); if (q) ok(leaves(q) === leaves(p), 'step губить'); }
      if (a === 4) q = ops.duplicate(p, id)?.page;
      if (a === 5) q = ops.wrap(p, id)?.page;
      if (a === 6) q = ops.unwrap(p, id);
      ok(JSON.stringify(was) === before, 'дія ' + a + ' змінила стару сторінку');
      if (q) { p = q; sound(p, 'дія ' + a); }
      if (Object.keys(p.nodes).length > 250) break;
    }
    pageCss(p);
    ok(JSON.stringify(ops.repair(JSON.parse(JSON.stringify(p)), s.make())) === JSON.stringify(p) || Object.keys(ops.repair(JSON.parse(JSON.stringify(p)), s.make()).nodes).length === Object.keys(p.nodes).length, 'repair');
  }
}
const fb = samples.empty!.make();
{
  const p = ops.build('Шапка', fb.theme, [sections.find(section => section.name === 'Шапка')!.make()]);
  const id = (p.nodes[ROOT] as BoxNode).children[0]!;
  const header = p.nodes[id] as BoxNode;
  const { children } = header;
  const [logo, title, first, second, third] = children as [string, string, string, string, string];
  const original = JSON.stringify(p);
  ok(children.length === 5 && children.every(child => p.nodes[child]?.kind !== 'box'), 'шапка без зайвих груп');
  const menu = zoneMenu(p, header);
  ok(menu?.enabled && menu.items.join() === [first, second, third].join(), 'три кнопки в меню');
  const moved = ops.move(p, first, { parent: id, zone: 'center', index: 2 })!;
  ok(zoneMenu(moved, moved.nodes[id])?.items.join() === [first, second, third].join() && moved.nodes[first]!.look.zone === 'center', 'кнопка з центру лишається в меню');
  for (const zone of ['start', 'center'] as const) {
    const css = pageCss(ops.move(p, first, { parent: id, zone, index: 2 })!);
    ok(css.includes(`#${id}>.menu-toggle[aria-expanded=false]~.lane>#${first}{display:none!important}`), 'закрите меню ховає кнопку із зони ' + zone);
  }
  const back = ops.move(moved, first, { beside: second, side: 'right' })!;
  ok(orderedChildren(back, back.nodes[id] as BoxNode).join() === [logo, title, second, first, third].join(), 'кнопка перейшла до сусіда в іншу зону');
  const more = ops.insert(p, { parent: id, index: 5 }, button('Більше'))!;
  ok(zoneMenu(more.page, more.page.nodes[id])?.items.length === 4, 'нова кнопка потрапила в меню');
  const hidden = [first, second, third].reduce((now, at) => ops.setLook(now, at, 'phone', { hidden: true }), p);
  ok(!zoneMenu(hidden, hidden.nodes[id])?.enabled, 'сховане меню не має перемикача');
  const grouped = ops.groupNodes(p, [title, logo])!;
  ok((grouped.page.nodes[grouped.id] as BoxNode).children.join() === [logo, title].join(), 'групування зберегло порядок');
  ok(!ops.groupNodes(grouped.page, [first, logo]) && !ops.groupNodes(p, [id]), 'група лише з елементів одного рівня');
  const unwrapped = ops.unwrap(grouped.page, grouped.id)!;
  ok((unwrapped.nodes[id] as BoxNode).children.join() === children.join(), 'розібрали без втрат');
  const off = ops.setLook(p, id, 'desktop', { menu: false });
  ok(!zoneMenu(off, off.nodes[id])?.enabled, 'не згортати меню у шапці із зоною');
  const styled = ops.applyStyle(p, first, { fill: '#123456', hoverFill: '#654321', hover: 'lift', press: 'shrink', entrance: 'fade', zone: 'center' });
  const repaired = ops.repair(JSON.parse(JSON.stringify(styled)), fb);
  ok(repaired.nodes[first]?.look.zone === 'end' && repaired.nodes[first]?.look.fill === '#123456', 'копіювання стилю не переносить кнопку');
  const css = pageCss(repaired);
  ok(css.includes('appear-fade') && css.includes('#654321') && css.includes(':active') && css.includes('prefers-reduced-motion'), 'ефекти після відновлення');
  ok(JSON.stringify(p) === original, 'зміни шапки не переписують історію');
}
{
  const p = ops.build('Автоматично', fb.theme, [box({}, button('Перша'))]);
  const a = Object.values(p.nodes).find(node => node.kind === 'button')!.id;
  const id = ops.parentOf(p, a)!.id;
  const added = ops.insert(p, { beside: a, side: 'right' }, button('Друга'))!;
  const b = added.id;
  ok(ops.parentOf(added.page, b)?.id === id && added.page.nodes[a]!.look.inline && added.page.nodes[b]!.look.inline, 'дві кнопки в ряд без контейнера');
  const apart = ops.setButtonRow(added.page, b, false);
  ok(!apart.nodes[b]!.look.inline, 'кнопка окремо');
  const cols = ops.arrange(apart, id, { layout: 'columns', cols: [1, 2] });
  ok(cols.nodes[a]?.look.zone === 'start' && cols.nodes[b]?.look.zone === 'end', 'наявні елементи розподілено по колонках');
  const more = ops.insert(cols, { beside: a, side: 'top' }, text('title', 'Назва'))!;
  ok(more.page.nodes[more.id]?.look.zone === 'start' && ops.parentOf(more.page, more.id)?.id === id, 'у колонці додається без вкладень');
  const free = ops.arrange(cols, id, { layout: 'free' });
  const one = ops.placeInCell(free, free.nodes[id] as BoxNode, a, 9);
  const two = ops.placeInCell(one, one.nodes[id] as BoxNode, b, 9);
  ok(!two.nodes[a]?.look.cell && two.nodes[b]?.look.cell === 9 && one.nodes[a]?.look.cell === 9, 'елементи не накладаються у вільній сітці');
  ok(lookOn(two.nodes[id]!, 'phone').layout === 'column', 'вільне розміщення на телефоні переходить у стовпчик');
  const media = ops.setLook(two, ROOT, 'desktop', { phoneMax: 720, tabletMax: 1080 });
  const saved = ops.repair(JSON.parse(JSON.stringify(media)), fb);
  ok(pageCss(saved).includes('max-width:720px') && pageCss(saved).includes('max-width:1080px'), 'контрольні точки зберігаються');
  const copy = ops.duplicate(more.page, id)!;
  const changed = ops.patch(copy.page, a, { label: 'Зміна', link: '#' + id });
  const updated = ops.replaceComponent(changed, copy.id, ops.extract(changed, id));
  sound(updated, 'після оновлення компонента');
  ok(Object.values(updated.nodes).some(item => item.kind === 'button' && item.label === 'Зміна' && item.link === '#' + copy.id), 'посилання всередині компонента йде за копією');
  ok(leaves(changed) === leaves(copy.page), 'оновлення не змінює оригінал');
}

{
  const card = samples.card!.make();
  const photo = Object.values(card.nodes).find(node => node.kind === 'image')!;
  const { id, src, alt, focus } = photo;
  const extra = { src: 'photo-test', alt: 'Друге', focus: [20, 70] as [number, number] };
  const slider = ops.setPhotos(card, id, [{ src, alt, focus }, extra]);
  const saved = ops.repair(JSON.parse(JSON.stringify(slider)), fb).nodes[id];
  ok(!photo.slides && saved?.kind === 'image' && saved.slides?.[0]?.focus[0] === 20, 'фото зберігаються окремо');
  const moved = ops.setPhotos(slider, id, [extra, { src, alt, focus }]);
  const first = moved.nodes[id];
  ok(first?.kind === 'image' && first.alt === extra.alt && first.slides?.[0]?.src === src, 'порядок фото');
  const single = ops.setPhotos(moved, id, [extra]).nodes[id];
  ok(single?.kind === 'image' && !single.slides && single.src === extra.src && single.look === photo.look, 'назад до одного фото');
  const broken = ops.repair(ops.patch(slider, id, { slides: [null, {}, extra], seconds: -1 }), fb).nodes[id];
  ok(broken?.kind === 'image' && broken.slides?.length === 1 && !broken.seconds, 'зіпсовані фото й час');
}
{
  const base = ops.build('Порядок', fb.theme, [box({ layout: 'grid', cols: [1, 1] }, image(), image())]);
  const parent = (base.nodes[ROOT] as BoxNode).children[0]!;
  const reversed = ops.setLook(base, parent, 'phone', { reverse: true });
  const [a, b] = (reversed.nodes[parent] as BoxNode).children;
  const place = { beside: b!, side: 'bottom', device: 'phone' } as const;
  const added = ops.insert(reversed, place, image())!;
  const order = (page: Page) => (page.nodes[parent] as BoxNode).children.join();
  ok(order(added.page) === [a, added.id, b].join(), 'на телефоні вставляємо після видимого сусіда без нової групи');
  const copy = ops.duplicate(reversed, b!, 'phone')!;
  ok(order(copy.page) === [a, copy.id, b].join(), 'копія йде після вибраного у зворотному порядку');
  ok(order(reversed) === [a, b].join(), 'попередня сторінка зберігає порядок');
}
{
  const card = ops.build('Картка', fb.theme, [box({ height: 'screen' }, image('', { size: 25, ratio: 'square' }))]);
  const before = JSON.stringify(card);
  for (const key of ['size', 'height', 'ratio'] as const) {
    const original = Object.values(card.nodes).find(node => node.look[key] !== undefined)!;
    const { id } = original;
    const natural = ops.setLook(card, id, 'phone', { [key]: undefined });
    const saved = ops.repair(JSON.parse(JSON.stringify(natural)), fb);
    const node = saved.nodes[id]!;
    ok(lookOn(node, 'phone')[key] === undefined, 'телефон має природне значення після збереження ' + key);
    ok(lookOn(node, 'desktop')[key] === original.look[key], 'комп’ютер зберіг значення ' + key);
    ok(JSON.stringify(card) === before, 'зміна на телефоні не зачіпає попередню сторінку ' + key);
    const reset = ops.resetPhone(saved, id, [key]).nodes[id]!;
    ok(!reset.phone && lookOn(reset, 'phone')[key] === original.look[key], '«Як на комп’ютері» повертає успадкування ' + key);
    ok(lookOn(node, 'phone')[key] === undefined, 'скидання не змінило попередню сторінку ' + key);
  }
  const photo = Object.values(card.nodes).find(node => node.kind === 'image')!;
  const full = ops.setLook(card, photo.id, 'phone', { size: undefined, ratio: undefined });
  const square = ops.resetPhone(full, photo.id, ['ratio']).nodes[photo.id]!;
  ok(lookOn(square, 'phone').ratio === 'square' && !lookOn(square, 'phone').size, 'скинули тільки форму фото, ширина залишилася повною');
  const desktop = ops.setLook(card, photo.id, 'desktop', { size: undefined });
  const same = ops.setLook(desktop, photo.id, 'phone', { size: undefined });
  ok(!same.nodes[photo.id]!.phone, 'однакова повна ширина не потребує винятку на телефоні');
}
{
  /* Будь-яке поєднання налаштувань дає справжній CSS, переживає збереження й не чіпає попередньої сторінки. */
  const choices: { [K in keyof Look]: Look[K][] } = {
    layout: ['column', 'row', 'grid', 'zones', 'columns', 'free'], cell: [1, 5, 9], tabletCols: [1, 4], fixed: ['s', 'l'], zone: ['start', 'center', 'end'], inline: [true, false],
    hover: ['lift', 'grow'], press: ['shrink', 'shadow'], speed: ['fast', 'slow'], entrance: ['rise', 'zoom', 'fade'], hoverFill: ['#ffeebb'],
    weight: ['bold', 'regular'], leading: ['tight', 'loose'], tracking: ['normal', 'wide'], cols: [[1], [1, 1], [2, 1, 1]], gap: [0, 1, 4], pad: [0, 2, 4], padTop: [0, 3], padBottom: [0, 1], padSide: [0, 2], above: [0, 1, 4], below: [2],
    align: ['start', 'center', 'end', 'between'], valign: ['start', 'center', 'end', 'stretch', 'baseline'], reverse: [true, false], keep: [true, false], tone: ['page', 'dark'], fill: ['#123456'],
    ink: ['#ab34cd'], underlineColor: ['#010101'], edgeColor: ['#231065'], underline: [true, false], shadow: [true],
    font: ['system', 'mono'], opacity: [0, 14, 70, 100], menu: [true, false], menuFill: ['#006633'], menuInk: ['#442211'],
    border: [true, false, 'thick'], stroke: ['ink', 'accent'], round: ['none', 's', 'm', 'l', 'full'], divider: [true], stick: [true, false], height: ['half', 'screen'],
    size: [25, 50, 75, 'fit', 'full', 's', 'm', 'l', 'xl'], ratio: ['square', 'wide'], button: ['outline', 'link', 'soft'], plate: [true], hidden: [true, false], color: ['muted', 'accent'],
  };
  const keys = Object.keys(choices) as (keyof Look)[];
  for (let r = 0; r < 400; r++) {
    let p = pick(Object.values(samples)).make();
    for (let i = 0; i < 25; i++) {
      const id = pick(Object.keys(p.nodes)), key = pick(keys), before = JSON.stringify(p), was = p;
      if (id === ROOT) continue;
      p = ops.setLook(p, id, R(2) ? 'phone' : 'desktop', { [key]: R(5) ? pick(choices[key] as unknown[]) : undefined });
      ok(JSON.stringify(was) === before, 'налаштування змінило стару сторінку ' + key);
    }
    const css = pageCss(p);
    ok(!/undefined|NaN|\[object|null/.test(css), 'дивний CSS ' + (css.match(/.{60}(undefined|NaN|null).{20}/)?.[0] ?? ''));
    ok((css.match(/position:sticky/g) ?? []).length <= 2, 'закріплено більше однієї секції на екран');
    const lines = (css: string) => css.split('\n').sort().join('\n');
    ok(lines(pageCss(ops.repair(JSON.parse(JSON.stringify(p)), fb))) === lines(css), 'після збереження вигляд інший');
  }
}
{
  /* Зіпсовані налаштування зникають, а решта сторінки лишається. */
  const p = ops.build('Зіпсоване', fb.theme, [box({}, text('body', 'Є'), image('icon:star'))]);
  const id = Object.values(p.nodes).find(node => node.kind === 'text')!.id;
  const evil = { ink: 'x', edgeColor: '1px', menuInk: 'z', underlineColor: 'red', font: 'unknown', opacity: 115, menu: 'yes', size: '1%}body{display:none', round: '9px', pad: 9, padTop: '1', cols: ['1fr}x{'], stroke: 'red', above: -4, border: 'x', constructor: 1, gap: 2 };
  const fixed = ops.repair(JSON.parse(JSON.stringify({ ...p, nodes: { ...p.nodes, [id]: { ...p.nodes[id], look: evil, phone: { ...evil, size: null, pad: null }, list: 'zzz' } } })), fb);
  const node = fixed.nodes[id]!;
  ok(JSON.stringify(node.look) === '{"gap":2}' && JSON.stringify(node.phone) === '{"size":null,"gap":2}' && node.kind === 'text' && !node.list, 'зіпсовані налаштування ' + JSON.stringify(node));
  ok(!pageCss(fixed).includes('body{'), 'чужий css у налаштуваннях');
  ok(!iconOf({ src: 'icon:toString' }) && !iconOf({ src: 'icon:zzz' }) && iconOf({ src: 'icon:star' }), 'значок лише з набору');
}
{
  const icon = elements.icon.make().node;
  ok(icon.kind === 'image' && iconOf(icon), 'значок додається без фото');
  const custom: Look = {
    fill: '#124387', ink: '#ffffff', opacity: 71, underline: true, underlineColor: '#eeaa55',
    edgeColor: '#fccdaa', border: 'thick', shadow: true, font: 'mono', pad: 3,
  };
  const p = ops.build('Кнопка', fb.theme, [box({ tone: 'dark' }, button('Текст', '#top', custom))]);
  const id = Object.values(p.nodes).find(n => n.kind === 'button')!.id;
  const saved = ops.repair(JSON.parse(JSON.stringify(p)), fb);
  const css = pageCss(saved);
  const rules = (css: string) => css.split('\n').filter(rule => rule.startsWith(`#${id}{`)).join('\n');
  ok(rules(css) === rules(pageCss(p)) && css.includes('underline #eeaa55') && css.includes('2px solid #fccdaa') && css.includes('#124387 71%'), 'власний вигляд кнопки зберігається');
  const colors = colorsAt(p, ops.parentOf(p, id), 'phone');
  ok(buttonPaint({ button: 'soft' }, colors).bg === colors['--soft'], 'м’яка кнопка зберігає відтінок');
  const link = buttonPaint({ button: 'link', underline: false }, colors);
  ok(link.opacity === 0 && !link.underline && !link.border, 'кнопка без тла й підкреслення');
  for (const opacity of [0, 1, 14, 50, 75, 100]) {
    const paint = buttonPaint({ ...custom, opacity }, colors);
    ok(contrast(paint.ink, paint.bg) >= 4.5, 'контраст напису за різної прозорості');
  }
}
{
  // Стара шапка з вкладеними групами зберігає розпізнавання та кольори.
  const example = box({ pad: 1, stick: true, menu: true },
    box({ layout: 'row', align: 'between' }, box({ layout: 'row' }, image('icon:star'), text('subheading', 'Назва')),
      box({ layout: 'row' }, button('Про нас'), button('Контакти'))));
  const p = ops.build('Шапка', fb.theme, [example]);
  const id = (p.nodes[ROOT] as BoxNode).children[0]!;
  const header = headerParts(p, p.nodes[id])!;
  const simple = ops.simplifyHeader(p, id)!;
  sound(simple, 'спрощення старої шапки');
  ok(leaves(p) === leaves(simple) && (simple.nodes[id] as BoxNode).children.length === 4 && zoneMenu(simple, simple.nodes[id])?.enabled, 'стара шапка зберегла всі елементи');
  const custom = ops.setLook(p, header.row.id, 'desktop', { fill: '#ffffff' });
  ok(!ops.simplifyHeader(custom, id), 'групу з власним тлом не спрощуємо');
  ok(header.enabled && menuFor(p, header.nav)?.section.id === id, 'готове меню на телефоні');
  const previous = ops.setLook(p, id, 'desktop', { menu: undefined });
  ok(headerParts(previous, previous.nodes[id])?.enabled, 'меню раніше збереженої шапки');
  const off = ops.setLook(p, id, 'desktop', { menu: false });
  ok(!menuFor(off, header.nav) && !pageCss(off).includes('--menu-ink'), 'меню можна не згортати');
  const styled = ops.setLook(p, id, 'desktop', { menuFill: '#678901', menuInk: '#236745' });
  const ready = ops.repair(JSON.parse(JSON.stringify(styled)), fb);
  const nav = headerParts(ready, ready.nodes[id])!.nav;
  ok(colorsAt(ready, nav, 'phone')['--bg'] === '#678901' && colorsAt(ready, nav, 'desktop')['--bg'] === fb.theme.bg, 'кольорове меню лише на телефоні');
  ok(pageCss(ready).includes('--menu-ink:#236745'), 'власний колір значка меню');
  const hidden = ops.setLook(p, header.nav.id, 'phone', { hidden: true });
  ok(!headerParts(hidden, hidden.nodes[id])?.enabled, 'немає порожньої кнопки для прихованого меню');
}
{
  /* Шапка: закріплена одна, перша видима й невисока. */
  const p = ops.build('Шапка', fb.theme, [box({ stick: true, height: 'screen' }), box({ stick: true }), box({ stick: true })]);
  const [, second, third] = (p.nodes[ROOT] as BoxNode).children;
  ok(stuckId(p, 'desktop') === second, 'закріплено не ту секцію');
  const hidden = ops.setLook(p, second!, 'phone', { hidden: true });
  ok(stuckId(hidden, 'phone') === third && stuckId(hidden, 'desktop') === second, 'сховану на телефоні шапку замінює наступна');
}
{
  /* Маленьке фото поруч із текстом: рядок, що тримається й на телефоні, а не дві рівні половини. */
  const p = ops.build('Поруч', fb.theme, [box({}, text('body', 'Текст'), text('body', 'Інший'))]);
  const id = Object.values(p.nodes).find(node => node.kind === 'text')!.id;
  const small = ops.insert(p, { beside: id, side: 'left' }, image('icon:star'))!;
  ok(ops.parentOf(small.page, id)!.look.layout === 'row' && ops.parentOf(small.page, id)!.look.keep, 'маленьке фото стає в рядок');
  const big = ops.insert(p, { beside: id, side: 'left' }, image())!;
  ok(ops.parentOf(big.page, id)!.look.layout === 'grid', 'велике фото, як і раніше, у сітці');
  const shrunk = ops.setLook(big.page, big.id, 'desktop', { size: 's' });
  const grid = ops.parentOf(shrunk, id)!;
  ok(String(smallCols(shrunk, grid, 'desktop')) === 'true,false' && smallWidth(shrunk.nodes[big.id], 'desktop') === 32, 'зменшене фото віддає місце тексту');
  ok(String(smallCols(ops.setLook(shrunk, grid.id, 'desktop', { reverse: true }), ops.setLook(shrunk, grid.id, 'desktop', { reverse: true }).nodes[grid.id] as BoxNode, 'desktop')) === 'false,true', 'зворотний порядок');
}
{
  /* Спільний відступ на телефоні важливіший за окремі боки з комп’ютера. */
  const p = ops.build('Відступи', fb.theme, [box({}, box({ pad: 1, padTop: 4 }, button('Є')))]);
  const id = Object.values(p.nodes).find(node => node.look.padTop)!.id;
  ok(lookOn(ops.setLook(p, id, 'phone', { pad: 2 }).nodes[id]!, 'phone').padTop === undefined, 'спільний відступ на телефоні');
  ok(lookOn(ops.setLook(p, id, 'phone', { gap: 2 }).nodes[id]!, 'phone').padTop === 4, 'без змін телефон успадковує окремі боки');
}
for (const junk of [null, 1, {}, { version: 1 }, { version: 1, nodes: { root: { kind: 'box', children: ['a', 'x', 'root'] }, a: { kind: 'box', children: ['a', 'root', 'b'] }, b: { kind: 'zzz' } } }]) sound(ops.repair(junk, fb), 'repair junk');
const p = samples.product!.make();
for (const x of Object.values(p.nodes)) if (x.kind === 'button') ok(href(p, x.link), 'посилання ' + x.label);
const dup = ops.duplicate(p, (p.nodes[ROOT] as BoxNode).children[0]!)!;
ok(Object.values(dup.page.nodes).filter(x => x.kind === 'button' && x.link.startsWith('#')).every(x => href(dup.page, x.kind === 'button' ? x.link : '')), 'посилання копії');
for (const [a, b] of [['javascript:alert(1)', undefined], [' JavaScript:x', undefined], ['data:text/html,x', undefined], ['a@b.ua', 'mailto:a@b.ua'], ['+380 67 000 00 00', 'tel:+380670000000'], ['instagram.com/x', 'https://instagram.com/x'], ['https://a.ua', 'https://a.ua'], ['просто', undefined], ['localhost:80', undefined], ['#zz', undefined]] as const) ok(href(p, a) === b, `href ${a} -> ${href(p, a)}`);
ok(String(ops.resizeCols([1, 1], 0, .25)) === '3,1', 'resize ' + ops.resizeCols([1, 1], 0, .25)); ok(ops.resizeCols([1, 1, 1], 1, -9).every(c => c >= 1), 'resize край');
for (const [k, t] of Object.entries(themes)) for (const [f, b] of [[t.ink, t.bg], [t.ink, t.tint]]) ok(contrast(f!, b!) >= 4.5, 'контраст ' + k);
for (let i = 0; i < 3000; i++) { const h = () => '#' + R(0x1000000).toString(16).padStart(6, '0'); const b = h(); ok(contrast(readable(h(), b), b) >= 4.5, 'readable ' + b); }
for (const t of Object.values(themes)) for (let i = 0; i < 2000; i++) { const f = '#' + R(0x1000000).toString(16).padStart(6, '0'), v = fillVars(t, f);
  ok(contrast(v['--fg'], f) >= 4.5 && contrast(v['--on-soft'], v['--soft']) >= 4.5 && contrast(v['--link'], f) >= 4.5 && contrast(v['--muted'], f) >= 4.5 && contrast(v['--on-hot'], v['--hot']) >= 4.5 && contrast(v['--hot'], f) >= 3, 'свій колір ' + f); }
for (const [a, b] of [['ABC', '#aabbcc'], ['#425C45 ', '#425c45'], ['#12', undefined], ['red;}', undefined], [null, undefined]] as const) ok(hex(a) === b, 'hex ' + a);
const evil = samples.card!.make(); Object.values(evil.nodes)[1]!.look.fill = 'red}body{display:none'; ok(!pageCss(ops.repair(evil, fb)).includes('display:none}'), 'чужий css'); ok(!JSON.stringify(ops.repair(evil, fb)).includes('body{'), 'fill не відкинуто');
let runs = [{ text: 'раз два\nтри' }] as Run[];
for (let i = 0; i < 3000; i++) { const len = runs.map(r => r.text).join('').length, a = R(len + 1), b = a + R(len - a + 1), t0 = runs.map(r => r.text).join('');
  const o = R(3); const nx = o === 0 ? rt.toggleMark(runs, a, b, pick(['bold', 'italic'])) : o === 1 ? rt.setLink(runs, a, b, pick(['', 'a.ua'])) : rt.replaceRange(runs, a, b, pick(['', 'я', '\n', 'слово']));
  const t1 = nx.map(r => r.text).join(''); if (o < 2) ok(t0 === t1, 'позначка змінила текст'); else ok(t1.startsWith(t0.slice(0, a)) && t1.endsWith(t0.slice(b)), 'заміна'); runs = nx.length ? nx.slice(0, 40) : [{ text: 'знову' }]; }
console.log(bad ? `ПОМИЛОК ${bad} з ${n}. Повторити: SEED=${seed}` : `Усе добре, перевірок: ${n}`);
if (bad) process.exit(1);
