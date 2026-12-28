import './editor.css';
import { useEffect, useState } from 'react';
import { Flower, Icon } from './Icon';
import { PageFrame } from './PageFrame';
import { Panel } from './Panel';
import { sample } from './sample';
import { HEADER, type Draft } from './types';

const STORE = 'vilno-proba';

function load(): Draft {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '') as Draft;
  } catch {
    return sample;
  }
}

/** Що зараз відкрито. from каже, звідки прийшла людина: сторінка й панель прокручують одна одну, а не самі себе. */
export interface Spot { block: string; field: string; from: 'page' | 'panel'; turn: number }

export function App() {
  const [draft, setDraft] = useState(load);
  const [saved, setSaved] = useState(true);
  const [phone, setPhone] = useState(false);
  const [note, setNote] = useState('');
  const [spot, setSpot] = useState<Spot>({ block: HEADER, field: '', from: 'panel', turn: 0 });

  const go = (from: Spot['from']) => (block: string, field = '') =>
    setSpot((now) => ({ block, field, from, turn: now.turn + 1 }));

  function change(next: Draft) {
    setDraft(next);
    setSaved(false);
  }

  useEffect(() => {
    if (saved) return;
    const timer = setTimeout(() => {
      localStorage.setItem(STORE, JSON.stringify(draft));
      setSaved(true);
    }, 500);
    return () => clearTimeout(timer);
  }, [draft, saved]);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(''), 4000);
    return () => clearTimeout(timer);
  }, [note]);

  return (
    <div className="editor">
      <header className="bar">
        <h1><Flower />Vilno</h1>
        <p className="state" role="status">{saved ? 'Збережено' : 'Зберігаємо…'}</p>
        <div className="switch" role="group" aria-label="Як показати сторінку">
          <button type="button" aria-pressed={!phone} onClick={() => setPhone(false)}><Icon name="desktop" /><span>Комп’ютер</span></button>
          <button type="button" aria-pressed={phone} onClick={() => setPhone(true)}><Icon name="phone" /><span>Телефон</span></button>
        </div>
        <button type="button" className="publish" onClick={() => setNote('У пісочниці нічого не публікується. Цю кнопку зробимо на етапі 6.')}>
          Опублікувати
        </button>
      </header>
      <Panel draft={draft} spot={spot} go={go('panel')} change={change} reset={() => {
        if (confirm('Повернути початковий приклад? Ваші зміни в пісочниці зникнуть.')) {
          change(sample);
          go('panel')(HEADER);
        }
      }} />
      <main className={phone ? 'stage is-phone' : 'stage'}>
        <PageFrame draft={draft} spot={spot} pick={go('page')} />
      </main>
      {note && <p className="note" role="status">{note}</p>}
    </div>
  );
}
