import world from "@/data/world.json";

// Shapes: Natural Earth (free to use), the edition with India's official borders. Robinson projection.

export interface Shape {
  code: string;
  name: string;
  /** Empty for countries too small to draw. */
  path: string;
  /** Small countries are shown as a dot. */
  dot: [x: number, y: number] | null;
}

export const SHAPES: Shape[] = (world.countries as (string | number)[][]).map(([code, name, path, x, y]) => ({
  code: String(code), name: String(name), path: String(path), dot: x === undefined ? null : [Number(x), Number(y)],
}));

const NAMES = new Map(SHAPES.map((s) => [s.code, s.name]));
export const nameOf = (code: string) => NAMES.get(code) ?? null;

const WITH_THE = new Set(["USA", "GBR", "ARE", "NLD", "PHL", "BHS", "MDV", "SLB", "MHL", "DOM", "CAF", "GMB", "COM", "SYC"]);
/** "the United States", for use inside a sentence. */
export const inText = (code: string) => `${WITH_THE.has(code) ? "the " : ""}${nameOf(code)}`;

/** Parts of the map: left, top, width, height. */
export const VIEWS = {
  world: ["World", [150, 0, 2850, 1274]],
  asia: ["Asia", [1740, 200, 900, 640]],
  europe: ["Europe", [1370, 70, 480, 350]],
  africa: ["Africa", [1310, 370, 720, 740]],
  americas: ["Americas", [330, 60, 900, 1220]],
} as const satisfies Record<string, readonly [string, readonly [number, number, number, number]]>;
export type ViewId = keyof typeof VIEWS;
