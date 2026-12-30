// Вікно редактора: верхня смуга, панелі, полотно й клавіші.
// На комп’ютері панелі стоять обабіч полотна, на телефоні відкриваються знизу.

import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { addBlock, duplicate, find, insert, leaveRow, moveIn, moveOut, pairUp, pathTo, remove, setContent, setFlow, setPlace, shift } from '../core/actions.ts';
import { fitted, type Part } from '../core/blocks.ts';
import { cardOf } from '../core/list.ts';
import type { PhotoBook } from '../core/looks.ts';
import { flowOf, isOver, nudge, ordered, seen, type Device, type Page, type Target } from '../core/model.ts';
import { samplePage } from '../core/sample.ts';
import { BlocksPanel, PartsPanel } from './Add.tsx';
import { Canvas, type PanelDrag, type View } from './Canvas.tsx';
import { spotFor } from './drop.ts';
import { readFile, saveFile } from './files.ts';
import { GroupBody, groupsOf, Inspector, type Group, type GroupId, type Tools } from './Inspector.tsx';
import { useKeyboardRoom } from './keyboard.ts';
import { usePhotos } from './photos.ts';
import { Preview } from './Preview.tsx';
import { SitePanel } from './SitePanel.tsx';
import { titleOf, useEditor } from './state.ts';
import { Tree } from './Tree.tsx';
import { Dialog, Icon, useMedia, type IconName } from './ui.tsx';

type Panel = 'parts' | 'blocks' | 'tree';
type Sheet = Panel | 'site' | GroupId | null;

interface Action {
  name: string;
  /** Коротко, для кнопки під палець. */
  short: string;
  icon: IconName;
  keys?: string;
  off?: boolean;
  run: () => void;
}

/** Той самий поділ, що в editor.css: вузьке вікно або телефон, повернутий набік. */
const NARROW = '(max-width: 860px), (max-height: 500px) and (pointer: coarse)';
const TIP = 'vilno-proba-tip';

/** Чи вже казали, що елемент піднімається довгим натисканням. Без сховища промовчимо, щоб не повторювати щоразу. */
function firstTouch(): boolean {
  try {
    if (localStorage.getItem(TIP)) return false;
    localStorage.setItem(TIP, '1');
    return true;
  } catch {
    return false;
  }
}

const PANELS: Record<Panel, string> = { parts: 'Елементи', blocks: 'Готові блоки', tree: 'Структура' };
const isGroup = (sheet: Sheet): sheet is GroupId => sheet !== null && sheet !== 'site' && !(sheet in PANELS);

export function App({ savedPhotos }: { savedPhotos: PhotoBook }) {
  const editor = useEditor();
  const { page, selected, commit, select, undo, redo } = editor;
  const photos = usePhotos(savedPhotos);
  const narrow = useMedia(NARROW);
  const [wanted, setWanted] = useState<View>(narrow ? 'phone' : 'desktop');
  const [active, setActive] = useState<Device>('desktop');
  // З телефона сайт роблять цілком, а на комп’ютері екран телефона відкривають, щоб його підправити.
  const [scope, setScope] = useState<'both' | 'phone'>(narrow ? 'both' : 'phone');
  const [left, setLeft] = useState<Panel>('parts');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [textId, setTextId] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const previewButton = useRef<HTMLButtonElement>(null);
  const [dialog, setDialog] = useState<'new' | 'help' | null>(null);
  const [panelDrag, setPanelDrag] = useState<PanelDrag | null>(null);
  const [covered, setCovered] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ text: string; undo: boolean } | null>(null);
  useKeyboardRoom();

  const view: View = narrow && wanted === 'both' ? 'phone' : wanted;
  const device: Device = view === 'both' ? active : view;
  const target: Target = device === 'desktop' ? 'desktop' : scope;
  const item = find(page, selected);
  const path = pathTo(page.items, selected);
  const parent = path.at(-2);
  const groups = item ? groupsOf(page, item) : [];
  const shownSheet: Sheet = isGroup(sheet) && !groups.some((group) => group.id === sheet) ? null : sheet;

  // Фото й файл читаються не миттєво. Доки вони читаються, людина могла змінити сторінку.
  const latest = useRef(page);
  latest.current = page;

  const say = useCallback((text: string, canUndo = false) => setToast({ text, undo: canUndo }), []);
  // Повідомлення говорить про останню дію. Після наступної «Повернути» скасувало б уже не те, а відкрита панель хоче місця.
  const told = useRef({ toast, page, shownSheet });
  useEffect(() => {
    const old = told.current;
    told.current = { toast, page, shownSheet };
    if (!toast) return;
    if (old.toast === toast && (old.page !== page || old.shownSheet !== shownSheet)) return setToast(null);
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast, page, shownSheet]);

  const reportCovered = useCallback((next: Record<string, string>) => {
    setCovered((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  }, []);
  const startPanelDrag = (next: PanelDrag) => {
    setPanelDrag(next);
    // Панель знизу закривала б сторінку, на яку тягнуть.
    if (narrow) setSheet(null);
  };
  const endPanelDrag = useCallback(() => setPanelDrag(null), []);
  const endText = useCallback(() => setTextId(null), []);

  const choose = (id: string | null) => {
    select(id);
    if (id && narrow && matchMedia('(pointer: coarse)').matches && firstTouch()) say('Затримай палець, щоб перетягнути');
    const next = find(page, id);
    if (sheet === 'site' ? id !== null : isGroup(sheet) && !(next && groupsOf(page, next).some((group) => group.id === sheet))) setSheet(null);
  };

  const show = (next: View) => {
    setWanted(next);
    if (next === 'both') setActive('phone');
  };

  /** Показує панель: на комп’ютері ліворуч, на телефоні знизу. */
  const openPanel = (panel: Panel) => (narrow ? setSheet(panel) : setLeft(panel));

  /** Натиснули на вибране ще раз: людина хоче змінити саме слова або саме фото. */
  const open = (id: string) => {
    const one = find(page, id);
    if (!one || one.kind === 'box' || one.kind === 'line') return;
    if (!narrow) {
      if (one.kind !== 'photo') setTextId(id);
      return;
    }
    // iPhone відкриває клавіатуру, лише якщо поле вибрали в ту саму мить, коли торкнулися екрана.
    flushSync(() => setSheet(one.kind === 'photo' ? 'photo' : 'text'));
    const field = document.querySelector<HTMLTextAreaElement>('[data-words]');
    field?.focus();
    field?.setSelectionRange(field.value.length, field.value.length);
  };

  // ——— Додавання ———

  const addPart = (part: Part) => {
    const { spot } = spotFor(page, selected, part, device);
    const one = fitted(page, part, spot, target);
    commit(insert(page, one, spot, device), { select: one.id });
    setSheet(null);
  };

  const addReady = (part: Part) => {
    const block = part.build();
    commit(addBlock(page, block, selected), { select: block.id });
    setSheet(null);
  };

  const upload = async (file: File, id: string) => {
    try {
      const { id: photo, kept } = await photos.add(file);
      commit(setContent(latest.current, id, { photo }));
      if (!kept) say('Фото вже на сторінці, але браузер його не запам’ятав. Збережи копію сайту у файл.');
    } catch {
      say('Це фото не відкрилося. Спробуй JPEG або PNG.');
    }
  };

  // ——— Сайт цілком ———

  const save = async () => {
    try {
      await saveFile(page, photos.book);
      say('Копію збережено в завантаженнях');
    } catch {
      say('Копія не збереглася. Спробуй ще раз.');
    }
  };

  const openFile = async (file: File) => {
    const saved = await readFile(file);
    if (!saved) return say('Це не сайт із цього редактора. Потрібен файл vilno-….json');
    const kept = await photos.restore(saved.photos);
    commit(saved.page, { select: null });
    setSheet(null);
    say(kept ? 'Сайт відкрито' : 'Сайт відкрито, але браузер не запам’ятав його фото', true);
  };

  const startNew = (next: Page) => {
    commit(next, { select: null });
    setDialog(null);
    setSheet(null);
    if (!next.items.length && !narrow) setLeft('blocks');
    say('Новий сайт готовий', true);
  };

  // ——— Дії з вибраним ———

  const actions: Action[] = [];
  if (item) {
    const flow = parent ? flowOf(parent, device) : 'page';
    const sideways = parent !== undefined && flow !== 'column' && flow !== 'page' && !isOver(item, device);
    // Закріплене поверх не стоїть у порядку, тож «Вище» для нього — це справді вище на око.
    const over = isOver(item, device) ? seen(item, device).place.over : null;
    const step = (by: -1 | 1) => {
      if (!over) return shift(page, item.id, by, target);
      const next = nudge(over, 0, by);
      return next.dy === over.dy ? page : setPlace(page, item.id, { over: next }, target);
    };
    const earlier = step(-1);
    const later = step(1);
    const home = cardOf(page, item.id);
    const isCard = home?.card.id === item.id;
    // Будова в комп’ютера й телефона спільна. «Лише телефон» уміє тільки скласти готовий ряд інакше.
    const phoneOnly = target === 'phone';
    const left = parent && phoneOnly && flow === 'row' ? setFlow(page, parent.id, 'column', 'phone') : leaveRow(page, item.id, device);
    const paired = phoneOnly && parent?.place.mode === 'column' ? page : pairUp(page, item.id, device);
    const hides = phoneOnly && parent !== undefined;
    const title = titleOf(item);
    actions.push(
      { name: sideways ? 'Лівіше' : 'Вище', short: sideways ? 'Лівіше' : 'Вище', icon: sideways ? 'left' : 'up', keys: 'Alt+↑', off: earlier === page, run: () => commit(earlier) },
      { name: sideways ? 'Правіше' : 'Нижче', short: sideways ? 'Правіше' : 'Нижче', icon: sideways ? 'right' : 'down', keys: 'Alt+↓', off: later === page, run: () => commit(later) },
      left !== page
        ? { name: 'Забрати з ряду', short: 'З ряду', icon: 'leave', run: () => commit(left) }
        : { name: 'Поставити поруч із сусідом', short: 'Поруч', icon: 'pair', off: paired === page, run: () => commit(paired) },
      {
        name: isCard ? 'Ще одна картка' : 'Копія',
        short: isCard ? 'Ще картка' : 'Копія',
        icon: 'copy',
        keys: 'Ctrl+D',
        run: () => {
          const next = duplicate(page, item.id);
          commit(next.page, { select: next.id });
        },
      },
      hides
        ? { name: 'Сховати на телефоні', short: 'Сховати', icon: 'hide', keys: 'Delete', run: () => { commit(setPlace(page, item.id, { onPhone: 'hide' }, 'both'), { select: parent.id }); say(`«${title}» сховано на телефоні`, true); } }
        : { name: 'Видалити', short: 'Видалити', icon: 'trash', keys: 'Delete', run: () => { commit(remove(page, item.id), { select: parent?.id ?? null }); say(home && !isCard ? `«${title}» видалено в усіх картках` : `«${title}» видалено`, true); } },
    );
  }
  const [up, down, , copy, away] = actions;

  // ——— Клавіші ———

  const closePreview = () => {
    // Спершу редактор має ожити: неактивна кнопка фокуса не візьме.
    flushSync(() => setPreview(false));
    previewButton.current?.focus();
  };

  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  keys.current = (event) => {
    if (preview) {
      if (event.key === 'Escape') closePreview();
      return;
    }
    const at = event.target as HTMLElement;
    if (dialog || at.closest('input, textarea, select, [contenteditable]')) return;
    const command = event.ctrlKey || event.metaKey;
    const run = (what: () => void) => {
      event.preventDefault();
      what();
    };
    if (command && event.code === 'KeyZ') return run(event.shiftKey ? redo : undo);
    if (command && event.code === 'KeyY') return run(redo);
    if (event.key === 'Escape') return run(() => (shownSheet ? setSheet(null) : choose(parent?.id ?? null)));
    if (command && event.code === 'KeyD') return run(() => copy?.run());
    if (event.key === 'Delete' || event.key === 'Backspace') return run(() => away?.run());
    if (event.altKey && item) {
      if (event.key === 'ArrowUp') return run(() => up?.off || up?.run());
      if (event.key === 'ArrowDown') return run(() => down?.off || down?.run());
      if (event.key === 'ArrowLeft') return run(() => target !== 'phone' && commit(moveOut(page, item.id, device)));
      if (event.key === 'ArrowRight') return run(() => target !== 'phone' && commit(moveIn(page, item.id, device)));
    }
    // Прості стрілки й Enter потрібні самим кнопкам, тому тут лише коли людина на полотні.
    if (at !== document.body && !(at.closest('.scroller') && !at.closest('button'))) return;
    const list = parent ? ordered(parent, device) : page.items;
    const index = list.findIndex((one) => one.id === selected);
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') return run(() => choose((list[index + 1] ?? list.at(-1))?.id ?? null));
    if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') return run(() => choose((list[index - 1] ?? list[0])?.id ?? null));
    if (event.key === 'Enter' && item) return run(() => (item.children[0] ? choose(item.children[0].id) : open(item.id)));
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const tools: Tools | undefined = item && { page, item, photos: photos.book, device, target, covered: covered[item.id], onCommit: commit, onUpload: upload, onCopy: () => copy?.run() };

  const scopeSwitch = device === 'phone' && (
    <div className="choice" role="group" aria-label="Де міняти вигляд">
      <button type="button" aria-pressed={scope === 'both'} onClick={() => setScope('both')}>Усюди</button>
      <button type="button" aria-pressed={scope === 'phone'} onClick={() => setScope('phone')}>Лише телефон</button>
    </div>
  );

  const panel = (which: Panel) => {
    switch (which) {
      case 'parts': return <PartsPanel where={(part) => spotFor(page, selected, part, device).text} onAdd={addPart} onDrag={startPanelDrag} />;
      case 'blocks': return <BlocksPanel site={page.site} photos={photos.book} where={path[0] && path[0].role !== 'footer' ? `Стане під блоком «${titleOf(path[0])}»` : 'Стане внизу сторінки'} onAdd={addReady} onDrag={startPanelDrag} />;
      case 'tree': return <Tree page={page} device={device} selected={selected} covered={covered} onSelect={choose} />;
    }
  };

  const sitePanel = <SitePanel page={page} onCommit={commit} onNew={() => setDialog('new')} onSave={save} onOpen={openFile} onHelp={() => setDialog('help')} />;

  return (
    <>
      {/* Під переглядом редактор лишається на місці: людина повертається туди, де зупинилася. */}
      <div className="app" inert={preview}>
        <header className="topbar">
          <strong className="brand">Проба редактора</strong>
          <div className="group">
            <button type="button" className="tool" aria-label="Скасувати" title="Скасувати, Ctrl+Z" disabled={!editor.canUndo} onClick={undo}><Icon name="undo" /></button>
            <button type="button" className="tool" aria-label="Повернути" title="Повернути, Ctrl+Shift+Z" disabled={!editor.canRedo} onClick={redo}><Icon name="redo" /></button>
          </div>
          <div className="choice view" role="group" aria-label="Пристрій">
            {([['desktop', 'Комп’ютер'], ['phone', 'Телефон'], ['both', 'Обидва']] as [View, string][]).filter(([value]) => !narrow || value !== 'both').map(([value, label]) => (
              <button key={value} type="button" aria-label={label} aria-pressed={view === value} onClick={() => show(value)}><Icon name={value} />{!narrow && label}</button>
            ))}
          </div>
          {narrow ? (
            <button type="button" className="tool" aria-label="Вигляд сайту, новий сайт і копія" aria-pressed={shownSheet === 'site'} onClick={() => setSheet(shownSheet === 'site' ? null : 'site')}><Icon name="site" /></button>
          ) : (
            <button type="button" className="quiet" aria-pressed={!item} onClick={() => choose(null)}><Icon name="site" /> Сайт</button>
          )}
          <button ref={previewButton} type="button" className="main-button" onClick={() => setPreview(true)}><Icon name="eye" />Переглянути</button>
        </header>

        {!narrow && (
          <aside className="panel left">
            <div className="choice left-tabs" role="group" aria-label="Ліва панель">
              {(['parts', 'blocks', 'tree'] as Panel[]).map((name) => <button key={name} type="button" aria-pressed={left === name} onClick={() => setLeft(name)}>{name === 'blocks' ? 'Блоки' : PANELS[name]}</button>)}
            </div>
            <div className="left-body" key={left}>{panel(left)}</div>
          </aside>
        )}

        <main className="middle">
          <div className="pathbar">
            {narrow && <button type="button" className="tool" aria-label="Структура сторінки" aria-pressed={shownSheet === 'tree'} onClick={() => setSheet(shownSheet === 'tree' ? null : 'tree')}><Icon name="layers" /></button>}
            <Path items={path.map((one) => ({ id: one.id, title: titleOf(one) }))} onSelect={choose} />
            {!narrow && (
              <div className="actions">
                {actions.map((action) => (
                  <button key={action.icon} type="button" className="tool" aria-label={action.name} title={action.keys ? `${action.name}, ${action.keys}` : action.name} disabled={action.off ?? false} onClick={action.run}>
                    <Icon name={action.icon} />{(action.icon === 'pair' || action.icon === 'leave') && action.short}
                  </button>
                ))}
              </div>
            )}
          </div>
          {!editor.saved && (
            <p className="banner" role="alert">
              Браузер не дає зберігати. Закриєш вкладку — зміни зникнуть. <button type="button" onClick={save}>Зберегти копію</button>
            </p>
          )}
          <Canvas
            page={page}
            photos={photos.book}
            view={view}
            device={device}
            target={target}
            narrow={narrow}
            selected={selected}
            textId={textId}
            panelDrag={panelDrag}
            onPanelDragEnd={endPanelDrag}
            onDevice={setActive}
            onSelect={choose}
            onOpen={open}
            onTextEnd={endText}
            onAdd={openPanel}
            onCommit={commit}
            onCovered={reportCovered}
          />
          <div className="toast-place" role="status">
            {toast && (
              <div className="toast">
                {toast.text}
                {toast.undo && editor.canUndo && <button type="button" onClick={() => { undo(); setToast(null); }}>Повернути</button>}
              </div>
            )}
          </div>
        </main>

        {!narrow && (
          <aside className="panel right">
            {tools ? (
              <Inspector {...tools} scope={scopeSwitch ? <div className="scope-row"><span>Вигляд міняю</span>{scopeSwitch}</div> : <p className="scope"><Icon name="desktop" /> Телефон візьме те саме</p>} />
            ) : sitePanel}
          </aside>
        )}

        {narrow && (
          <Dock
            actions={actions}
            groups={groups}
            sheet={shownSheet}
            onSheet={setSheet}
            scope={scopeSwitch}
            // Вибраний контейнер найчастіше хочуть наповнити, а порожню сторінку — почати з блока.
            onAdd={() => setSheet(item ? 'parts' : 'blocks')}
          >
            {shownSheet === 'site' ? sitePanel : isGroup(shownSheet) ? tools && <GroupBody id={shownSheet} {...tools} /> : shownSheet && panel(shownSheet)}
          </Dock>
        )}

        {dialog === 'new' && (
          <Dialog title="Новий сайт" onClose={() => setDialog(null)}>
            <p>Теперішній сайт зникне з редактора. Якщо він ще потрібен, спершу збережи копію у файл.</p>
            <button type="button" className="wide-button" onClick={save}><Icon name="download" /> Зберегти копію теперішнього</button>
            <button type="button" className="wide-button" onClick={() => startNew({ site: page.site, items: [] })}>Почати з порожньої сторінки</button>
            <button type="button" className="wide-button" onClick={() => startNew(samplePage())}>Почати з прикладу крамниці</button>
          </Dialog>
        )}
        {dialog === 'help' && <Help narrow={narrow} onClose={() => setDialog(null)} />}
      </div>
      {preview && <Preview page={page} photos={photos.book} onClose={closePreview} />}
    </>
  );
}

/** Де лежить вибране. Довгий шлях прокручується, щоб видно було його кінець. */
function Path({ items, onSelect }: { items: { id: string; title: string }[]; onSelect: (id: string | null) => void }) {
  const nav = useRef<HTMLElement>(null);
  const end = items.at(-1)?.id;
  const all = items.map((one) => one.id + one.title).join();
  useEffect(() => {
    if (nav.current) nav.current.scrollLeft = nav.current.scrollWidth;
  }, [all]);
  if (!items.length) return <p className="path-hint">Натисни на те, що хочеш змінити</p>;
  return (
    <nav ref={nav} aria-label="Шлях до вибраного">
      <button type="button" onClick={() => onSelect(null)}>Сторінка</button>
      {items.map((one) => (
        <span key={one.id}>
          <Icon name="chevron" />
          <button type="button" aria-current={one.id === end} onClick={() => onSelect(one.id)}>{one.title}</button>
        </span>
      ))}
    </nav>
  );
}

/** Низ екрана телефона: дії з вибраним, частини налаштувань і панель, що відкрилася. */
function Dock({ actions, groups, sheet, onSheet, scope, onAdd, children }: {
  actions: Action[];
  groups: Group[];
  sheet: Sheet;
  onSheet: (sheet: Sheet) => void;
  scope: React.ReactNode;
  onAdd: () => void;
  children: React.ReactNode;
}) {
  const adding = sheet === 'parts' || sheet === 'blocks';
  const group = groups.find((one) => one.id === sheet);
  const tabs: { id: Exclude<Sheet, null>; label: string; icon: IconName }[] = groups.length ? groups : [{ id: 'tree', label: 'Структура', icon: 'layers' }, { id: 'site', label: 'Вигляд сайту', icon: 'site' }];
  return (
    <footer className="dock">
      {sheet ? (
        <section className="sheet">
          <header>
            {adding ? (
              <div className="choice" role="group" aria-label="Що додати">
                {(['parts', 'blocks'] as const).map((name) => <button key={name} type="button" aria-pressed={sheet === name} onClick={() => onSheet(name)}>{PANELS[name]}</button>)}
              </div>
            ) : group?.scoped && scope ? (
              scope
            ) : (
              <h2>{group?.label ?? (sheet === 'tree' ? 'Структура' : 'Сайт')}</h2>
            )}
            <button type="button" className="done" onClick={() => onSheet(null)}>Готово</button>
          </header>
          <div className="sheet-body" key={sheet}>{children}</div>
        </section>
      ) : (
        actions.length > 0 && (
          <div className="dock-actions" role="group" aria-label="Дії з вибраним">
            {actions.map((action) => (
              <button key={action.icon} type="button" aria-label={action.name} disabled={action.off ?? false} onClick={action.run}><Icon name={action.icon} />{action.short}</button>
            ))}
          </div>
        )
      )}
      <nav className="dock-tabs" aria-label="Панелі">
        <button type="button" className="dock-add" aria-pressed={adding} onClick={() => (adding ? onSheet(null) : onAdd())}><Icon name="plus" />Додати</button>
        <div>
          {tabs.map((tab) => <button key={tab.id} type="button" aria-pressed={sheet === tab.id} onClick={() => onSheet(sheet === tab.id ? null : tab.id)}><Icon name={tab.icon} />{tab.label}</button>)}
        </div>
      </nav>
    </footer>
  );
}

function Help({ narrow, onClose }: { narrow: boolean; onClose: () => void }) {
  const tips: [string, string][] = narrow
    ? [
        ['Вибрати', 'Торкнись тексту, фото чи картки. Стрілка на синьому написі вибирає те, у чому воно лежить.'],
        ['Змінити слова', 'Торкнись вибраного тексту ще раз.'],
        ['Переставити', 'Затримай палець на елементі, доки він не підніметься, і тягни. Синя лінія покаже, куди він стане.'],
        ['Поставити в ряд', 'Вибери елемент і натисни «Поруч». Або піднеси його до правого чи лівого краю сусіда.'],
        ['Змінити лише телефон', 'У налаштуваннях вигляду вибери «Лише телефон». Тоді комп’ютер лишиться як був.'],
        ['Помилився', 'Стрілка назад угорі скасовує до ста останніх змін.'],
      ]
    : [
        ['Вибрати', 'Клацни на текст, фото чи картку. Esc вибирає те, у чому воно лежить.'],
        ['Змінити слова', 'Клацни на вибраний текст ще раз і друкуй просто на сторінці.'],
        ['Переставити', 'Тягни елемент. Синя лінія покаже, куди він стане. Кинеш збоку від іншого — вийде ряд.'],
        ['Змінити ширину', 'Потягни за білу ручку на правому краї.'],
        ['Телефон', 'Він бере все з комп’ютера. Угорі перемкни на телефон і підправ, що треба, лише там.'],
        ['Клавіші', 'Alt зі стрілками переставляє, Ctrl+D робить копію, Delete видаляє, Ctrl+Z скасовує.'],
      ];
  return (
    <Dialog title="Як користуватися" onClose={onClose}>
      <dl className="tips">
        {tips.map(([name, how]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{how}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
