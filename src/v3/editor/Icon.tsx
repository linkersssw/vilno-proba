const paths = {
  tablet: 'M5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19V5Q3 3 5 3M10 18H14',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  unlock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0M12 14v3',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  component: 'm12 2 4 4-4 4-4-4zm6 6 4 4-4 4-4-4zM6 8l4 4-4 4-4-4zm6 6 4 4-4 4-4-4z',
  panel: 'M3 4h18v16H3zM14 4v16',
  logo: 'M12 2l9 5v10l-9 5-9-5V7zM8 15l4-7 4 7M10 13h4',
  heading: 'M5 4v16M19 4v16M5 12h14',
  cursor: 'M4 3l6 17 2-7 7-2L4 3zm8 10 7 7',
  more: 'M5 12a.8.8 0 1 1-1.6 0 .8.8 0 1 1 1.6 0M13 12a.8.8 0 1 1-1.6 0 .8.8 0 1 1 1.6 0M21 12a.8.8 0 1 1-1.6 0 .8.8 0 1 1 1.6 0',
  text: 'M5 7V5h14v2M12 5v14M9 19h6',
  icon: 'M12 2l3 6.5 7 1-5 5 .9 7-5.9-3.4L6 21.5l1-7-5-5 7-1z',
  image: 'M4 5h16q1 0 1 1v12q0 1-1 1H4q-1 0-1-1V6q0-1 1-1zM3 16l5-5 5 5 3-3 5 5M15.5 9h.1',
  button: 'M5 8h14q3 0 3 4t-3 4H5q-3 0-3-4t3-4zM8 12h8',
  line: 'M3 12h18',
  box: 'M4 4h16v16H4zM8 8h8v3H8zM8 14h8v2H8z',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  left: 'M19 12H5M11 6l-6 6 6 6',
  right: 'M5 12h14M13 6l6 6-6 6',
  out: 'M8 8h8v8H8zM4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  plus: 'M12 5v14M5 12h14',
  undo: 'M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3',
  redo: 'm16 5 4 4-4 4M20 9H10a5 5 0 0 0 0 10h3',
  desktop: 'M4 4h16q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V6q0-2 2-2M12 17v4M8 21h8',
  phone: 'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2M11 18h2',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'm5 13 4 4L19 7',
  grip: 'M9 6h.1M15 6h.1M9 12h.1M15 12h.1M9 18h.1M15 18h.1',
  bold: 'M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z',
  italic: 'M10 5h7M7 19h7M14 5l-4 14',
  link: 'M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700L12 17',
  tree: 'M4 5h16M8 12h12M12 19h8M4 5v7h4M4 12v7h8',
  look: 'M12 3a9 9 0 1 0 0 18c2 0 2-1.500 1.500-2.500-.8-1.500 0-3 2-3H18a3 3 0 0 0 3-3C21 7 17 3 12 3M7.500 11h.1M11 7h.1M16 8.500h.1',
  tune: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  eye: 'M2 12q4-7 10-7t10 7q-4 7-10 7T2 12M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  hidden: 'M4 4l16 16M9 6q1.500-.7 3-.7 6 0 10 6.700-1.300 2.300-3 3.900M6 8q-2.300 1.600-4 4 4 6.700 10 6.700 1.800 0 3.300-.6',
  save: 'M12 4v11M7 11l5 5 5-5M4 20h16',
  open: 'm9 6 6 6-6 6',
};
export type IconName = keyof typeof paths;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={name === 'grip' ? 2.6 : 1.75} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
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
