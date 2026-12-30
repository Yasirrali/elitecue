/**
 * A table seen from above, baulk end on the left. Positions are the official
 * ones in millimetres, so players see a table that is set up correctly. Only the
 * balls are drawn larger than life, to stay visible on a phone.
 */
const LENGTH = 3569;
const WIDTH = 1778;
const MIDDLE = WIDTH / 2;
const BAULK_LINE = 737;
const D_RADIUS = 292;
const BALL = 40;
const CUSHION = 55;
const RAIL = 175;

const PINK = (LENGTH / 2 + LENGTH) / 2;
const RED = "#c5352c";
const colours = [
  { x: BAULK_LINE, y: MIDDLE - D_RADIUS, fill: "#0b5c38" },
  { x: BAULK_LINE, y: MIDDLE, fill: "#7b4a26" },
  { x: BAULK_LINE, y: MIDDLE + D_RADIUS, fill: "#f0c232" },
  { x: LENGTH / 2, y: MIDDLE, fill: "#2a62b3" },
  { x: PINK, y: MIDDLE, fill: "#ee93b1" },
  { x: LENGTH - 324, y: MIDDLE, fill: "#17191b" },
];
const cueBall = (x: number, y: number) => ({ x, y, fill: "#faf6e9" });

const pack = [0, 1, 2, 3, 4].flatMap((row) => Array.from({ length: row + 1 }, (_, index) => ({
  x: PINK + BALL * 2 + 4 + row * BALL * Math.sqrt(3),
  y: MIDDLE + (index - row / 2) * BALL * 2,
  fill: RED,
})));
const scattered = [[2440, 640], [2620, 1330], [2830, 700], [2890, 1040], [2990, 560], [3020, 1210], [3080, 800], [3330, 1300]]
  .map(([x, y]) => ({ x, y, fill: RED }));

const balls = {
  ready: [...colours, ...pack, cueBall(BAULK_LINE - 70, MIDDLE + 150)],
  playing: [...colours, ...scattered, cueBall(2250, 1130)],
};
const pockets = [0, LENGTH].flatMap((x) => [{ x, y: 0 }, { x, y: WIDTH }])
  .concat([{ x: LENGTH / 2, y: -30 }, { x: LENGTH / 2, y: WIDTH + 30 }]);

/** Balls "ready" for the break, or part-way through a frame. Decorative: say the status in text. */
export function SnookerTable({ state, className = "" }: { state: keyof typeof balls | "empty"; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox={`${-RAIL} ${-RAIL} ${LENGTH + RAIL * 2} ${WIDTH + RAIL * 2}`} className={`block h-auto w-full ${className}`}>
      <rect x={-RAIL} y={-RAIL} width={LENGTH + RAIL * 2} height={WIDTH + RAIL * 2} rx={110} fill="#5f3320" />
      <rect x={-CUSHION - 22} y={-CUSHION - 22} width={LENGTH + CUSHION * 2 + 44} height={WIDTH + CUSHION * 2 + 44} rx={40} fill="#432214" />
      <rect x={-CUSHION} y={-CUSHION} width={LENGTH + CUSHION * 2} height={WIDTH + CUSHION * 2} rx={24} fill="#1d6a43" />
      <rect width={LENGTH} height={WIDTH} fill="#2c8a5a" />
      <path d={`M${BAULK_LINE} 0V${WIDTH}M${BAULK_LINE} ${MIDDLE - D_RADIUS}a${D_RADIUS} ${D_RADIUS} 0 0 0 0 ${D_RADIUS * 2}`} fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={9} />
      {pockets.map(({ x, y }) => <circle key={`${x},${y}`} cx={x} cy={y} r={72} fill="#0c1410" />)}
      {state !== "empty" && balls[state].map(({ x, y, fill }) => (
        <g key={`${x},${y}`}>
          <circle cx={x + 10} cy={y + 14} r={BALL} fill="#0c2417" fillOpacity={0.35} />
          <circle cx={x} cy={y} r={BALL} fill={fill} />
        </g>
      ))}
    </svg>
  );
}
