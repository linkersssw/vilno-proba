// Дрібні частини панелей: значки, перемикачі, дев’ять точок.

import type { ReactNode } from 'react';
import type { Kind, Side } from '../core/model.ts';

const PATHS = {
  box: 'M4 5h16v14H4z',
  text: 'M5 6h14M12 6v13',
  photo: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.2v.1',
  button: 'M3 8h18v8H3zM8 12h8',
  badge: 'M12 3l2.3 2.6 3.4-.5.6 3.4 3 1.7-1.5 3.1 1 3.3-3.3 1-1.4 3.2-3.3-1-3.3 1-1.4-3.2-3.3-1 1-3.3L4.3 10l3-1.7.6-3.4 3.4.5z',
  line: 'M4 12h16',
  column: 'M5 5h14v4H5zM5 10.5h14v4H5zM5 16h14v3H5z',
  row: 'M4 6h4v12H4zM10 6h4v12h-4zM16 6h4v12h-4z',
  grid: 'M4 5h10v14H4zM16 5h4v6h-4zM16 13h4v6h-4z',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  left: 'M19 12H5M11 6l-6 6 6 6',
  right: 'M5 12h14M13 6l6 6-6 6',
  out: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  into: 'M11 7v6h6M20 4l-9 9M18 14v6H4V6h6',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  hide: 'M4 4l16 16M10 6.3A9 9 0 0121 12a13 13 0 01-2.6 3.2M6.3 7.7A13 13 0 003 12s3.300 6 9 6a9 9 0 003.700-.8M10 10.200a2.600 2.600 0 003.700 3.700',
  desktop: 'M3 5h18v11H3zM9 20h6M12 16v4',
  phone: 'M7 3h10v18H7zM11 18h2',
  both: 'M2 5h13v10H2zM6 19h5M17 9h5v11h-5z',
  layers: 'M12 4l9 5-9 5-9-5zM3 14l9 5 9-5',
  plus: 'M12 5v14M5 12h14',
  tune: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M6 15v4',
  chevron: 'M9 6l6 6-6 6',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  warn: 'M12 4l9 16H3zM12 10v4M12 17v.1',
  grip: 'M9 6v.1M15 6v.1M9 12v.1M15 12v.1M9 18v.1M15 18v.1',
};

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export const kindIcon = (kind: Kind, mode?: 'column' | 'row' | 'grid'): IconName => (kind === 'box' ? (mode ?? 'box') : kind);

export function Field({ label, changed, children }: { label: string; changed?: boolean | undefined; children: ReactNode }) {
  return (
    <div className="field" role="group" aria-label={label}>
      <div className="field-label">
        {label}
        {changed && <span className="field-changed">своє на телефоні</span>}
      </div>
      {children}
    </div>
  );
}

export interface Option<T extends string | number> {
  value: T;
  label: string;
  icon?: IconName;
}

export function Choice<T extends string | number>({ value, options, onPick, shape }: { value: T; options: Option<T>[]; onPick: (value: T) => void; shape?: 'pairs' | 'widths' }) {
  return (
    <div className={`choice ${shape ? `choice-${shape}` : ''}`}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onPick(option.value)}>
          {option.icon && <Icon name={option.icon} />}
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, label, hint, onChange }: { on: boolean; label: string; hint?: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" className="toggle" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <i />
    </button>
  );
}

const SIDES: Side[] = ['start', 'center', 'end'];
const X_NAME = { start: 'ліворуч', center: 'посередині', end: 'праворуч' };
const Y_NAME = { start: 'Угорі', center: 'По центру', end: 'Внизу' };

/** Дев’ять точок: кути, краї й середина. */
export function Nine({ x, y, onPick }: { x: Side | null; y: Side | null; onPick: (x: Side, y: Side) => void }) {
  return (
    <div className="nine">
      {SIDES.map((row) =>
        SIDES.map((column) => (
          <button
            key={row + column}
            type="button"
            aria-label={`${Y_NAME[row]} ${X_NAME[column]}`}
            title={`${Y_NAME[row]} ${X_NAME[column]}`}
            aria-pressed={x === column && y === row}
            onClick={() => onPick(column, row)}
          />
        )),
      )}
    </div>
  );
}

export function Stepper({ label, value, min, max, onPick }: { label: string; value: number; min: number; max: number; onPick: (value: number) => void }) {
  return (
    <div className="stepper">
      <span>{label}</span>
      <button type="button" aria-label={`${label}: менше`} disabled={value <= min} onClick={() => onPick(value - 1)}>−</button>
      <output>{value}</output>
      <button type="button" aria-label={`${label}: більше`} disabled={value >= max} onClick={() => onPick(value + 1)}>+</button>
    </div>
  );
}
