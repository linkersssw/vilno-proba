const paths = {
  header: 'M3 5q0-1 1-1h16q1 0 1 1v14q0 1-1 1H4q-1 0-1-1z M3 10h18',
  footer: 'M3 5q0-1 1-1h16q1 0 1 1v14q0 1-1 1H4q-1 0-1-1z M3 14h18',
  about: 'M4 7V4h16v3 M12 4v16 M8 20h8',
  services: 'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',
  contacts: 'M3 6q0-1 1-1h16q1 0 1 1v12q0 1-1 1H4q-1 0-1-1z M3 6l9 7 9-7',
  open: 'm6 9 6 6 6-6',
  desktop: 'M4 4h16q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V6q0-2 2-2 M12 17v4M8 21h8',
  phone: 'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2M11 18h2',
  plus: 'M12 5v14M5 12h14',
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
