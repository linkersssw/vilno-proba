import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Spot } from './App';
import { PageView } from './PageView';
import pageCss from './page/page.css?inline';
import marksCss from './page/marks.css?inline';
import themesCss from '../themes.css?inline';
import type { Draft } from './types';

interface Props { draft: Draft; spot: Spot; pick: (block: string, field?: string) => void }

/** Сторінка живе в рамці: її стилі не змішуються з редактором, а «Телефон» справді вмикає вигляд для телефона. */
export function PageFrame({ draft, spot, pick }: Props) {
  const [doc, setDoc] = useState<Document | null>(null);

  useEffect(() => {
    if (!doc || spot.from === 'page') return;
    const block = doc.querySelector<HTMLElement>(`[data-block="${spot.block}"]`);
    const target = (spot.field && doc.querySelector<HTMLElement>(`[data-field="${spot.field}"]`)) || block;
    const view = doc.defaultView;
    if (!target || !view) return;
    const box = target.getBoundingClientRect();
    if (box.top >= 40 && box.bottom <= view.innerHeight - 40) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    view.scrollTo({ top: view.scrollY + box.top - 80, behavior: calm ? 'auto' : 'smooth' });
  }, [doc, spot]);

  return (
    <div className="page-frame">
      <iframe
        title="Ваша сторінка"
        srcDoc={'<!DOCTYPE html><html lang="uk"><head><meta charset="utf-8"></head><body data-theme="Льон"></body></html>'}
        onLoad={(event) => setDoc(event.currentTarget.contentDocument)}
      />
      {doc && createPortal(<style>{themesCss + pageCss + marksCss}</style>, doc.head)}
      {doc && createPortal(<PageView draft={draft} spot={spot} pick={pick} />, doc.body)}
    </div>
  );
}
