/** Прості малюнки замість фото, доки немає справжніх. */
export function Art({ name }: { name: string }) {
  const same = { viewBox: '0 0 320 320', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': true } as const;
  if (name === 'nails') {
    const nails = [['#c98f8a', 44], ['#a5525c', 20], ['#5b2e3a', 0], ['#8a6a5c', 16], ['#d9b9a8', 40]] as const;
    return (
      <svg {...same}>
        <rect width="320" height="320" fill="#e6d5ce" />
        {nails.map(([color, y], i) => (
          <g key={color} transform={`translate(${24 + i * 56} ${74 + y})`}>
            <path d="M0 60C0 18 8 0 24 0s24 18 24 60v130H0z" fill={color} />
            <path d="M10 62c0-24 3-38 9-46" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="5" strokeLinecap="round" />
          </g>
        ))}
        <rect y="246" width="320" height="74" fill="#f6ede8" />
      </svg>
    );
  }
  if (name === 'pole') {
    return (
      <svg {...same}>
        <rect width="320" height="320" fill="#2e3237" />
        <clipPath id="pole"><rect x="116" y="66" width="88" height="188" /></clipPath>
        <rect x="116" y="66" width="88" height="188" fill="#f3f1ec" />
        <g clipPath="url(#pole)">{[0, 1, 2, 3, 4].map(i => <path key={i} d={`M100 ${100 + i * 56}l120-60v24l-120 60z`} fill={i % 2 ? '#8d9299' : '#17191c'} />)}</g>
        <path d="M104 46h112v20H104zM104 254h112v20H104zM136 30h48v16h-48z" fill="#e9dfc8" />
      </svg>
    );
  }
  return (
    <svg {...same}>
      <rect width="320" height="320" fill="#2b635c" />
      <circle cx="160" cy="160" r="122" fill="#e6efeb" />
      <circle cx="160" cy="160" r="82" fill="#fff" />
      <circle cx="160" cy="160" r="68" fill="#6a3f1e" />
      <path d="M160 206c-34-18-42-38-32-52 9-12 25-9 32 4 7-13 23-16 32-4 10 14 2 34-32 52z" fill="#efe1cf" />
      <path d="M236 128q36-8 38 20t-34 26" fill="none" stroke="#fff" strokeWidth="14" strokeLinecap="round" />
    </svg>
  );
}
