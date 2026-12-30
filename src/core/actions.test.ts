import assert from 'node:assert/strict';
import { test } from 'node:test';
import { duplicate, find, insert, move, moveIn, moveOut, parentOf, pathTo, phoneOrder, remove, setPlace, shift } from './actions.ts';
import { flowOf, headerSpot, make, ordered, seen, type Page } from './model.ts';

function sample(): Page {
  return {
    site: { palette: 'dusk', fonts: 'bold', corners: 'soft' },
    items: [
      make('box', {
        id: 'block',
        children: [
          make('text', { id: 'title' }),
          make('box', {
            id: 'cards',
            place: { mode: 'row' },
            children: [
              make('box', { id: 'a', place: { width: '1/2' }, children: [make('photo', { id: 'photo' }), make('text', { id: 'name' })] }),
              make('box', { id: 'b', place: { width: '1/2' }, children: [] }),
            ],
          }),
        ],
      }),
      make('box', { id: 'end' }),
    ],
  };
}

const ids = (page: Page, id: string) => find(page, id)!.children.map((child) => child.id);

test('дія не міняє стару сторінку', () => {
  const page = sample();
  const before = JSON.stringify(page);
  move(page, 'photo', { type: 'in', parentId: 'b', beforeId: null });
  remove(page, 'a');
  setPlace(page, 'a', { width: 'full' }, 'phone');
  assert.equal(JSON.stringify(page), before);
});

test('елемент переходить в інший контейнер', () => {
  const page = move(sample(), 'photo', { type: 'in', parentId: 'b', beforeId: null });
  assert.deepEqual(ids(page, 'a'), ['name']);
  assert.deepEqual(ids(page, 'b'), ['photo']);
});

test('контейнер не можна покласти в самого себе', () => {
  const page = sample();
  assert.equal(move(page, 'cards', { type: 'in', parentId: 'a', beforeId: null }), page);
});

test('кинули на своє ж місце — нічого не змінилося', () => {
  const page = sample();
  assert.equal(move(page, 'photo', { type: 'in', parentId: 'a', beforeId: 'name' }), page);
});

test('кинули збоку — вийшов ряд, забрали назад — ряд зник', () => {
  const page = move(sample(), 'name', { type: 'beside', targetId: 'title', side: 'after', mode: 'row' });
  const row = parentOf(page, 'name')!;
  assert.equal(row.made, true);
  assert.equal(row.place.mode, 'row');
  assert.deepEqual(row.children.map((child) => child.id), ['title', 'name']);

  const back = move(page, 'name', { type: 'in', parentId: 'a', beforeId: null });
  assert.equal(find(back, row.id), undefined);
  assert.equal(parentOf(back, 'title')!.id, 'block');
});

test('дрібний елемент на самій сторінці отримує свій блок', () => {
  const page = move(sample(), 'name', { type: 'in', parentId: null, beforeId: 'end' });
  assert.equal(page.items.length, 3);
  assert.equal(pathTo(page.items, 'name').length, 2);
});

test('телефон тримає лише відмінності', () => {
  let page = setPlace(sample(), 'a', { width: '1/3' }, 'phone');
  assert.deepEqual(find(page, 'a')!.phone.place, { width: '1/3' });
  assert.equal(seen(find(page, 'a')!, 'desktop').place.width, '1/2');
  page = setPlace(page, 'a', { width: '1/2' }, 'phone');
  assert.equal(find(page, 'a')!.phone.place, undefined);
});

test('порядок на телефоні свій, на комп’ютері старий', () => {
  let page = phoneOrder(sample(), 'cards', 'b', 'a');
  const cards = find(page, 'cards')!;
  assert.deepEqual(ordered(cards, 'phone').map((child) => child.id), ['b', 'a']);
  assert.deepEqual(ordered(cards, 'desktop').map((child) => child.id), ['a', 'b']);
  page = shift(page, 'b', 1, 'phone');
  assert.equal(find(page, 'cards')!.phone.order, undefined);
});

test('ряд карток на телефоні стає стовпчиком, ряд дрібниць лишається рядом', () => {
  assert.equal(flowOf(find(sample(), 'cards')!, 'phone'), 'column');
  const small = make('box', { place: { mode: 'row' }, children: [make('text'), make('button')] });
  assert.equal(flowOf(small, 'phone'), 'row');
  const footer = make('box', { place: { mode: 'row' }, children: [make('text', { look: { text: 'title' } }), make('text')] });
  assert.equal(flowOf(footer, 'phone'), 'column');
});

test('у шапці назва й кнопка на виду, посилання в меню', () => {
  const header = make('box', { role: 'header', children: [make('text', { id: 'logo' }), make('text', { id: 'link' }), make('button', { id: 'buy' })] });
  assert.deepEqual(header.children.map((child) => headerSpot(header, child)), ['show', 'menu', 'show']);
});

test('копія має нові назви всередині', () => {
  const { page, id } = duplicate(sample(), 'a');
  assert.equal(find(page, 'cards')!.children[1]!.id, id);
  assert.notEqual(find(page, id)!.children[0]!.id, 'photo');
});

test('кнопками: далі, винести, занести', () => {
  let page = shift(sample(), 'photo', 1, 'desktop');
  assert.deepEqual(ids(page, 'a'), ['name', 'photo']);
  page = moveOut(page, 'photo');
  assert.deepEqual(ids(page, 'cards'), ['a', 'photo', 'b']);
  page = moveIn(page, 'photo');
  assert.deepEqual(ids(page, 'a'), ['name', 'photo']);
});

test('новий елемент стає перед указаним', () => {
  const page = insert(sample(), make('line', { id: 'line' }), { type: 'in', parentId: 'a', beforeId: 'name' });
  assert.deepEqual(ids(page, 'a'), ['photo', 'line', 'name']);
});
