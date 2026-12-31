import type { ReactNode } from 'react';

type Props<Value extends string> = {
  label: string;
  value: Value;
  options: { value: Value; name: string; icon?: ReactNode; disabled?: boolean }[];
  onChange: (value: Value) => void;
};

/** Кілька варіантів в одному рядку, вибраний лише один. */
export function Choice<Value extends string>({ label, value, options, onChange }: Props<Value>) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          aria-disabled={option.disabled}
          onClick={() => !option.disabled && onChange(option.value)}
        >
          {option.icon}
          {option.name}
        </button>
      ))}
    </div>
  );
}
