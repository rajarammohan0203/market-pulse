import { ReactNode } from "react";

// Windows cannot show flag emojis (it shows "US", "GB"), so these small pictures look the same on every device.
// They are simplified drawings on a 24 x 16 grid.

const star = (cx: number, cy: number, r: number, points = 5) =>
  Array.from({ length: points * 2 }, (_, i) => {
    const radius = i % 2 ? r * 0.42 : r;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    return `${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`;
  }).join(" ");

const Star = ({ x, y, r, fill, points }: { x: number; y: number; r: number; fill: string; points?: number }) => (
  <polygon points={star(x, y, r, points)} fill={fill} />
);

const Bands = ({ colors }: { colors: string[] }) => (
  <>{colors.map((fill, i) => <rect key={i} y={(16 / colors.length) * i} width="24" height={16 / colors.length + 0.1} fill={fill} />)}</>
);

const UnionJack = () => (
  <>
    <rect width="24" height="16" fill="#012169" />
    <path d="M0 0 24 16M24 0 0 16" stroke="#fff" strokeWidth="3.2" />
    <path d="M0 0 24 16M24 0 0 16" stroke="#C8102E" strokeWidth="1.3" />
    <path d="M12 0V16M0 8H24" stroke="#fff" strokeWidth="5.2" />
    <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="3" />
  </>
);

const Canton = () => <svg width="12" height="8" viewBox="0 0 24 16"><UnionJack /></svg>;

const FLAGS: Record<string, [name: string, picture: ReactNode]> = {
  US: ["United States", <>
    <Bands colors={Array.from({ length: 13 }, (_, i) => (i % 2 ? "#fff" : "#B22234"))} />
    <rect width="10.5" height="8.7" fill="#3C3B6E" />
    {[1.5, 3.4, 5.3, 7.2].flatMap((y, row) => [1.6, 4, 6.4, 8.8].map((x) => <circle key={`${x}${y}`} cx={x + (row % 2 ? 0.2 : 0)} cy={y} r="0.55" fill="#fff" />))}
  </>],
  EU: ["European Union", <>
    <rect width="24" height="16" fill="#003399" />
    {Array.from({ length: 12 }, (_, i) => <Star key={i} x={12 + 5.2 * Math.sin((i * Math.PI) / 6)} y={8 - 5.2 * Math.cos((i * Math.PI) / 6)} r={1.1} fill="#FFCC00" />)}
  </>],
  GB: ["United Kingdom", <UnionJack />],
  JP: ["Japan", <><rect width="24" height="16" fill="#fff" /><circle cx="12" cy="8" r="4.8" fill="#BC002D" /></>],
  CN: ["China", <>
    <rect width="24" height="16" fill="#DE2910" />
    <Star x={4.5} y={4.5} r={2.5} fill="#FFDE00" />
    {[[8.4, 1.8], [10, 3.6], [10, 6], [8.4, 7.8]].map(([x, y]) => <Star key={y} x={x} y={y} r={0.9} fill="#FFDE00" />)}
  </>],
  RU: ["Russia", <Bands colors={["#fff", "#0039A6", "#D52B1E"]} />],
  AE: ["United Arab Emirates", <><Bands colors={["#00732F", "#fff", "#000"]} /><rect width="6.5" height="16" fill="#FF0000" /></>],
  MY: ["Malaysia", <>
    <Bands colors={Array.from({ length: 14 }, (_, i) => (i % 2 ? "#fff" : "#CC0001"))} />
    <rect width="12" height="9.15" fill="#010066" />
    <circle cx="4.6" cy="4.6" r="3" fill="#FFCC00" /><circle cx="5.7" cy="4.6" r="2.5" fill="#010066" />
    <Star x={8} y={4.6} r={2.1} points={14} fill="#FFCC00" />
  </>],
  SG: ["Singapore", <>
    <Bands colors={["#EF3340", "#fff"]} />
    <circle cx="5" cy="4" r="2.8" fill="#fff" /><circle cx="6.2" cy="4" r="2.6" fill="#EF3340" />
    {[[7.6, 2.2], [9.2, 3.4], [8.6, 5.3], [6.6, 5.3], [6, 3.4]].map(([x, y]) => <Star key={x} x={x} y={y} r={0.75} fill="#fff" />)}
  </>],
  NZ: ["New Zealand", <>
    <rect width="24" height="16" fill="#012169" /><Canton />
    {[[18, 3.2], [15.4, 7], [20.6, 6.2], [18, 12.4]].map(([x, y]) => <g key={y}><Star x={x} y={y} r={1.7} fill="#fff" /><Star x={x} y={y} r={1.15} fill="#C8102E" /></g>)}
  </>],
  AU: ["Australia", <>
    <rect width="24" height="16" fill="#012169" /><Canton />
    <Star x={6} y={12} r={2.2} points={7} fill="#fff" />
    {[[18, 2.8], [15.2, 7], [20.8, 6.2], [18, 13], [19.4, 8.8]].map(([x, y], i) => <Star key={y} x={x} y={y} r={i === 4 ? 0.7 : 1.3} points={i === 4 ? 5 : 7} fill="#fff" />)}
  </>],
  KR: ["South Korea", <>
    <rect width="24" height="16" fill="#fff" />
    <g transform="rotate(33 12 8)"><circle cx="12" cy="8" r="4" fill="#0047A0" /><path d="M8 8a4 4 0 0 1 8 0a2 2 0 0 1-4 0a2 2 0 0 0-4 0" fill="#CD2E3A" /></g>
    {[[5, 3.6, -56], [19, 12.4, -56], [19, 3.6, 56], [5, 12.4, 56]].map(([x, y, turn]) => <path key={`${x}${y}`} d="M-1.5-1h3M-1.5 0h3M-1.5 1h3" stroke="#000" strokeWidth="0.6" transform={`translate(${x} ${y}) rotate(${turn})`} />)}
  </>],
  TH: ["Thailand", <Bands colors={["#A51931", "#F4F5F8", "#2D2A4A", "#2D2A4A", "#F4F5F8", "#A51931"]} />],
  HK: ["Hong Kong", <>
    <rect width="24" height="16" fill="#DE2910" />
    {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="12" cy="4.9" rx="1.5" ry="2.7" fill="#fff" transform={`rotate(${a} 12 8)`} />)}
  </>],
  DE: ["Germany", <Bands colors={["#000", "#DD0000", "#FFCE00"]} />],
  NL: ["Netherlands", <Bands colors={["#AE1C28", "#fff", "#21468B"]} />],
  IE: ["Ireland", <><rect width="24" height="16" fill="#fff" /><rect width="8" height="16" fill="#169B62" /><rect x="16" width="8" height="16" fill="#FF883E" /></>],
  IN: ["India", <>
    <Bands colors={["#FF9933", "#fff", "#138808"]} />
    <circle cx="12" cy="8" r="2" fill="none" stroke="#000080" strokeWidth="0.5" /><path d="M10 8H14M12 6V10M10.6 6.6 13.4 9.4M13.4 6.6 10.6 9.4" stroke="#000080" strokeWidth="0.25" />
  </>],
};

export const Flag = ({ code, className = "h-5" }: { code?: string; className?: string }) => {
  const flag = code && FLAGS[code];
  if (!flag) return null;
  return (
    <svg
      viewBox="0 0 24 16"
      role="img"
      aria-label={`Flag of ${flag[0]}`}
      className={`${className} aspect-[3/2] w-auto shrink-0 rounded-[3px] ring-1 ring-white/15`}
      preserveAspectRatio="none"
    >
      {flag[1]}
    </svg>
  );
};
