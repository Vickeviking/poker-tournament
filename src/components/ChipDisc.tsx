type Props = {
  hex: string;
  size?: number;
  label?: string | number;
};

// Stylized poker-chip disc using SVG with the classic dashed edge.
export default function ChipDisc({ hex, size = 44, label }: Props) {
  const s = size;
  const r = s / 2;
  const dashes = 8;
  return (
    <svg
      width={s}
      height={s}
      viewBox={`0 0 ${s} ${s}`}
      xmlns="http://www.w3.org/2000/svg"
      style={{ filter: `drop-shadow(0 4px 10px rgba(0,0,0,0.4))` }}
    >
      <defs>
        <radialGradient id={`g-${hex.replace('#', '')}`} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.0" />
        </radialGradient>
      </defs>
      {/* base */}
      <circle cx={r} cy={r} r={r - 1} fill={hex} stroke="rgba(0,0,0,0.5)" strokeWidth="1" />
      {/* dashed white edges (classic chip look) */}
      {Array.from({ length: dashes }).map((_, i) => {
        const angle = (i / dashes) * 360;
        const a1 = ((angle - 8) * Math.PI) / 180;
        const a2 = ((angle + 8) * Math.PI) / 180;
        const ro = r - 1;
        const ri = r - 5;
        const x1 = r + ro * Math.cos(a1);
        const y1 = r + ro * Math.sin(a1);
        const x2 = r + ro * Math.cos(a2);
        const y2 = r + ro * Math.sin(a2);
        const x3 = r + ri * Math.cos(a2);
        const y3 = r + ri * Math.sin(a2);
        const x4 = r + ri * Math.cos(a1);
        const y4 = r + ri * Math.sin(a1);
        return (
          <path
            key={i}
            d={`M${x1},${y1} A${ro},${ro} 0 0 1 ${x2},${y2} L${x3},${y3} A${ri},${ri} 0 0 0 ${x4},${y4} Z`}
            fill="rgba(255,255,255,0.95)"
          />
        );
      })}
      {/* inner ring */}
      <circle cx={r} cy={r} r={r - 7} fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth="1.5" />
      <circle cx={r} cy={r} r={r - 11} fill={hex} stroke="rgba(255,255,255,0.4)" strokeWidth="1" />
      {/* gloss */}
      <circle cx={r} cy={r} r={r - 11} fill={`url(#g-${hex.replace('#', '')})`} />
      {/* label */}
      {label != null && (
        <text
          x={r}
          y={r + s * 0.085}
          textAnchor="middle"
          fontSize={s * 0.32}
          fontWeight="700"
          fill={['#f5f7ff', '#fef08a', '#ffffff'].includes(hex.toLowerCase()) ? '#0f172a' : '#ffffff'}
          style={{ fontFamily: 'Space Grotesk, system-ui, sans-serif' }}
        >
          {label}
        </text>
      )}
    </svg>
  );
}
