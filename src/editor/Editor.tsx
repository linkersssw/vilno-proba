import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import {
  appendBelow,
  findBelow,
  findNeighbor,
  findPartner,
  findPhoneLayout,
  placeApart,
  placeBeside,
  setPhoneLayout,
} from '../core/actions.ts';
import { canRedo, canUndo, emptyHistory, record, redo, undo } from '../core/history.ts';
import type { Page, PageElement } from '../core/page.ts';
import { PageView } from '../core/PageView.tsx';
import { Choice } from './Choice.tsx';
import { samplePage } from './samplePage.ts';
import { historyShortcut } from './shortcuts.ts';
import './editor.css';

const kindNames: Record<PageElement['kind'], string> = {
  photo: 'Фото',
  heading: 'Заголовок',
  text: 'Текст',
  button: 'Кнопка',
};

function describe(element: PageElement) {
  return element.kind === 'photo' ? element.alt : element.text;
}

function focusSelected() {
  document.querySelector<HTMLElement>('.editor-pick[aria-pressed="true"]')?.focus();
}

function actionHint(below: PageElement | null, partner: PageElement | null, neighbor: PageElement | null) {
  if (below) {
    const name = below.kind === 'button' ? `кнопка «${below.text}»` : kindNames[below.kind].toLowerCase();
    return `Внизу колонки буде ${name}`;
  }
  if (partner) return '«Окремо» розділить ряд на всіх екранах';
  if (neighbor) return `Стане поруч із «${describe(neighbor)}»`;
  return 'Сусіди вже стоять по двоє. Спершу розведіть їх';
}

export function Editor() {
  const [page, setPage] = useState<Page>(samplePage);
  const [history, setHistory] = useState(emptyHistory);
  const [selected, setSelected] = useState<PageElement | null>(null);
  const [view, setView] = useState<'computer' | 'phone'>('computer');

  const partner = selected && findPartner(page, selected.id);
  const neighbor = selected && findNeighbor(page, selected.id);
  const below = selected && findBelow(page, selected.id);
  const phoneLayout = selected && findPhoneLayout(page, selected.id);
  const preview = below ?? neighbor;

  // Дія може прибрати кнопку або переставити елемент, на якому стояв фокус.
  // Тоді повертаємо людину з клавіатурою до вибраного елемента.
  const hadKeyboardFocus = useRef(false);
  useLayoutEffect(() => {
    if (hadKeyboardFocus.current && document.activeElement === document.body) focusSelected();
    hadKeyboardFocus.current = false;
  }, [page]);

  function showPage(next: Page) {
    hadKeyboardFocus.current = document.activeElement?.matches('button:focus-visible') ?? false;
    setPage(next);
  }

  // Кожна дія спершу кладе теперішню сторінку в історію — тоді її можна відмінити.
  function act(action: (page: Page, elementId: string) => Page) {
    if (!selected) return;
    const next = action(page, selected.id);
    if (next === page) return;
    setHistory(record(history, page, next));
    showPage(next);
  }

  function handleUndo() {
    const step = undo(history, page);
    if (!step) return;
    setHistory(step.history);
    showPage(step.page);
  }

  function handleRedo() {
    const step = redo(history, page);
    if (!step) return;
    setHistory(step.history);
    showPage(step.page);
  }

  function deselectOnEmptyPlace(event: MouseEvent) {
    if (!(event.target as Element).closest('button')) setSelected(null);
  }

  // Слухаємо вікно, а не панель: після клацання по порожньому місцю фокус іде на body,
  // і клавіатура має працювати й тоді. Слухач без залежностей — завжди зі свіжим станом.
  useEffect(() => {
    function onWindowKeyDown(event: globalThis.KeyboardEvent) {
      // Скасувати й повернути працюють і з клавіатури, як скрізь.
      const shortcut = historyShortcut(event);
      if (shortcut) {
        event.preventDefault();
        if (shortcut === 'undo') handleUndo();
        else handleRedo();
        return;
      }
      if (event.key !== 'Escape') return;
      focusSelected();
      setSelected(null);
    }
    window.addEventListener('keydown', onWindowKeyDown);
    return () => window.removeEventListener('keydown', onWindowKeyDown);
  });

  return (
    <div className={view === 'phone' ? 'editor editor-phone-view' : 'editor'}>
      <div className="editor-view">
        <Choice
          label="Як показати сторінку"
          value={view}
          onChange={setView}
          options={[
            {
              value: 'computer',
              name: 'Комп’ютер',
              icon: (
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <path d="M3 4h18v12H3zM8 20h8M12 16v4" />
                </svg>
              ),
            },
            {
              value: 'phone',
              name: 'Телефон',
              icon: (
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <path d="M7 2.5h10v19H7zM11 18h2" />
                </svg>
              ),
            },
          ]}
        />
      </div>

      <main className="editor-canvas" onClick={deselectOnEmptyPlace}>
        <PageView
          page={page}
          wrapElement={(element, content) => (
            <div className={element.id === preview?.id ? 'editor-element editor-element-neighbor' : 'editor-element'}>
              {/* Кнопка сайту в редакторі не натискається: торкання вибирає її, як і будь-який елемент. */}
              <div inert>{content}</div>
              <button
                className="editor-pick"
                type="button"
                aria-label={`${kindNames[element.kind]}: ${describe(element)}`}
                aria-pressed={element.id === selected?.id}
                onClick={() => setSelected(element)}
              />
            </div>
          )}
        />
      </main>

      <div className="editor-bar" role="toolbar" aria-label="Дії зі сторінкою">
        <p className="editor-status" role="status">
          {selected ? (
            <>
              <strong>{kindNames[selected.kind]}</strong>
              <span>{actionHint(below, partner, neighbor)}</span>
            </>
          ) : (
            'Торкніться елемента на сторінці'
          )}
        </p>
        {selected && phoneLayout && (
          <div className="editor-phone-setting">
            <span aria-hidden="true">На телефоні</span>
            <Choice
              label="Ряд на телефоні"
              value={phoneLayout}
              onChange={(layout) => act((current, elementId) => setPhoneLayout(current, elementId, layout))}
              options={[
                { value: 'beside', name: 'Поруч' },
                { value: 'stacked', name: 'Одне під одним' },
              ]}
            />
          </div>
        )}
        <div className="editor-buttons">
          {/* aria-disabled, а не disabled: вимкнена кнопка губить фокус, щойно крок був останній. */}
          <button
            className="editor-history"
            type="button"
            aria-label="Скасувати останню дію"
            title="Скасувати (Ctrl+Z)"
            aria-disabled={!canUndo(history)}
            onClick={handleUndo}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M3 7v6h6" />
              <path d="M21 17a9 9 0 0 0-15-6.7L3 13" />
            </svg>
          </button>
          <button
            className="editor-history"
            type="button"
            aria-label="Повернути відмінену дію"
            title="Повернути (Ctrl+Y)"
            aria-disabled={!canRedo(history)}
            onClick={handleRedo}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M21 7v6h-6" />
              <path d="M3 17a9 9 0 0 1 15-6.7L21 13" />
            </svg>
          </button>
          {selected && (
            <button
              className={below ? 'editor-action editor-apart' : 'editor-action'}
              type="button"
              disabled={!partner && !neighbor}
              onClick={() => act(partner ? placeApart : placeBeside)}
            >
              <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
                {partner ? (
                  <path d="M3 3h14v5.5H3zM3 11.5h14V17H3z" />
                ) : (
                  <path d="M3 3h5.5v14H3zM11.5 3H17v14h-5.5z" />
                )}
              </svg>
              {partner ? 'Окремо' : 'Поруч'}
            </button>
          )}
          {below && (
            <button className="editor-action" type="button" onClick={() => act(appendBelow)}>
              Додати знизу
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
