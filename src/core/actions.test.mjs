import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  appendBelow,
  findBelow,
  findElement,
  findNeighbor,
  findPartner,
  findPhoneLayout,
  placeApart,
  placeBeside,
  setButtonLook,
  setPhoneLayout,
  setText,
} from './actions.ts';
import { emptyHistory, record, redo, undo } from './history.ts';

// Ряди записані коротко: [['a'], ['b', 'c']] — «a» окремо, під ним «b» і «c» поруч.
const makePage = (...blocks) => ({
  blocks: blocks.map((rows, index) => ({
    id: `block-${index}`,
    rows: rows.map((ids) => ({ columns: ids.map((id) => [{ id, kind: 'text', text: id }]) })),
  })),
});

const layout = (page) =>
  page.blocks.map((block) => block.rows.map((row) => row.columns.map((column) => column.map((element) => element.id).join('+'))));

function deepFreeze(value) {
  Object.values(value).forEach((item) => typeof item === 'object' && item !== null && deepFreeze(item));
  return Object.freeze(value);
}

test('«Поруч» ставить елемент у ряд із нижнім сусідом', () => {
  const page = makePage([['a'], ['b'], ['c']]);
  assert.deepEqual(layout(placeBeside(page, 'a')), [[['a', 'b'], ['c']]]);
});

test('останній елемент стає поруч із верхнім, порядок зберігається', () => {
  const page = makePage([['a'], ['b'], ['c']]);
  assert.deepEqual(layout(placeBeside(page, 'c')), [[['a'], ['b', 'c']]]);
});

test('якщо нижній ряд уже повний, сусідом стає верхній', () => {
  const page = makePage([['a'], ['b'], ['c', 'd']]);
  assert.deepEqual(layout(placeBeside(page, 'b')), [[['a', 'b'], ['c', 'd']]]);
});

test('третього в ряд не додати', () => {
  const page = makePage([['a', 'b'], ['c']]);
  assert.equal(placeBeside(page, 'c'), page);
  assert.equal(placeBeside(page, 'a'), page);
});

test('елементи з різних блоків не стають поруч', () => {
  const page = makePage([['a']], [['b']]);
  assert.equal(placeBeside(page, 'a'), page);
});

test('«Окремо» розводить ряд: лівий вище, правий під ним', () => {
  const page = makePage([['a', 'b'], ['c']]);
  const apart = [[['a'], ['b'], ['c']]];
  assert.deepEqual(layout(placeApart(page, 'a')), apart);
  assert.deepEqual(layout(placeApart(page, 'b')), apart);
});

test('«Окремо» повертає сторінку такою, якою вона була до «Поруч»', () => {
  const page = makePage([['a'], ['b'], ['c'], ['d']]);
  for (const id of ['a', 'b', 'c', 'd']) {
    const beside = placeBeside(page, id);
    assert.notDeepEqual(beside, page);
    assert.deepEqual(placeApart(beside, id), page);
  }
});

test('«Окремо» не чіпає елемент, який уже стоїть сам', () => {
  const page = makePage([['a'], ['b']]);
  assert.equal(placeApart(page, 'a'), page);
});

test('половина з кількох елементів переходить цілою', () => {
  const page = { blocks: [{ id: 'block', rows: [
    { columns: [[{ id: 'a', kind: 'text', text: 'a' }, { id: 'b', kind: 'text', text: 'b' }]] },
    { columns: [[{ id: 'c', kind: 'text', text: 'c' }]] },
  ] }] };
  assert.deepEqual(layout(placeBeside(page, 'c')), [[['a+b', 'c']]]);
});

test('«Додати знизу» складає заголовок, текст і кнопку поруч із фото', () => {
  const page = makePage([['photo'], ['heading'], ['text'], ['button']]);
  const paired = deepFreeze(placeBeside(page, 'photo'));
  assert.equal(findBelow(paired, 'heading')?.id, 'text');
  const withText = deepFreeze(appendBelow(paired, 'heading'));
  assert.equal(findBelow(withText, 'text')?.id, 'button');
  const result = appendBelow(withText, 'heading');
  assert.deepEqual(layout(result), [[['photo', 'heading+text+button']]]);
  assert.equal(findPartner(result, 'button')?.id, 'photo');
  assert.equal(findBelow(result, 'text'), null);
  assert.deepEqual(placeApart(result, 'text'), page);
});

test('можна доповнювати обидві колонки, не змінюючи решту сторінки', () => {
  const page = makePage([['a']], [['b'], ['c', 'd'], ['e'], ['f'], ['g']], [['h']]);
  const left = appendBelow(page, 'c');
  const right = appendBelow(left, 'd');
  const both = appendBelow(right, 'e');
  assert.deepEqual(layout(both), [[['a']], [['b'], ['c+e+g', 'd+f']], [['h']]]);
  assert.deepEqual(layout(placeApart(both, 'f')), [[['a']], [['b'], ['c'], ['e'], ['g'], ['d'], ['f']], [['h']]]);
});

test('не забираємо елемент з іншого блока, з пари або через зайнятий ряд', () => {
  const page = makePage([['a'], ['b', 'c'], ['d', 'e'], ['f'], ['g', 'h']], [['i']]);
  for (const id of ['a', 'b', 'c', 'g', 'h', 'i', 'unknown']) {
    assert.equal(findBelow(page, id), null);
    assert.equal(appendBelow(page, id), page);
  }
});

test('додавання в колонку можна скасувати й повторити однією дією', () => {
  const page = makePage([['a', 'b'], ['c']]);
  const next = appendBelow(page, 'b');
  const back = undo(record(emptyHistory, page, next), next);
  assert.equal(back.page, page);
  assert.equal(redo(back.history, back.page).page, next);
});

test('дії не міняють стару сторінку', () => {
  const page = deepFreeze(makePage([['a'], ['b'], ['c', 'd']]));
  assert.notEqual(placeBeside(page, 'a'), page);
  assert.notEqual(placeApart(page, 'c'), page);
});

test('невідомий елемент нічого не міняє', () => {
  const page = makePage([['a'], ['b']]);
  assert.equal(placeBeside(page, 'x'), page);
  assert.equal(placeApart(page, 'x'), page);
});

test('findNeighbor показує того, з ким елемент стане поруч', () => {
  const page = makePage([['a'], ['b'], ['c', 'd']]);
  assert.equal(findNeighbor(page, 'a')?.id, 'b');
  assert.equal(findNeighbor(page, 'b')?.id, 'a');
  assert.equal(findNeighbor(page, 'c'), null);
  assert.equal(findNeighbor(makePage([['a'], ['b', 'c']]), 'a'), null);
});

test('findPartner показує того, хто вже стоїть поруч', () => {
  const page = makePage([['a'], ['b', 'c']]);
  assert.equal(findPartner(page, 'b')?.id, 'c');
  assert.equal(findPartner(page, 'c')?.id, 'b');
  assert.equal(findPartner(page, 'a'), null);
});

test('на телефоні ряд спершу стоїть поруч, як на комп’ютері', () => {
  const page = makePage([['a', 'b'], ['c']]);
  assert.equal(findPhoneLayout(page, 'a'), 'beside');
  assert.equal(findPhoneLayout(page, 'c'), null);
  assert.equal(findPhoneLayout(page, 'x'), null);
});

test('вибір для телефону стосується лише свого ряду й не міняє колонок', () => {
  const page = deepFreeze(makePage([['a', 'b'], ['c', 'd']]));
  const next = setPhoneLayout(page, 'b', 'stacked');
  assert.equal(findPhoneLayout(next, 'a'), 'stacked');
  assert.equal(findPhoneLayout(next, 'b'), 'stacked');
  assert.equal(findPhoneLayout(next, 'c'), 'beside');
  assert.deepEqual(layout(next), layout(page));
});

test('«поруч» на телефоні повертає сторінку такою, якою вона була', () => {
  const page = makePage([['a', 'b']]);
  assert.deepEqual(setPhoneLayout(setPhoneLayout(page, 'a', 'stacked'), 'a', 'beside'), page);
});

test('той самий вибір, самотній чи невідомий елемент нічого не міняють', () => {
  const page = makePage([['a', 'b'], ['c']]);
  const stacked = setPhoneLayout(page, 'a', 'stacked');
  assert.notEqual(stacked, page);
  assert.equal(setPhoneLayout(page, 'a', 'beside'), page);
  assert.equal(setPhoneLayout(stacked, 'b', 'stacked'), stacked);
  assert.equal(setPhoneLayout(page, 'c', 'stacked'), page);
  assert.equal(setPhoneLayout(page, 'x', 'stacked'), page);
});

test('«Додати знизу» зберігає вибір для телефону', () => {
  const page = setPhoneLayout(makePage([['a', 'b'], ['c']]), 'a', 'stacked');
  assert.equal(findPhoneLayout(appendBelow(page, 'b'), 'a'), 'stacked');
});

test('після «Окремо» нова пара знову стоїть на телефоні поруч', () => {
  const page = setPhoneLayout(makePage([['a', 'b']]), 'a', 'stacked');
  assert.equal(findPhoneLayout(placeBeside(placeApart(page, 'a'), 'a'), 'a'), 'beside');
});

const mixed = () => ({
  blocks: [
    {
      id: 'block',
      rows: [
        {
          columns: [
            [{ id: 'photo', kind: 'photo', src: 'photo.jpg', alt: 'Старий опис' }],
            [
              { id: 'heading', kind: 'heading', text: 'Заголовок' },
              { id: 'button', kind: 'button', text: 'Кнопка', look: 'filled' },
            ],
          ],
          phone: 'stacked',
        },
      ],
    },
  ],
});

test('findElement знаходить елемент у будь-якій колонці', () => {
  assert.equal(findElement(mixed(), 'button')?.text, 'Кнопка');
  assert.equal(findElement(mixed(), 'x'), null);
});

test('setText міняє напис лише свого елемента й не чіпає ряд', () => {
  const page = deepFreeze(mixed());
  const next = setText(page, 'heading', 'Новий');
  const expected = mixed();
  expected.blocks[0].rows[0].columns[1][0].text = 'Новий';
  assert.deepEqual(next, expected);
});

test('для фото setText міняє опис', () => {
  const photo = findElement(setText(mixed(), 'photo', 'Новий опис'), 'photo');
  assert.deepEqual(photo, { id: 'photo', kind: 'photo', src: 'photo.jpg', alt: 'Новий опис' });
});

test('setButtonLook міняє вигляд кнопки, а решту елементів не чіпає', () => {
  const page = deepFreeze(mixed());
  assert.equal(findElement(setButtonLook(page, 'button', 'outlined'), 'button').look, 'outlined');
  assert.equal(setButtonLook(page, 'heading', 'outlined'), page);
});

test('той самий напис чи вигляд і невідомий елемент нічого не міняють', () => {
  const page = mixed();
  assert.equal(setText(page, 'heading', 'Заголовок'), page);
  assert.equal(setText(page, 'photo', 'Старий опис'), page);
  assert.equal(setText(page, 'x', 'Новий'), page);
  assert.equal(setButtonLook(page, 'button', 'filled'), page);
  assert.equal(setButtonLook(page, 'x', 'filled'), page);
});
