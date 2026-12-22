/**
 * Original HTB Academy artwork.
 *
 * Every illustration here is drawn from scratch as plain SVG shapes for this
 * project, so it carries no third-party licence, attribution or usage terms.
 * Colours follow the Academy palette (navy, gold, cream). All are decorative
 * (aria-hidden); the surrounding text carries the meaning.
 */
import type { SVGProps } from "react";

const NAVY = "#142d4e";
const DEEP = "#10233c";
const GOLD = "#c8a65a";
const GOLD_LIGHT = "#e5c77d";
const CREAM = "#f7f4ed";
const SAND = "#ebe4d3";

type Props = SVGProps<SVGSVGElement>;

const base = { "aria-hidden": true, focusable: false } as const;

/** Hero panel: rising steps toward a flag, under a sun. */
export const HeroArt = (props: Props) => (
  <svg {...base} viewBox="0 0 480 400" preserveAspectRatio="xMaxYMax slice" {...props}>
    <circle cx="395" cy="95" r="36" fill={GOLD} />
    {[66, 98, 130, 162].map((r, i) => (
      <circle key={r} cx="395" cy="95" r={r} fill="none" stroke={GOLD} strokeOpacity={0.4 - i * 0.08} />
    ))}
    {[0, 1, 2, 3, 4].map((i) => {
      const h = 36 + i * 32;
      const x = 190 + i * 58;
      return (
        <g key={i}>
          <rect x={x} y={400 - h} width="58" height={h} fill={["#1b3a63", "#21457a", "#274f8c", "#2d5a9e", "#3566ad"][i]} />
          <rect x={x} y={400 - h} width="62" height="4" fill={GOLD} />
        </g>
      );
    })}
    <path d="M436 272V220" stroke={GOLD_LIGHT} strokeWidth="2" />
    <path d="M436 220l28 10-28 10z" fill={GOLD_LIGHT} />
        {[[60, 60], [120, 34], [250, 50], [300, 120], [210, 130]].map(([x, y]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r="1.8" fill={CREAM} fillOpacity=".7" />
    ))}
  </svg>
);

/** Learning pathways: four ascending stages joined by a path. */
export const PathwaysArt = (props: Props) => (
  <svg {...base} viewBox="0 0 1200 190" preserveAspectRatio="xMidYMax meet" {...props}>
    <rect x="0" y="186" width="1200" height="4" fill={GOLD} fillOpacity=".5" />
    {[0, 1, 2, 3].map((i) => {
      const h = 50 + i * 40;
      const x = 6 + i * 298;
      return (
        <g key={i}>
          <rect x={x} y={190 - h} width="288" height={h} fill={SAND} />
          <rect x={x} y={190 - h} width="288" height="5" fill={GOLD} />
          <rect x={x + 120} y={190 - h - 18} width="14" height="14" fill={NAVY} transform={`rotate(45 ${x + 127} ${190 - h - 11})`} />
        </g>
      );
    })}
    <path d="M127 122L425 82L723 42L1021 2" fill="none" stroke={NAVY} strokeOpacity=".35" strokeDasharray="5 8" />
  </svg>
);

/** Calendar card header: a city skyline at dusk, for evening learning. */
export const DuskArt = (props: Props) => {
  const buildings = [
    [10, 70, 44], [60, 40, 50], [116, 85, 38], [160, 55, 54], [220, 95, 40], [266, 48, 52], [324, 78, 46], [376, 60, 54],
  ];
  return (
    <svg {...base} viewBox="0 0 440 170" preserveAspectRatio="xMidYMax slice" {...props}>
      <rect width="440" height="170" fill={NAVY} />
      <circle cx="82" cy="44" r="22" fill={GOLD_LIGHT} />
      <circle cx="94" cy="38" r="20" fill={NAVY} />
      {[[190, 26], [250, 44], [320, 22], [380, 50], [150, 60], [420, 30]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" fill={CREAM} fillOpacity=".75" />
      ))}
      {buildings.map(([x, h, w], i) => (
        <g key={i}>
          <rect x={x} y={170 - h} width={w} height={h} fill={i % 2 ? "#0d1f36" : DEEP} />
          {Array.from({ length: Math.floor(h / 16) }).flatMap((_, r) =>
            [0, 1].map((c) => ((r * 3 + c * 5 + i) % 4 === 0
              ? <rect key={`${r}-${c}`} x={x + 9 + c * 18} y={170 - h + 9 + r * 16} width="6" height="8" fill={GOLD} fillOpacity=".85" />
              : null)),
          )}
        </g>
      ))}
    </svg>
  );
};

/** Organisations: a connected team around a shared goal. */
export const TeamArt = (props: Props) => {
  const cx = 240, cy = 150, R = 100;
  const nodes = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 6 - Math.PI / 2;
    return [cx + R * Math.cos(a) * 1.35, cy + R * Math.sin(a)] as const;
  });
  return (
    <svg {...base} viewBox="0 0 480 300" preserveAspectRatio="xMidYMid meet" {...props}>
      <rect width="480" height="300" fill={SAND} />
      {Array.from({ length: 10 }).flatMap((_, r) =>
        Array.from({ length: 16 }).map((__, c) => (
          <circle key={`${r}-${c}`} cx={15 + c * 30} cy={15 + r * 30} r="1.3" fill={NAVY} fillOpacity=".18" />
        )),
      )}
      {nodes.map(([x, y], i) => (
        <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke={NAVY} strokeOpacity=".4" />
      ))}
      {nodes.map(([x, y], i) => (
        <path key={`r${i}`} d={`M${x} ${y}L${nodes[(i + 1) % 6][0]} ${nodes[(i + 1) % 6][1]}`} stroke={GOLD} strokeOpacity=".6" strokeDasharray="3 6" />
      ))}
      <rect x={cx - 34} y={cy - 34} width="68" height="68" fill={NAVY} />
      <rect x={cx - 24} y={cy - 24} width="48" height="48" fill="none" stroke={GOLD} strokeWidth="2" />
      <rect x={cx - 8} y={cy - 8} width="16" height="16" fill={GOLD} />
      {nodes.map(([x, y], i) => (
        <g key={`n${i}`}>
          <rect x={x - 22} y={y - 22} width="44" height="44" fill="#fff" stroke={NAVY} strokeOpacity=".5" />
          <circle cx={x} cy={y - 5} r="6" fill={i % 2 ? GOLD : NAVY} />
          <path d={`M${x - 11} ${y + 14}q11-17 22 0z`} fill={i % 2 ? GOLD : NAVY} />
        </g>
      ))}
    </svg>
  );
};

/** Why HTB Academy: aim, then hit the mark. */
export const TargetArt = (props: Props) => (
  <svg {...base} viewBox="0 0 480 220" preserveAspectRatio="xMidYMid meet" {...props}>
    {[88, 64, 40, 16].map((r, i) => (
      <circle key={r} cx="300" cy="118" r={r} fill={i % 2 ? GOLD : "none"} fillOpacity={i % 2 ? 0.9 : 0} stroke={GOLD_LIGHT} strokeOpacity=".7" />
    ))}
    <path d="M300 18v200M200 118h200" stroke={GOLD_LIGHT} strokeOpacity=".25" />
    <path d="M60 196L296 122" stroke={CREAM} strokeWidth="3" />
    <path d="M296 122l-20-3 6 14z" fill={CREAM} />
    <path d="M60 196l-4-16 12 4zM74 191l-4-16 12 4zM88 186l-4-16 12 4z" fill={GOLD_LIGHT} />
    <path d="M30 210h60M30 210v-40" stroke={GOLD_LIGHT} strokeOpacity=".4" />
  </svg>
);
