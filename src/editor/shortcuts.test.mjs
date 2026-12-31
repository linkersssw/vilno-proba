import assert from 'node:assert/strict';
import { test } from 'node:test';
import { historyShortcut } from './shortcuts.ts';

const press = (key, code, held = { ctrlKey: true }) =>
  historyShortcut({ key, code, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...held });

test('Ctrl+Z скасовує, Ctrl+Y і Ctrl+Shift+Z повертають', () => {
  assert.equal(press('z', 'KeyZ'), 'undo');
  assert.equal(press('y', 'KeyY'), 'redo');
  assert.equal(press('Z', 'KeyZ', { ctrlKey: true, shiftKey: true }), 'redo');
  assert.equal(press('z', 'KeyZ', { metaKey: true }), 'undo');
});

test('з українською розкладкою ті самі клавіші роблять те саме', () => {
  assert.equal(press('я', 'KeyZ'), 'undo');
  assert.equal(press('н', 'KeyY'), 'redo');
  assert.equal(press('Я', 'KeyZ', { ctrlKey: true, shiftKey: true }), 'redo');
});

test('де Z і Y поміняні місцями, важить літера, а не місце клавіші', () => {
  assert.equal(press('z', 'KeyY'), 'undo');
  assert.equal(press('y', 'KeyZ'), 'redo');
});

test('без Ctrl, з Alt та інші клавіші нічого не роблять', () => {
  assert.equal(press('z', 'KeyZ', {}), null);
  assert.equal(press('z', 'KeyZ', { ctrlKey: true, altKey: true }), null);
  assert.equal(press('a', 'KeyA'), null);
  assert.equal(press('ф', 'KeyA'), null);
});
