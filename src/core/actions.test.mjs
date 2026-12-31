import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findNeighbor, findPartner, placeApart, placeBeside } from './actions.ts';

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
