import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canRedo, canUndo, emptyHistory, record, redo, undo } from './history.ts';

// Історія працює з будь-якою сторінкою, тому тут вони просто позначені.
const makePage = (id) => ({ blocks: [{ id, rows: [] }] });

function deepFreeze(value) {
  Object.values(value).forEach((item) => typeof item === 'object' && item !== null && deepFreeze(item));
  return Object.freeze(value);
}

test('record кладе стару сторінку в історію', () => {
  const history = record(emptyHistory, makePage('a'), makePage('b'));
  assert.equal(canUndo(history), true);
  assert.equal(canRedo(history), false);
});

test('record без зміни історію не міняє', () => {
  const page = makePage('a');
  assert.equal(record(emptyHistory, page, page), emptyHistory);
});

test('undo повертає попередню сторінку', () => {
  const a = makePage('a');
  const b = makePage('b');
  const step = undo(record(emptyHistory, a, b), b);
  assert.equal(step?.page, a);
  assert.equal(canUndo(step.history), false);
  assert.equal(canRedo(step.history), true);
});

test('redo повертає відмінену дію', () => {
  const a = makePage('a');
  const b = makePage('b');
  const back = undo(record(emptyHistory, a, b), b);
  const step = redo(back.history, back.page);
  assert.equal(step?.page, b);
  assert.equal(canUndo(step.history), true);
  assert.equal(canRedo(step.history), false);
});

test('коли історія порожня, undo і redo — null', () => {
  const page = makePage('a');
  assert.equal(undo(emptyHistory, page), null);
  assert.equal(redo(emptyHistory, page), null);
});

test('нова дія обриває шлях уперед', () => {
  const a = makePage('a');
  const b = makePage('b');
  const c = makePage('c');
  const back = undo(record(emptyHistory, a, b), b);
  const history = record(back.history, back.page, c);
  assert.equal(canRedo(history), false);
  assert.equal(undo(history, c)?.page, a);
});

test('можна відмінити кілька дій поспіль', () => {
  const pages = ['a', 'b', 'c', 'd'].map(makePage);
  let history = emptyHistory;
  for (let index = 0; index < pages.length - 1; index += 1) history = record(history, pages[index], pages[index + 1]);
  const back1 = undo(history, pages[3]);
  const back2 = undo(back1.history, back1.page);
  assert.deepEqual(back1.page, pages[2]);
  assert.deepEqual(back2.page, pages[1]);
});

test('record, undo і redo стару історію не міняють', () => {
  const history = deepFreeze(record(emptyHistory, makePage('a'), makePage('b')));
  const page = makePage('c');
  assert.notEqual(record(history, page, makePage('d')), history);
  assert.notEqual(undo(history, page)?.history, history);
  assert.notEqual(redo(history, page)?.history, history);
});
