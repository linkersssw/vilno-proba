import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addBlock, duplicate, find, insert, leaveRow, move, moveIn, moveOut, pairUp, parentOf, pathTo, phoneOrder, remove, resetPhone, setApart, setContent, setFlow, setList, setLook, setPlace, setWidth, shift } from './actions.ts';
import { fitted, PARTS, READY } from './blocks.ts';
import { linkOf, readLink } from './link.ts';
import { canList, cardOf, slotOf, twinsOf } from './list.ts';
import { flowOf, headerSpot, make, ordered, seen, widthOf, type Item, type Page } from './model.ts';
import { readPage } from './saved.ts';
import { flat } from './tree.ts';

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

test('ряд, який винесли на саму сторінку, отримує свій блок і потім може спокійно розпастися', () => {
  const paired = move(sample(), 'title', { type: 'beside', targetId: 'cards', side: 'before', mode: 'row' });
  const row = parentOf(paired, 'title')!;
  assert.equal(row.made, true);
  let page = move(paired, row.id, { type: 'in', parentId: null, beforeId: null });
  page = remove(page, 'cards');
  assert.ok(page.items.every((item) => item.kind === 'box'));
  assert.equal(parentOf(page, 'title')!.id, page.items.at(-1)!.id);
});

test('усередину тексту чи фото нічого не стає: там воно зникло б', () => {
  const page = stacked(make('text', { id: 'text' }), make('photo', { id: 'photo' }));
  const spot = { type: 'in', parentId: 'text', beforeId: null } as const;
  assert.equal(move(page, 'photo', spot), page);
  assert.equal(insert(page, make('line'), spot), page);
});

test('телефон тримає лише відмінності', () => {
  let page = setPlace(sample(), 'a', { gap: 5 }, 'phone');
  assert.deepEqual(find(page, 'a')!.phone.place, { gap: 5 });
  assert.equal(seen(find(page, 'a')!, 'desktop').place.gap, 2);
  page = setPlace(page, 'a', { gap: 2 }, 'phone');
  assert.equal(find(page, 'a')!.phone.place, undefined);
});

test('зміна на комп’ютері не чіпає того, що телефон має своє', () => {
  let page = setPlace(sample(), 'a', { gap: 5 }, 'phone');
  page = setPlace(page, 'a', { gap: 1 }, 'desktop');
  assert.equal(seen(find(page, 'a')!, 'phone').place.gap, 5);
});

test('зміна «усюди» видна на обох екранах, навіть якщо телефон мав своє', () => {
  let page = setPlace(sample(), 'a', { gap: 5 }, 'phone');
  page = setPlace(page, 'a', { gap: 1 }, 'both');
  page = setLook(page, 'a', { fill: 'dark' }, 'phone');
  page = setLook(page, 'a', { fill: 'accent' }, 'both');
  for (const device of ['desktop', 'phone'] as const) {
    assert.equal(seen(find(page, 'a')!, device).place.gap, 1);
    assert.equal(seen(find(page, 'a')!, device).look.fill, 'accent');
  }
  assert.deepEqual(find(page, 'a')!.phone, {});
});

test('«Скинути» повертає телефону все, як на комп’ютері', () => {
  let page = setFlow(sample(), 'cards', 'two', 'phone');
  page = setPlace(page, 'cards', { gap: 5, onPhone: 'hide' }, 'phone');
  page = resetPhone(page, 'cards');
  assert.equal(flowOf(find(page, 'cards')!, 'phone'), 'column');
  assert.equal(seen(find(page, 'cards')!, 'phone').place.gap, 2);
  assert.equal(seen(find(page, 'cards')!, 'phone').place.onPhone, 'auto');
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

// ——— Ряд, що справді стає рядом ———

/** Блок, у якому все стоїть одне під одним. */
const stacked = (...children: Item[]): Page => ({ site: { palette: 'dusk', fonts: 'bold', corners: 'soft' }, items: [make('box', { id: 'block', children })] });
const long = 'Соєві свічки ручної роботи, які горять два тижні вечорів';

test('у ряду «уся ширина» ділить місце порівну, а в стовпчику займає все', () => {
  const photo = make('photo');
  assert.equal(widthOf(photo, 'column', 'desktop'), 'full');
  assert.equal(widthOf(photo, 'row', 'desktop'), 'share');
});

test('довгий текст у ряду ділить місце з сусідом, ціна лишається за вмістом', () => {
  assert.equal(widthOf(make('text', { content: { text: long } }), 'row', 'desktop'), 'share');
  assert.equal(widthOf(make('text', { content: { text: '420 грн' } }), 'row', 'desktop'), 'auto');
  assert.equal(widthOf(make('text', { content: { text: long } }), 'column', 'desktop'), 'auto');
});

test('на телефоні частка стає всією шириною, доки людина не вибрала ширину саме там', () => {
  const page = sample();
  assert.equal(widthOf(find(page, 'a')!, 'column', 'phone'), 'full');
  assert.equal(widthOf(find(setPlace(page, 'a', { width: '1/2' }, 'phone'), 'a')!, 'column', 'phone'), '1/2');
  const both = setPlace(page, 'a', { width: '1/3' }, 'both');
  assert.equal(widthOf(find(both, 'a')!, 'column', 'phone'), '1/3');
  assert.equal(widthOf(find(both, 'a')!, 'row', 'desktop'), '1/3');
});

test('«Ряд», вибраний на екрані телефона, видно і на телефоні, і на комп’ютері', () => {
  const block = find(setFlow(sample(), 'block', 'row', 'both'), 'block')!;
  assert.equal(flowOf(block, 'phone'), 'row');
  assert.equal(flowOf(block, 'desktop'), 'row');
});

test('«Ряд» лише для телефона не чіпає комп’ютер', () => {
  const block = find(setFlow(sample(), 'block', 'row', 'phone'), 'block')!;
  assert.equal(flowOf(block, 'phone'), 'row');
  assert.equal(flowOf(block, 'desktop'), 'column');
});

test('ряд, зроблений з телефона, так само й розбирається на обох екранах', () => {
  let page = setFlow(sample(), 'block', 'row', 'both');
  page = setFlow(page, 'block', 'column', 'both');
  assert.equal(flowOf(find(page, 'block')!, 'phone'), 'column');
  assert.equal(flowOf(find(page, 'block')!, 'desktop'), 'column');
});

test('картки «по дві» й назад у стовпчик на телефоні не розбирають ряд на комп’ютері', () => {
  let page = setFlow(sample(), 'cards', 'two', 'both');
  assert.equal(flowOf(find(page, 'cards')!, 'phone'), 'two');
  page = setFlow(page, 'cards', 'column', 'both');
  assert.equal(flowOf(find(page, 'cards')!, 'phone'), 'column');
  assert.equal(flowOf(find(page, 'cards')!, 'desktop'), 'row');
});

test('коли стовпчик стає рядом, частки, що разом не влазять, діляться порівну', () => {
  const page = setFlow(stacked(make('photo', { id: 'one', place: { width: '2/3' } }), make('photo', { id: 'two', place: { width: '1/2' } })), 'block', 'row', 'desktop');
  assert.deepEqual(find(page, 'block')!.children.map((child) => widthOf(child, 'row', 'desktop')), ['share', 'share']);
});

test('ширший елемент забирає місце в сусіда, а не скидає його на новий рядок', () => {
  const page = setWidth(sample(), 'a', '2/3', 'desktop');
  assert.equal(find(page, 'a')!.place.width, '2/3');
  assert.equal(widthOf(find(page, 'b')!, 'row', 'desktop'), 'share');
});

test('картки, що стоять у кілька рядків, від ширини сусіда не міняються', () => {
  const cards = ['1', '2', '3', '4'].map((id) => make('box', { id, place: { width: '1/3' } }));
  const page = setWidth(stacked(make('box', { id: 'row', place: { mode: 'row' }, children: cards })), '1', '1/2', 'desktop');
  assert.deepEqual(find(page, 'row')!.children.map((child) => child.place.width), ['1/2', '1/3', '1/3', '1/3']);
});

test('«Поруч» на телефоні ставить контейнер і фото в один ряд на обох екранах', () => {
  const page = pairUp(stacked(make('box', { id: 'empty' }), make('photo', { id: 'photo' })), 'empty', 'phone');
  const row = parentOf(page, 'empty')!;
  assert.deepEqual(row.children.map((child) => child.id), ['empty', 'photo']);
  assert.equal(parentOf(page, row.id)!.id, 'block');
  for (const device of ['desktop', 'phone'] as const) {
    assert.equal(flowOf(row, device), 'row');
    assert.deepEqual(row.children.map((child) => widthOf(child, 'row', device)), ['share', 'share']);
  }
});

test('дві картки по третині на телефоні ділять екран навпіл, а на комп’ютері лишаються третинами', () => {
  const thirds = () => stacked(make('box', { id: 'one', place: { width: '1/3' } }), make('box', { id: 'two', place: { width: '1/3' } }));
  const pair = pairUp(thirds(), 'one', 'phone');
  const row = setFlow(thirds(), 'block', 'row', 'both');
  for (const page of [pair, row]) {
    assert.equal(widthOf(find(page, 'one')!, 'row', 'phone'), 'share');
    assert.equal(widthOf(find(page, 'two')!, 'row', 'phone'), 'share');
    assert.equal(widthOf(find(page, 'one')!, 'row', 'desktop'), '1/3');
  }
});

test('третій елемент стає в готовий ряд, а не робить ряд у ряді', () => {
  let page = stacked(make('photo', { id: '1' }), make('photo', { id: '2' }), make('photo', { id: '3' }), make('text', { id: 'text' }));
  page = pairUp(page, '1', 'desktop');
  page = pairUp(page, '3', 'desktop');
  assert.deepEqual(parentOf(page, '1')!.children.map((child) => child.id), ['1', '2', '3']);
  assert.equal(find(page, 'block')!.children.length, 2);
});

test('на телефоні поставили в ряд велике — він і там лишився рядом', () => {
  const price = make('box', { id: 'price', place: { mode: 'row' }, children: [make('text', { id: 'sum', content: { text: '420 грн' } }), make('button', { id: 'buy', content: { text: 'Купити' } })] });
  const page = stacked(price, make('photo', { id: 'photo' }));
  assert.equal(flowOf(find(page, 'price')!, 'phone'), 'row');
  const spot = { type: 'in', parentId: 'price', beforeId: null } as const;
  assert.equal(flowOf(find(move(page, 'photo', spot, 'phone'), 'price')!, 'phone'), 'row');
  assert.equal(flowOf(find(insert(page, make('photo'), spot, 'phone'), 'price')!, 'phone'), 'row');
  // З комп’ютера телефон не бачили, тому там він складає велике, як завжди.
  assert.equal(flowOf(find(move(page, 'photo', spot, 'desktop'), 'price')!, 'phone'), 'column');
});

test('останній елемент стає поруч із попереднім', () => {
  const page = pairUp(stacked(make('text', { id: 'one' }), make('photo', { id: 'two' })), 'two', 'desktop');
  assert.equal(flowOf(parentOf(page, 'two')!, 'desktop'), 'row');
  assert.deepEqual(parentOf(page, 'two')!.children.map((child) => child.id), ['one', 'two']);
});

test('«Поруч» для карток на телефоні ставить їх по дві й не чіпає комп’ютер', () => {
  let page = pairUp(sample(), 'a', 'phone');
  assert.equal(flowOf(find(page, 'cards')!, 'phone'), 'two');
  assert.deepEqual(ids(page, 'cards'), ['a', 'b']);
  page = leaveRow(page, 'a', 'phone');
  assert.equal(flowOf(find(page, 'cards')!, 'phone'), 'column');
  assert.equal(flowOf(find(page, 'cards')!, 'desktop'), 'row');
});

test('«Поруч» нічого не міняє, коли нема з ким або елемент уже в ряду', () => {
  const alone = stacked(make('text', { id: 'one' }));
  assert.equal(pairUp(alone, 'one', 'desktop'), alone);
  assert.equal(pairUp(alone, 'block', 'desktop'), alone);
  const page = sample();
  assert.equal(pairUp(page, 'a', 'desktop'), page);
});

test('вийняли з ряду на двох — ряд зник, а ширина фото лишилася', () => {
  let page = pairUp(stacked(make('photo', { id: 'one', place: { width: '1/2' } }), make('text', { id: 'two' })), 'one', 'desktop');
  assert.equal(find(page, 'one')!.place.width, '1/2');
  page = leaveRow(page, 'two', 'desktop');
  assert.deepEqual(ids(page, 'block'), ['one', 'two']);
  assert.equal(find(page, 'one')!.place.width, '1/2');
});

test('кинули збоку на телефоні — на телефоні теж стоїть поруч', () => {
  const page = move(sample(), 'name', { type: 'beside', targetId: 'photo', side: 'after', mode: 'row' }, 'phone');
  const row = parentOf(page, 'name')!;
  assert.deepEqual(row.children.map((child) => child.id), ['photo', 'name']);
  assert.equal(flowOf(row, 'phone'), 'row');
});

test('перенесли на телефоні «усюди» — свій порядок телефона теж оновився', () => {
  let page = stacked(make('text', { id: '1' }), make('text', { id: '2' }), make('text', { id: '3' }));
  page = phoneOrder(page, 'block', '3', '1');
  page = move(page, '1', { type: 'in', parentId: 'block', beforeId: '3' }, 'phone');
  assert.deepEqual(ordered(find(page, 'block')!, 'phone').map((child) => child.id), ['1', '3', '2']);
  assert.deepEqual(ordered(find(page, 'block')!, 'desktop').map((child) => child.id), ['2', '1', '3']);
});

test('«вище» переступає через закріплене поверх, бо воно в порядку не стоїть', () => {
  const badge = make('badge', { id: 'badge', place: { over: { x: 'end', y: 'start', dx: 0, dy: 0 } } });
  const page = shift(stacked(make('text', { id: '1' }), badge, make('text', { id: '2' })), '2', -1, 'desktop');
  assert.deepEqual(ids(page, 'block'), ['2', '1', 'badge']);
});

test('кнопками «вище» й «нижче» на телефоні: лише там або всюди', () => {
  const page = stacked(make('text', { id: '1' }), make('text', { id: '2' }));
  const phone = shift(page, '2', -1, 'phone');
  assert.deepEqual(ids(phone, 'block'), ['1', '2']);
  assert.deepEqual(ordered(find(phone, 'block')!, 'phone').map((child) => child.id), ['2', '1']);
  assert.deepEqual(ids(shift(page, '2', -1, 'both'), 'block'), ['2', '1']);
});

// ——— Однакові картки ———

function card(id: string, name: string, ...extra: Item[]): Item {
  return make('box', {
    id,
    name: 'Картка',
    look: { fill: 'card' },
    children: [make('photo', { id: `${id}-photo`, content: { photo: name } }), make('text', { id: `${id}-name`, content: { text: name } }), make('button', { id: `${id}-buy`, content: { text: 'Купити' } }), ...extra],
  });
}

/** Три картки, для яких увімкнули «Однакові картки». */
const shop = (...cards: Item[]): Page =>
  setList(stacked(make('box', { id: 'cards', place: { mode: 'row' }, children: cards.length ? cards : [card('a', 'Сутінки'), card('b', 'Туман'), card('c', 'Троє')] })), 'cards', true);

const cardsOf = (page: Page) => find(page, 'cards')!.children;
const texts = (item: Item): string[] => [item.content.text, ...item.children.flatMap(texts)].filter((text) => text !== undefined);
const kinds = (page: Page) => cardsOf(page).map((one) => one.children.map((child) => child.kind).join(' '));
/** Два елементи з одним id — це один елемент, показаний двічі: другий уже не вибрати й не змінити. */
const twice = (page: Page) => {
  const all = flat(page.items).map((one) => one.id);
  return all.filter((id, at) => all.indexOf(id) !== at);
};

test('змінили тло однієї картки — змінилося в усіх, а тексти лишилися свої', () => {
  const page = setLook(shop(), 'b', { fill: 'dark' }, 'desktop');
  assert.deepEqual(cardsOf(page).map((one) => one.look.fill), ['dark', 'dark', 'dark']);
  assert.deepEqual(cardsOf(page).map((one) => texts(one)[0]), ['Сутінки', 'Туман', 'Троє']);
});

test('змінили назву в одній картці на велику — велика в усіх', () => {
  const page = setLook(shop(), 'c-name', { text: 'title' }, 'desktop');
  assert.deepEqual(['a', 'b', 'c'].map((id) => find(page, `${id}-name`)!.look.text), ['title', 'title', 'title']);
});

test('своє на телефоні в однієї картки — таке саме в усіх', () => {
  let page = setPlace(shop(), 'a-photo', { width: '1/2' }, 'phone');
  page = phoneOrder(page, 'a', 'a-buy', 'a-photo');
  assert.equal(seen(find(page, 'b-photo')!, 'phone').place.width, '1/2');
  assert.deepEqual(ordered(find(page, 'b')!, 'phone').map((child) => child.id), ['b-buy', 'b-photo', 'b-name']);
});

test('переставили фото в одній картці — стало так само в усіх, кожне фото своє', () => {
  const page = shift(shop(), 'a-photo', 1, 'desktop');
  assert.deepEqual(kinds(page), ['text photo button', 'text photo button', 'text photo button']);
  assert.deepEqual(ids(page, 'b'), ['b-name', 'b-photo', 'b-buy']);
});

test('додали в картку лінію — вона в усіх, видалили — зникла в усіх', () => {
  let page = insert(shop(), make('line', { id: 'line' }), { type: 'in', parentId: 'b', beforeId: 'b-buy' });
  assert.deepEqual(kinds(page), ['photo text line button', 'photo text line button', 'photo text line button']);
  page = remove(page, find(page, 'c')!.children[2]!.id);
  assert.deepEqual(kinds(page), ['photo text button', 'photo text button', 'photo text button']);
});

test('«Поруч» усередині картки працює в усіх картках', () => {
  const page = pairUp(shop(), 'b-name', 'desktop');
  assert.deepEqual(cardsOf(page).map((one) => one.children[1]!.children.map((child) => child.content.text)), [['Сутінки', 'Купити'], ['Туман', 'Купити'], ['Троє', 'Купити']]);
});

test('текст міняється лише у своїй картці', () => {
  const page = setContent(shop(), 'a-buy', { text: 'Замовити' });
  assert.deepEqual(['a', 'b', 'c'].map((id) => find(page, `${id}-buy`)!.content.text), ['Замовити', 'Купити', 'Купити']);
});

test('сховане в одній картці видно в інших, і нова зміна цього не псує', () => {
  let page = setContent(shop(), 'b-buy', { off: true });
  page = setLook(page, 'a-buy', { button: 'outline' }, 'desktop');
  assert.deepEqual(['a', 'b', 'c'].map((id) => find(page, `${id}-buy`)!.content.off ?? false), [false, true, false]);
  assert.equal(find(page, 'b-buy')!.look.button, 'outline');
});

test('виділена картка має своє тло, але спільну будову', () => {
  let page = setApart(shop(), 'b', true);
  page = setLook(page, 'b', { fill: 'accent' }, 'desktop');
  page = setLook(page, 'a', { fill: 'soft' }, 'desktop');
  page = remove(page, 'b-photo');
  assert.deepEqual(cardsOf(page).map((one) => one.look.fill), ['soft', 'accent', 'soft']);
  assert.deepEqual(kinds(page), ['text button', 'text button', 'text button']);
  page = setApart(page, 'b', false);
  assert.equal(find(page, 'b')!.look.fill, 'soft');
});

test('нова картка — копія, яка далі міняється разом з усіма', () => {
  const copy = duplicate(shop(), 'c');
  const page = setLook(copy.page, 'a-name', { text: 'title' }, 'desktop');
  const last = cardsOf(page)[3]!;
  assert.equal(last.id, copy.id);
  assert.equal(last.children[1]!.look.text, 'title');
  assert.equal(last.children[1]!.content.text, 'Троє');
  assert.notEqual(last.children[1]!.id, 'c-name');
});

test('копія елемента в картці з’являється в усіх окремим елементом', () => {
  let { page } = duplicate(shop(), 'a-name');
  assert.deepEqual(kinds(page), ['photo text text button', 'photo text text button', 'photo text text button']);
  page = setContent(page, find(page, 'b')!.children[2]!.id, { text: 'Другий рядок' });
  page = setLook(page, 'a-name', { text: 'title' }, 'desktop');
  assert.deepEqual(texts(find(page, 'b')!), ['Туман', 'Другий рядок', 'Купити']);
});

test('список із різних карток нічого не губить: чого бракувало, те сховано', () => {
  const page = shop(card('a', 'Сутінки'), card('b', 'Туман', make('badge', { id: 'badge', content: { text: 'Новинка' } })));
  assert.deepEqual(kinds(page), ['photo text button badge', 'photo text button badge']);
  assert.equal(find(page, 'a')!.children[3]!.content.off, true);
  assert.equal(find(page, 'badge')!.content.off, undefined);
  assert.deepEqual(texts(find(page, 'b')!), ['Туман', 'Купити', 'Новинка']);
});

test('у кожної картки було щось своє — після «Однакові картки» є все, а чуже сховано', () => {
  const second = make('box', { id: 'b', children: [make('photo', { id: 'b-photo' }), make('badge', { id: 'b-badge', content: { text: 'Новинка' } })] });
  const page = shop(card('a', 'Сутінки'), second);
  assert.deepEqual(twice(page), []);
  assert.deepEqual(kinds(page), ['photo text button badge', 'photo text button badge']);
  assert.deepEqual(cardsOf(page).map((one) => one.children.map((child) => child.content.off ?? false)), [[false, false, false, true], [false, true, true, false]]);
  assert.equal(find(page, 'b-badge')!.content.text, 'Новинка');
});

test('ціна потрапляє на місце ціни, навіть якщо в картці немає опису', () => {
  const price = (id: string, text: string) => make('text', { id, name: 'Ціна', content: { text }, look: { text: 'heading' } });
  const about = make('text', { id: 'about', name: 'Опис', content: { text: 'Кедр і дим' } });
  const page = shop(make('box', { id: 'a', children: [about, price('a-price', '420 грн')] }), make('box', { id: 'b', children: [price('b-price', '680 грн')] }));
  assert.deepEqual(find(page, 'b')!.children.map((child) => [child.name, child.content.off ?? false]), [['Опис', true], ['Ціна', false]]);
  assert.equal(find(page, 'b-price')!.content.text, '680 грн');
});

test('елемент не виходить зі своєї картки, а картка не залазить у сусідню', () => {
  const page = shop();
  assert.equal(move(page, 'a-photo', { type: 'in', parentId: 'b', beforeId: null }), page);
  assert.equal(move(page, 'a-photo', { type: 'in', parentId: 'block', beforeId: null }), page);
  assert.equal(moveIn(page, 'b'), page);
  assert.deepEqual(cardsOf(move(page, 'c', { type: 'in', parentId: 'cards', beforeId: 'a' })).map((one) => one.id), ['c', 'a', 'b']);
});

test('чужий контейнер у списку вбирається як решта карток', () => {
  const base = shop();
  const other = make('box', { id: 'other', look: { fill: 'none' }, children: [make('text', { id: 'other-text', content: { text: 'Четверта' } })] });
  const page = insert(base, other, { type: 'in', parentId: 'cards', beforeId: null });
  const last = cardsOf(page)[3]!;
  assert.equal(last.look.fill, 'card');
  assert.deepEqual(last.children.map((child) => child.kind), ['photo', 'text', 'button']);
  assert.equal(last.children[1]!.content.text, 'Четверта');
});

test('перенесене в список не губиться: чого в картках немає, те в решти з’являється схованим', () => {
  const other = make('box', { id: 'other', children: [make('photo', { id: 'other-photo' }), make('text', { id: 'other-text', content: { text: 'Четверта' } }), make('badge', { id: 'other-badge', content: { text: 'Новинка' } })] });
  const base = insert(shop(), other, { type: 'in', parentId: 'block', beforeId: null });
  const page = move(base, 'other', { type: 'in', parentId: 'cards', beforeId: null });
  assert.deepEqual(kinds(page), ['photo text button badge', 'photo text button badge', 'photo text button badge', 'photo text button badge']);
  assert.deepEqual(cardsOf(page).map((one) => one.children[3]!.content.off ?? false), [true, true, true, false]);
  assert.equal(find(page, 'other-badge')!.content.text, 'Новинка');
  // Нова картка з панелі — лише заготовка, її зайве нікому не потрібне.
  assert.equal(kinds(insert(shop(), other, { type: 'in', parentId: 'cards', beforeId: null })).at(-1), 'photo text button');
});

test('кинули біля картки збоку — стало ще однією карткою, а не рядом у списку', () => {
  const page = insert(shop(), make('box', { id: 'new' }), { type: 'beside', targetId: 'b', side: 'before', mode: 'column' });
  assert.deepEqual(cardsOf(page).map((one) => one.id), ['a', 'new', 'b', 'c']);
});

test('у списку видно, що ще зміниться разом із вибраним', () => {
  const page = shop();
  assert.deepEqual(twinsOf(page, 'a-name'), ['b-name', 'c-name']);
  assert.deepEqual(twinsOf(page, 'b'), ['a', 'c']);
  assert.deepEqual(twinsOf(page, 'cards'), []);
});

test('вимкнули «Однакові картки» — далі кожна сама', () => {
  let page = setList(shop(), 'cards', false);
  page = setLook(page, 'a', { fill: 'dark' }, 'desktop');
  assert.deepEqual(cardsOf(page).map((one) => one.look.fill), ['dark', 'card', 'card']);
  assert.equal(cardOf(page, 'a-name'), undefined);
});

test('копія всього списку живе окремо від першого', () => {
  const copy = duplicate(shop(), 'cards');
  const second = find(copy.page, copy.id)!;
  const page = setLook(copy.page, second.children[0]!.id, { fill: 'dark' }, 'desktop');
  assert.deepEqual(find(page, copy.id)!.children.map((one) => one.look.fill), ['dark', 'dark', 'dark']);
  assert.deepEqual(cardsOf(page).map((one) => one.look.fill), ['card', 'card', 'card']);
});

test('частина картки, яку забрали зі списку, повертається туди окремим елементом', () => {
  const out = move(shop(), 'a', { type: 'in', parentId: 'block', beforeId: null });
  const page = move(out, 'a-photo', { type: 'in', parentId: 'b', beforeId: null });
  assert.deepEqual(twice(page), []);
  assert.deepEqual(kinds(page), ['photo text button photo', 'photo text button photo']);
});

test('картка одного списку лягає в картку іншого й нічого не подвоює', () => {
  const copy = duplicate(shop(), 'cards');
  const goal = find(copy.page, copy.id)!.children[0]!.id;
  const page = move(copy.page, 'a', { type: 'in', parentId: goal, beforeId: null });
  assert.deepEqual(twice(page), []);
  assert.deepEqual(kinds(page), ['photo text button', 'photo text button']);
  assert.deepEqual(find(page, copy.id)!.children.map((one) => one.children.length), [4, 4, 4]);
});

test('список, який поклали в картку іншого списку, стає звичайним контейнером', () => {
  const copy = duplicate(shop(), 'cards');
  const page = move(copy.page, copy.id, { type: 'in', parentId: 'a', beforeId: null });
  assert.deepEqual(twice(page), []);
  assert.deepEqual(flat(page.items).filter((one) => one.list).map((one) => one.id), ['cards']);
});

test('список вимкнули, кнопку перенесли в сусідню картку, увімкнули знову — кнопок там дві', () => {
  let page = setList(shop(), 'cards', false);
  page = move(page, 'a-buy', { type: 'in', parentId: 'b', beforeId: null });
  page = setList(page, 'cards', true);
  assert.deepEqual(twice(page), []);
  assert.deepEqual(kinds(page), ['photo text button button', 'photo text button button', 'photo text button button']);
});

test('зміна в списку не міняє стару сторінку', () => {
  const page = shop();
  const before = JSON.stringify(page);
  remove(setLook(page, 'a', { fill: 'dark' }, 'desktop'), 'b-photo');
  assert.equal(JSON.stringify(page), before);
});

// ——— Посилання ———

test('телефон, пошту, нік і сайт редактор упізнає сам', () => {
  assert.equal(readLink('+380 00 000-00-00')?.href, 'tel:+380000000000');
  assert.equal(readLink('(000) 000 00 00')?.href, 'tel:0000000000');
  assert.equal(readLink('tel:+380000000000')?.href, 'tel:+380000000000');
  assert.equal(readLink(' poshta@example.com ')?.href, 'mailto:poshta@example.com');
  assert.equal(readLink('@vygadanyi_nik')?.href, 'https://t.me/vygadanyi_nik');
  assert.equal(readLink('example.com/menu?a=1')?.href, 'https://example.com/menu?a=1');
  assert.equal(readLink('http://example.com')?.href, 'http://example.com/');
  assert.equal(readLink('example.com:8080/x')?.href, 'https://example.com:8080/x');
});

test('слова, порожнє й небезпечні адреси посиланням не стають', () => {
  for (const text of ['', '   ', 'просто слова', 'слово', 'javascript:alert(1)', 'javascript://example.com/%0aalert(1)', 'data:text/html,1', 'file:///etc/passwd']) {
    assert.equal(readLink(text), null, text);
  }
});

test('кнопка веде на блок, назовні або нікуди', () => {
  assert.deepEqual(linkOf({ text: 'Купити', to: 'goods' }), { href: '#goods', to: 'goods', newTab: false });
  assert.deepEqual(linkOf({ text: 'Сайт', href: 'example.com' }), { href: 'https://example.com/', newTab: true });
  assert.deepEqual(linkOf({ text: 'Дзвінок', href: '+380 00 000 00 00' }), { href: 'tel:+380000000000', newTab: false });
  assert.equal(linkOf({ text: 'Нікуди', to: '', href: 'javascript:alert(1)' }), null);
});

// ——— Збережений сайт ———

const reread = (page: unknown) => readPage(JSON.parse(JSON.stringify(page)));

test('збережений сайт читається таким самим', () => {
  let page = setPlace(sample(), 'a', { width: '1/2', over: { x: 'end', y: 'start', dx: 1, dy: -1 } }, 'phone');
  page = phoneOrder(page, 'cards', 'b', 'a');
  assert.deepEqual(reread(page), page);
  const cards = setContent(setApart(shop(), 'b', true), 'a-buy', { off: true, href: 'example.com' });
  assert.deepEqual(reread(cards), cards);
});

test('сайт зі старої версії відкривається: чого бракує, те стає звичайним', () => {
  const old = JSON.parse(JSON.stringify(sample()));
  delete old.items[0].place.side;
  delete old.items[0].look.focusX;
  // Стара версія дозволяла вибрати «Ряд» на телефоні, але нічого не міняла.
  old.items[0].phone = { place: { mode: 'row', gap: 4 } };
  const block = readPage(old)!.items[0]!;
  assert.equal(block.place.side, 'auto');
  assert.equal(block.look.focusX, 'center');
  assert.equal(flowOf(block, 'phone'), 'row');
  assert.equal(seen(block, 'phone').place.gap, 4);
});

test('закріплене далі межі після перезавантаження лишається закріпленим, лише ближче', () => {
  const over = { x: 'end', y: 'start', dx: 14, dy: -20 } as const;
  const page = setPlace(setPlace(sample(), 'a', { over }, 'desktop'), 'b', { over }, 'phone');
  const held = { x: 'end', y: 'start', dx: 12, dy: -12 };
  assert.deepEqual(find(reread(page)!, 'a')!.place.over, held);
  assert.deepEqual(find(reread(page)!, 'b')!.phone.place!.over, held);
});

test('зіпсований файл не ламає редактор', () => {
  for (const data of [null, 1, 'сайт', [], {}, { site: {}, items: 'x' }]) assert.equal(readPage(data), null);
  const page = readPage({
    site: { palette: 5 },
    items: [
      { id: 'one', kind: 'box', place: { mode: 'spiral', pad: 99, over: { x: 'far' } }, look: 'гарно', children: [{ id: 'one', kind: 'text', content: { text: 7, photo: 'jar' } }, { kind: 'script' }, null] },
      { id: 'two', kind: 'text', content: { text: 'Не блок' } },
    ],
  })!;
  const [block, second] = page.items as [Item, Item];
  assert.equal(block.place.mode, 'column');
  assert.equal(block.place.over, null);
  assert.equal(block.look.fill, 'none');
  assert.deepEqual(block.children.map((child) => [child.kind, child.content]), [['text', { photo: 'jar' }]]);
  // Два однакові id зробили б один із них недосяжним.
  assert.notEqual(block.children[0]!.id, block.id);
  // На самій сторінці лежать лише блоки.
  assert.equal(second.kind, 'box');
  assert.equal(second.children[0]!.content.text, 'Не блок');
});

// ——— Готові блоки ———

const empty = (): Page => ({ site: { palette: 'dusk', fonts: 'bold', corners: 'soft' }, items: [] });
const added = (id: string, page = empty()) => {
  const block = READY.find((one) => one.id === id)!.build();
  return { page: addBlock(page, block, null), block };
};

test('шапка стає першою, підвал останнім, решта — після того блока, де людина', () => {
  let page = addBlock(sample(), make('box', { id: 'footer', role: 'footer' }), 'title');
  page = addBlock(page, make('box', { id: 'header', role: 'header' }), 'title');
  page = addBlock(page, make('box', { id: 'new' }), 'photo');
  assert.deepEqual(page.items.map((item) => item.id), ['header', 'block', 'new', 'end', 'footer']);
  // Нічого не вибрано або вибрано підвал: новий блок стає над підвалом.
  for (const near of [null, 'footer']) {
    assert.equal(addBlock(page, make('box', { id: 'last' }), near).items.at(-2)!.id, 'last');
  }
});

test('кожен готовий блок зберігається й читається таким самим', () => {
  for (const { id } of READY) {
    const { page } = added(id);
    assert.deepEqual(reread(page), page, id);
    const all = flat(page.items).map((item) => item.id);
    assert.equal(new Set(all).size, all.length, `${id}: id не повторюються`);
  }
});

test('той самий готовий блок можна додати двічі', () => {
  const once = added('cards').page;
  const twice = added('cards', once).page;
  const all = flat(twice.items).map((item) => item.id);
  assert.equal(new Set(all).size, all.length);
});

test('картки в готових блоках справді однакові', () => {
  const lists = READY.flatMap(({ id }) => flat(added(id).page.items).filter((item) => item.list).map((list) => ({ id, list })));
  assert.ok(lists.length >= 3);
  for (const { id, list } of lists) {
    const slots = list.children.map((one) => flat(one.children).map(slotOf).join());
    assert.equal(new Set(slots).size, 1, id);
  }
});

test('фото й картка просто в блоці не займають усю ширину, а в картці займають', () => {
  const page = sample();
  const width = (id: string, parentId: string | null) => fitted(page, PARTS.find((part) => part.id === id)!, { type: 'in', parentId, beforeId: null }, 'desktop').place.width;
  assert.deepEqual([width('photo', 'block'), width('photo', null), width('photo', 'a')], ['1/2', '1/2', 'full']);
  assert.deepEqual([width('card', 'block'), width('card', 'cards')], ['1/3', 'full']);
  assert.equal(width('text', 'block'), 'auto');
});

test('«Дві колонки», додані на екрані телефона, і там стоять поруч', () => {
  const build = (target: 'desktop' | 'both') => fitted(sample(), PARTS.find((part) => part.id === 'columns')!, { type: 'in', parentId: 'block', beforeId: null }, target);
  assert.equal(flowOf(build('both'), 'phone'), 'row');
  assert.equal(flowOf(build('desktop'), 'phone'), 'column');
  assert.equal(flowOf(build('desktop'), 'desktop'), 'row');
});

test('зробити однаковими можна лише схожі картки', () => {
  assert.equal(canList(make('box', { children: [card('a', 'Сутінки'), card('b', 'Туман')] })), true);
  assert.equal(canList(make('box', { children: [card('a', 'Сутінки')] })), false);
  assert.equal(canList(make('box', { children: [card('a', 'Сутінки'), make('box', { children: [make('text')] })] })), false);
  assert.equal(canList(make('box', { children: [make('box'), make('box')] })), false);
  // Список у списку заплутав би: незрозуміло, яка картка головна.
  const inner = shop().items[0]!;
  assert.equal(canList(make('box', { children: [inner, inner] })), false);
});
