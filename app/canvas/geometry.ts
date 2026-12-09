// The Canvas's maths. A picture's place and size are in the canvas's own units; the view says where the canvas is
// on the screen: a point (x, y) on the canvas is drawn at (x * scale + view.x, y * scale + view.y) in the stage.

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type Rect = Point & Size;
export type View = Point & { scale: number };

export const MIN_SCALE = 0.05;
export const MAX_SCALE = 8;

export const DEFAULT_VIEW: View = { x: 0, y: 0, scale: 1 };

// The space between pictures added together, on the screen.
const GAP = 24;

export function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

// The point on the canvas under a point in the stage.
export function toCanvas(view: View, point: Point): Point {
  return { x: (point.x - view.x) / view.scale, y: (point.y - view.y) / view.scale };
}

// A rectangle on the canvas, in the stage.
export function toStage(view: View, rect: Rect): Rect {
  return {
    x: rect.x * view.scale + view.x,
    y: rect.y * view.scale + view.y,
    width: rect.width * view.scale,
    height: rect.height * view.scale,
  };
}

// The view at another scale, with the canvas's point under `point` staying where it is.
export function zoomAt(view: View, scale: number, point: Point): View {
  const next = clampScale(scale);
  const anchor = toCanvas(view, point);
  return { x: point.x - anchor.x * next, y: point.y - anchor.y * next, scale: next };
}

// The view that shows all the rectangles in a stage of this size, never larger than their own size.
export function fitView(rects: Rect[], stage: Size, padding = 32): View {
  if (rects.length === 0) {
    return DEFAULT_VIEW;
  }

  const left = Math.min(...rects.map((rect) => rect.x));
  const top = Math.min(...rects.map((rect) => rect.y));
  const right = Math.max(...rects.map((rect) => rect.x + rect.width));
  const bottom = Math.max(...rects.map((rect) => rect.y + rect.height));
  const width = Math.max(right - left, 1);
  const height = Math.max(bottom - top, 1);
  const room = { width: Math.max(stage.width - 2 * padding, 1), height: Math.max(stage.height - 2 * padding, 1) };
  const scale = clampScale(Math.min(room.width / width, room.height / height, 1));

  return {
    x: stage.width / 2 - (left + width / 2) * scale,
    y: stage.height / 2 - (top + height / 2) * scale,
    scale,
  };
}

// A picture's size on the canvas: its own, or smaller, so its longer side is at most `longest`. Never larger.
export function fitSize(size: Size, longest: number): Size {
  const ratio = Math.min(1, longest / Math.max(size.width, size.height, 1));
  return { width: size.width * ratio, height: size.height * ratio };
}

// Where pictures added together go: in rows, about as many as columns, each in a cell as big as the largest, the
// whole block centred on `center`. `gap` is in the canvas's units.
export function arrangeAround(sizes: Size[], center: Point, gap = GAP): Point[] {
  if (sizes.length === 0) {
    return [];
  }

  const columns = Math.ceil(Math.sqrt(sizes.length));
  const rows = Math.ceil(sizes.length / columns);
  const cell = {
    width: Math.max(...sizes.map((size) => size.width)),
    height: Math.max(...sizes.map((size) => size.height)),
  };
  const used = Math.min(columns, sizes.length);
  const left = center.x - (used * cell.width + (used - 1) * gap) / 2;
  const top = center.y - (rows * cell.height + (rows - 1) * gap) / 2;

  return sizes.map((size, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    return {
      x: left + column * (cell.width + gap) + (cell.width - size.width) / 2,
      y: top + row * (cell.height + gap) + (cell.height - size.height) / 2,
    };
  });
}

// A picture's new size as its corner is dragged by (dx, dy) on the screen: the shape stays, the larger of the two
// moves decides, and it never gets smaller than `min` on the screen across its shorter side.
export function resizeBy(size: Size, dx: number, dy: number, scale: number, min = 24): Size {
  const ratio = size.width / size.height;
  const grow = Math.abs(dx) > Math.abs(dy * ratio) ? dx : dy * ratio;
  const smallest = (min / scale) * Math.max(1, ratio);
  const width = Math.max(smallest, size.width + grow / scale);
  return { width, height: width / ratio };
}

// The spacing of the dots behind the canvas, on the screen: 24 canvas units, doubled or halved to stay between 12
// and 48 pixels, so they neither crowd nor vanish as the canvas zooms.
export function gridStep(scale: number): number {
  let step = 24 * scale;
  while (step < 12) step *= 2;
  while (step > 48) step /= 2;
  return step;
}
