// Спільний вигляд сайту й кроки розмірів. Міняєш тут одне значення — воно нове всюди.

import type { CSSProperties } from 'react';
import type { SiteLook, Step } from './model.ts';
import bowl from '../photos/bowl.svg';
import candle from '../photos/candle.svg';
import jar from '../photos/jar.svg';
import match from '../photos/match.svg';
import trio from '../photos/trio.svg';
import windowNight from '../photos/window.svg';

/** Фото за назвою, під якою їх пам’ятає сторінка. Власні фото людини додає редактор. */
export type PhotoBook = Record<string, { name: string; url: string; own?: boolean }>;

export const PHOTOS: PhotoBook = {
  candle: { name: 'Свічка без тла', url: candle },
  jar: { name: 'Свічка в склі', url: jar },
  bowl: { name: 'Свічка в чаші', url: bowl },
  trio: { name: 'Три свічки', url: trio },
  window: { name: 'Вікно вночі', url: windowNight },
  match: { name: 'Сірники', url: match },
};

interface Palette {
  name: string;
  base: string;
  soft: string;
  card: string;
  ink: string;
  accent: string;
  onAccent: string;
  /** Акцентний колір для тексту: темніший, щоб читався на світлому. */
  accentText: string;
  dark: string;
  onDark: string;
  darkAccent: string;
}

export const PALETTES: Record<string, Palette> = {
  dusk: {
    name: 'Сутінки',
    base: '#f3f0f7', soft: '#e2dbee', card: '#ffffff', ink: '#261b3d',
    accent: '#ff7d4d', onAccent: '#261b3d', accentText: '#a83510',
    dark: '#261b3d', onDark: '#f3f0f7', darkAccent: '#ff9b75',
  },
  sea: {
    name: 'Море',
    base: '#eff5f8', soft: '#d3e4ec', card: '#ffffff', ink: '#0b2a3a',
    accent: '#5cc4e0', onAccent: '#0b2a3a', accentText: '#0a5f7a',
    dark: '#0b2a3a', onDark: '#eff5f8', darkAccent: '#7fd6ec',
  },
  cherry: {
    name: 'Вишня',
    base: '#fff4f5', soft: '#fbdce1', card: '#ffffff', ink: '#3d0c1c',
    accent: '#c9184a', onAccent: '#ffffff', accentText: '#b01240',
    dark: '#4a0f23', onDark: '#fff4f5', darkAccent: '#ff9fb5',
  },
  night: {
    name: 'Ніч',
    base: '#1a1628', soft: '#272138', card: '#322b47', ink: '#f2eefa',
    accent: '#ffb088', onAccent: '#1a1628', accentText: '#ffb088',
    dark: '#0f0c19', onDark: '#f2eefa', darkAccent: '#ffb088',
  },
};

export const FONTS: Record<string, { name: string; head: string; body: string; weight: number; tight: string; size: number }> = {
  bold: { name: 'Виразні', head: "'Unbounded Variable'", body: "'Onest Variable'", weight: 500, tight: '-0.035em', size: 0.86 },
  book: { name: 'Книжкові', head: "'Literata Variable'", body: "'Onest Variable'", weight: 480, tight: '-0.025em', size: 1.06 },
  plain: { name: 'Прості', head: "'Onest Variable'", body: "'Onest Variable'", weight: 700, tight: '-0.035em', size: 1 },
};

export const CORNERS: Record<string, { name: string; box: number; button: number }> = {
  sharp: { name: 'Гострі', box: 0, button: 0 },
  soft: { name: 'М’які', box: 14, button: 10 },
  round: { name: 'Круглі', box: 32, button: 999 },
};

const pick = <T,>(set: Record<string, T>, key: string): T => set[key] ?? Object.values(set)[0]!;

export function siteVars(look: SiteLook): CSSProperties {
  const color = pick(PALETTES, look.palette);
  const font = pick(FONTS, look.fonts);
  const corner = pick(CORNERS, look.corners);
  return {
    '--base': color.base, '--soft': color.soft, '--card': color.card, '--ink': color.ink,
    '--accent': color.accent, '--on-accent': color.onAccent, '--accent-text': color.accentText,
    '--dark': color.dark, '--on-dark': color.onDark, '--dark-accent': color.darkAccent,
    '--head': `${font.head}, sans-serif`, '--body': `${font.body}, sans-serif`,
    '--head-weight': font.weight, '--tight': font.tight, '--head-size': font.size,
    '--corner': `${corner.box}px`, '--corner-button': `${corner.button}px`,
  } as CSSProperties;
}

/** Кроки відстаней. Самі меншають на вузькому екрані: cqw — частка ширини сайту. */
export const SPACE: Record<Step, string> = {
  0: '0px',
  1: '8px',
  2: '16px',
  3: 'clamp(18px, 2cqw, 24px)',
  4: 'clamp(24px, 3.4cqw, 40px)',
  5: 'clamp(40px, 5.4cqw, 64px)',
  6: 'clamp(56px, 8cqw, 96px)',
};

export const STEP_NAME: Record<Step, string> = { 0: 'Немає', 1: 'XS', 2: 'S', 3: 'M', 4: 'L', 5: 'XL', 6: 'XXL' };

/** Один крок зсуву «Поверх», у пікселях сайту. */
export const OVER_STEP = { desktop: 16, phone: 10 } as const;
