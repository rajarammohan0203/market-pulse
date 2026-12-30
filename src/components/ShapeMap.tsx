import { PointerEvent, memo, useMemo, useRef, useState } from "react";
import { NO_DATA } from "@/lib/economy";
import { Shape } from "@/lib/worldmap";

interface ShapeMapProps {
  shapes: Shape[];
  /** The part to show: left, top, width, height. */
  view: readonly [number, number, number, number];
  label: string;
  /** Null: no number. Keep the same function while the colours are the same. */
  colorOf: (code: string) => string | null;
  /** The number of a place, for the small window next to the mouse. */
  textOf: (code: string) => string;
  selected: string;
  onSelect: (code: string) => void;
  /** Places without a number that are only a dot are left out. */
  hidesEmptyDots?: boolean;
}

/** memo: moving the mouse must not draw 200 countries again. */
const Shapes = memo(({ shapes, colorOf, dotSize, hidesEmptyDots }: Pick<ShapeMapProps, "shapes" | "colorOf" | "hidesEmptyDots"> & { dotSize: number }) => (
  <>
    {shapes.map(({ code, path }) => path && <path key={code} data-code={code} d={path} fill={colorOf(code) ?? NO_DATA} className="cursor-pointer" />)}
    {shapes.map(({ code, path, dot }) => {
      const color = colorOf(code);
      // A dot over a shape is only a bigger place to touch.
      return dot && (path || color || !hidesEmptyDots) ? <circle key={code} data-code={code} cx={dot[0]} cy={dot[1]} r={dotSize} fill={color ?? NO_DATA} className="cursor-pointer" /> : null;
    })}
  </>
));
Shapes.displayName = "Shapes";

const codeAt = (target: EventTarget) => (target as Element).getAttribute?.("data-code") ?? null;

export const ShapeMap = ({ shapes, view, label, colorOf, textOf, selected, onSelect, hidesEmptyDots }: ShapeMapProps) => {
  const box = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ code: string; x: number; y: number } | null>(null);
  const [x, y, width, height] = view;
  const dotSize = width / (hidesEmptyDots ? 260 : 90);

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return; // on touch screens a tap shows the place below the map
    const code = codeAt(e.target);
    const area = box.current?.getBoundingClientRect();
    setHover(code && area ? { code, x: e.clientX - area.left, y: e.clientY - area.top } : null);
  };

  const outline = useMemo(() => shapes.find((s) => s.code === selected), [shapes, selected]);
  const isRight = hover !== null && hover.x > (box.current?.clientWidth ?? 0) / 2;

  return (
    <div ref={box} className="relative">
      <svg
        viewBox={`${x} ${y} ${width} ${height}`}
        role="img"
        aria-label={`${label}. The list below has the same numbers.`}
        className="mx-auto block max-h-[70dvh] w-full select-none"
        style={{ aspectRatio: `${width} / ${height}` }}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => { const code = codeAt(e.target); if (code) onSelect(code); }}
      >
        <g stroke="hsl(var(--card))" strokeWidth={0.7} strokeLinejoin="round" className="[&>*]:[vector-effect:non-scaling-stroke]">
          <Shapes shapes={shapes} colorOf={colorOf} dotSize={dotSize} hidesEmptyDots={hidesEmptyDots} />
        </g>
        {outline && (
          <g fill="none" stroke="hsl(var(--accent))" strokeWidth={2} pointerEvents="none" className="[&>*]:[vector-effect:non-scaling-stroke]">
            {outline.path && <path d={outline.path} />}
            {outline.dot && <circle cx={outline.dot[0]} cy={outline.dot[1]} r={dotSize * 1.6} />}
          </g>
        )}
      </svg>
      {hover && (
        <div
          className="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-border bg-popover px-3 py-2 text-sm shadow-lg"
          style={{ top: Math.max(0, hover.y - 56), ...(isRight ? { right: (box.current?.clientWidth ?? 0) - hover.x + 12 } : { left: hover.x + 12 }) }}
        >
          <p className="font-semibold text-foreground">{shapes.find((s) => s.code === hover.code)?.name}</p>
          <p className="font-mono text-xs text-muted-foreground">{textOf(hover.code)}</p>
        </div>
      )}
    </div>
  );
};
