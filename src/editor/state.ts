// Пам’ять редактора: сторінка, історія для «Скасувати» і збереження в браузері.

import { useCallback, useEffect, useReducer, useState } from 'react';
import { find } from '../core/actions.ts';
import { KIND_NAME, type Item, type Page } from '../core/model.ts';
import { samplePage } from '../core/sample.ts';
import { readPage } from '../core/saved.ts';

const KEY = 'vilno-proba-1';

/** tag збирає дрібні зміни підряд (літеру за літерою) в один крок історії. */
export type Commit = (page: Page, options?: { select?: string | null; tag?: string }) => void;

interface State {
  page: Page;
  past: Page[];
  future: Page[];
  /** Що міняли останнім. Набір тексту підряд — один крок історії, а не крок на літеру. */
  tag: string;
  at: number;
  selected: string | null;
}

type Action =
  | { type: 'commit'; page: Page; select?: string | null | undefined; tag?: string | undefined; now: number }
  | { type: 'select'; id: string | null }
  | { type: 'undo' }
  | { type: 'redo' };

const keep = (page: Page, id: string | null) => (find(page, id) ? id : null);

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'select':
      return state.selected === action.id ? state : { ...state, selected: action.id, tag: '' };
    case 'commit': {
      const selected = keep(action.page, action.select === undefined ? state.selected : action.select);
      if (action.page === state.page) return selected === state.selected ? state : { ...state, selected };
      const joined = action.tag !== undefined && action.tag === state.tag && action.now - state.at < 1200;
      return {
        page: action.page,
        past: joined ? state.past : [...state.past, state.page].slice(-100),
        future: [],
        tag: action.tag ?? '',
        at: action.now,
        selected,
      };
    }
    case 'undo': {
      const page = state.past.at(-1);
      if (!page) return state;
      return { ...state, page, past: state.past.slice(0, -1), future: [state.page, ...state.future], tag: '', selected: keep(page, state.selected) };
    }
    case 'redo': {
      const page = state.future[0];
      if (!page) return state;
      return { ...state, page, past: [...state.past, state.page], future: state.future.slice(1), tag: '', selected: keep(page, state.selected) };
    }
  }
}

function load(): Page {
  try {
    const saved = readPage(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
    if (saved) return saved;
  } catch {
    // Зіпсоване збереження не має закривати редактор: починаємо з прикладу.
  }
  return samplePage();
}

export function useEditor() {
  const [state, dispatch] = useReducer(reduce, null, () => ({ page: load(), past: [], future: [], tag: '', at: 0, selected: null }));
  const [saved, setSaved] = useState(true);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state.page));
      setSaved(true);
    } catch {
      // Браузер може заборонити збереження або не мати місця. Мовчати про це не можна: зміни зникнуть разом із вкладкою.
      setSaved(false);
    }
  }, [state.page]);

  const commit = useCallback<Commit>((page, options = {}) => {
    dispatch({ type: 'commit', page, select: options.select, tag: options.tag, now: Date.now() });
  }, []);
  const select = useCallback((id: string | null) => dispatch({ type: 'select', id }), []);
  const undo = useCallback(() => dispatch({ type: 'undo' }), []);
  const redo = useCallback(() => dispatch({ type: 'redo' }), []);

  return { ...state, saved, commit, select, undo, redo, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}

/** Назва для людини: у тексту й кнопки це самі слова, якщо їм не дали окремої назви. */
export function titleOf(item: Item): string {
  const own = item.name && item.name !== KIND_NAME[item.kind];
  if (own || !item.content.text) return item.name || KIND_NAME[item.kind];
  const text = item.content.text.replace(/\s+/g, ' ').trim();
  return text.length > 24 ? `${text.slice(0, 23).trimEnd()}…` : text || KIND_NAME[item.kind];
}
