// A tesseract (a 4D cube): its corners, its edges, how it turns and how it's flattened onto the screen. Pure maths,
// shared by the screensaver (Tesseract.tsx) and its picture in Settings.

export type Point4 = [x: number, y: number, z: number, w: number];

// A corner flattened onto the screen: x and y around the centre, in units of the cube's half side, and how near it
// is in the fourth dimension, from 0 (far, the inner cube) to 1 (near, the outer one).
export type ScreenPoint = { x: number; y: number; near: number };

// The 16 corners: every combination of ±1 in x, y, z and w, the bits of each index choosing the signs.
export const VERTICES: Point4[] = Array.from(
  { length: 16 },
  (_, index) => [0, 1, 2, 3].map((axis) => ((index >> axis) & 1 ? 1 : -1)) as Point4,
);

// The 32 edges: the pairs of corners that differ in one coordinate, so in one bit of their indices.
export const EDGES: [number, number][] = VERTICES.flatMap((_, from) =>
  [1, 2, 4, 8].filter((bit) => !(from & bit)).map((bit): [number, number] => [from, from | bit]),
);

// The angles the cube has turned through, in radians, in three of its six planes: XW and YW turn it inside out
// (the inner cube grows into the outer one), ZX turns it as an ordinary cube turns.
export type Angles = { xw: number; yw: number; zx: number };

// The angles after the given seconds: slow, and at speeds that don't divide into each other, so the cube passes
// through the same pose rarely. The fastest takes about a minute for a full turn.
export function anglesAt(seconds: number): Angles {
  return { xw: seconds * 0.11, yw: seconds * 0.07, zx: seconds * 0.045 };
}

// Turns a point in the plane of axes a and b.
function turn(point: Point4, a: number, b: number, angle: number): Point4 {
  const turned: Point4 = [...point];
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  turned[a] = point[a] * cos - point[b] * sin;
  turned[b] = point[a] * sin + point[b] * cos;
  return turned;
}

export function rotate(point: Point4, angles: Angles): Point4 {
  return turn(turn(turn(point, 0, 3, angles.xw), 1, 3, angles.yw), 2, 0, angles.zx);
}

// How far the eye is from the centre, in 4D and then in 3D. A turned corner is at most 2 from the centre, so in 4D
// the eye is always beyond it; flattened to 3D, a corner is less than 2.7 away, so the 3D eye is too.
const EYE_4D = 3;
const EYE_3D = 5;

// Flattens a point with perspective, from 4D to 3D (the nearer in w, the bigger) and from 3D onto the screen. The
// scale keeps the cube's widest pose within ±1.6 (about 1.59, found by trying every pose).
export function project(point: Point4): ScreenPoint {
  const [x, y, z, w] = point;
  const in3d = EYE_4D / (EYE_4D - w);
  const onScreen = EYE_3D / (EYE_3D - z * in3d);
  const scale = in3d * onScreen * 0.5;
  return { x: x * scale, y: y * scale, near: (w + 2) / 4 };
}

// The whole cube at the given angles, its corners on the screen.
export function projectAll(angles: Angles): ScreenPoint[] {
  return VERTICES.map((vertex) => project(rotate(vertex, angles)));
}
