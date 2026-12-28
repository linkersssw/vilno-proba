/*
 * Робить зі сторінками-прикладами тисячі випадкових дій і стежить, щоб елементи не губилися, стара сторінка
 * не мінялася, збережене читалося, а текст на будь-якому тлі лишався видним. Запуск: npm test.
 */
import * as ops from '../src/v3/core/ops';
import { ROOT, hex, href, elements, box, image, lookOn, type Page, type BoxNode, type Run } from '../src/v3/core/model';
import { samples } from '../src/v3/core/samples';
import { sections } from '../src/v3/core/presets';
import { pageCss } from '../src/v3/core/css';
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
  ok(contrast(v['--fg'], f) >= 4.5 && contrast(v['--link'], f) >= 4.5 && contrast(v['--muted'], f) >= 4.5 && contrast(v['--on-hot'], v['--hot']) >= 4.5 && contrast(v['--hot'], f) >= 3, 'свій колір ' + f); }
for (const [a, b] of [['ABC', '#aabbcc'], ['#425C45 ', '#425c45'], ['#12', undefined], ['red;}', undefined], [null, undefined]] as const) ok(hex(a) === b, 'hex ' + a);
const evil = samples.card!.make(); Object.values(evil.nodes)[1]!.look.fill = 'red}body{display:none'; ok(!pageCss(ops.repair(evil, fb)).includes('display:none}'), 'чужий css'); ok(!JSON.stringify(ops.repair(evil, fb)).includes('body{'), 'fill не відкинуто');
let runs = [{ text: 'раз два\nтри' }] as Run[];
for (let i = 0; i < 3000; i++) { const len = runs.map(r => r.text).join('').length, a = R(len + 1), b = a + R(len - a + 1), t0 = runs.map(r => r.text).join('');
  const o = R(3); const nx = o === 0 ? rt.toggleMark(runs, a, b, pick(['bold', 'italic'])) : o === 1 ? rt.setLink(runs, a, b, pick(['', 'a.ua'])) : rt.replaceRange(runs, a, b, pick(['', 'я', '\n', 'слово']));
  const t1 = nx.map(r => r.text).join(''); if (o < 2) ok(t0 === t1, 'позначка змінила текст'); else ok(t1.startsWith(t0.slice(0, a)) && t1.endsWith(t0.slice(b)), 'заміна'); runs = nx.length ? nx.slice(0, 40) : [{ text: 'знову' }]; }
console.log(bad ? `ПОМИЛОК ${bad} з ${n}. Повторити: SEED=${seed}` : `Усе добре, перевірок: ${n}`);
if (bad) process.exit(1);
