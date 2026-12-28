const paths = {
  heading: 'M6 5v14M18 5v14M6 12h12',
  text: 'M4 6h16M4 10h16M4 14h16M4 18h10',
  photo: 'M4 5h16q1 0 1 1v12q0 1-1 1H4q-1 0-1-1V6q0-1 1-1zM3 16l5-5 5 5 3-3 5 5M15.5 9h.1',
  button: 'M5 8h14q3 0 3 4t-3 4H5q-3 0-3-4t3-4zM8 12h8',
  list: 'M4 7h9M4 12h9M4 17h9M18 7h2M18 12h2M18 17h2',
  quote: 'M4 5h16v11h-9l-5 4v-4H4z',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  plus: 'M12 5v14M5 12h14',
  undo: 'M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3',
  redo: 'm16 5 4 4-4 4M20 9H10a5 5 0 0 0 0 10h3',
  desktop: 'M4 4h16q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V6q0-2 2-2M12 17v4M8 21h8',
  phone: 'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2M11 18h2',
  close: 'M6 6l12 12M18 6 6 18',
};
export type IconName = keyof typeof paths;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
  );
}

export function Flower() {
  return (
    <svg aria-hidden="true" width="28" height="28" viewBox="0 0 32 32" fill="var(--sun)">
      {Array.from({ length: 10 }, (_, i) => <ellipse key={i} cx="16" cy="8" rx="3.3" ry="7.6" transform={`rotate(${i * 36} 16 16)`} />)}
      <circle cx="16" cy="16" r="3.5" fill="var(--ink)" />
    </svg>
  );
}
