import { describe, expect, it } from "vitest";

import {
  MAX_SCALE,
  MIN_SCALE,
  arrangeAround,
  fitSize,
  fitView,
  gridStep,
  resizeBy,
  toCanvas,
  toStage,
  zoomAt,
} from "./geometry";

describe("toCanvas and toStage", () => {
  it("turn a point in the stage into one on the canvas and back", () => {
    const view = { x: 100, y: -40, scale: 2 };
    const point = toCanvas(view, { x: 300, y: 60 });
    expect(point).toEqual({ x: 100, y: 50 });
    expect(toStage(view, { ...point, width: 10, height: 5 })).toEqual({ x: 300, y: 60, width: 20, height: 10 });
  });
});

describe("zoomAt", () => {
  it("keeps the canvas's point under the pointer where it is", () => {
    const view = { x: 30, y: 20, scale: 1 };
    const pointer = { x: 200, y: 150 };
    const zoomed = zoomAt(view, 3, pointer);
    expect(zoomed.scale).toBe(3);
    expect(toCanvas(zoomed, pointer).x).toBeCloseTo(toCanvas(view, pointer).x);
    expect(toCanvas(zoomed, pointer).y).toBeCloseTo(toCanvas(view, pointer).y);
  });

  it("stays between the smallest and the largest scale", () => {
    expect(zoomAt({ x: 0, y: 0, scale: 1 }, 1000, { x: 0, y: 0 }).scale).toBe(MAX_SCALE);
    expect(zoomAt({ x: 0, y: 0, scale: 1 }, 0, { x: 0, y: 0 }).scale).toBe(MIN_SCALE);
  });
});

describe("fitView", () => {
  it("centres the pictures in the stage, shrunk to fit", () => {
    const view = fitView(
      [
        { x: 0, y: 0, width: 1000, height: 500 },
        { x: 1000, y: 500, width: 1000, height: 500 },
      ],
      { width: 1064, height: 800 },
    );
    expect(view.scale).toBeCloseTo(0.5);
    expect(toStage(view, { x: 1000, y: 500, width: 0, height: 0 })).toMatchObject({ x: 532, y: 400 });
  });

  it("never makes them larger than they are", () => {
    expect(fitView([{ x: 0, y: 0, width: 10, height: 10 }], { width: 800, height: 600 }).scale).toBe(1);
  });

  it("goes back to the start with nothing to show", () => {
    expect(fitView([], { width: 800, height: 600 })).toEqual({ x: 0, y: 0, scale: 1 });
  });
});

describe("fitSize", () => {
  it("shrinks a picture to its longest side and keeps its shape", () => {
    expect(fitSize({ width: 4000, height: 3000 }, 400)).toEqual({ width: 400, height: 300 });
    expect(fitSize({ width: 1000, height: 2000 }, 400)).toEqual({ width: 200, height: 400 });
  });

  it("never enlarges one", () => {
    expect(fitSize({ width: 100, height: 50 }, 400)).toEqual({ width: 100, height: 50 });
  });
});

describe("arrangeAround", () => {
  it("puts a single picture in the middle", () => {
    expect(arrangeAround([{ width: 100, height: 50 }], { x: 0, y: 0 })).toEqual([{ x: -50, y: -25 }]);
  });

  it("lays several out in rows, centred, apart from each other", () => {
    const sizes = Array.from({ length: 4 }, () => ({ width: 100, height: 100 }));
    expect(arrangeAround(sizes, { x: 0, y: 0 }, 20)).toEqual([
      { x: -110, y: -110 },
      { x: 10, y: -110 },
      { x: -110, y: 10 },
      { x: 10, y: 10 },
    ]);
  });

  it("gives nothing for nothing", () => {
    expect(arrangeAround([], { x: 0, y: 0 })).toEqual([]);
  });
});

describe("resizeBy", () => {
  it("keeps the picture's shape whichever way the corner moves", () => {
    expect(resizeBy({ width: 200, height: 100 }, 100, 0, 1)).toEqual({ width: 300, height: 150 });
    expect(resizeBy({ width: 200, height: 100 }, 0, 100, 1)).toEqual({ width: 400, height: 200 });
  });

  it("follows the pointer on the screen at any zoom", () => {
    expect(resizeBy({ width: 200, height: 100 }, 100, 0, 2)).toEqual({ width: 250, height: 125 });
  });

  it("never shrinks it below the smallest size on the screen", () => {
    expect(resizeBy({ width: 200, height: 100 }, -1000, 0, 1)).toEqual({ width: 48, height: 24 });
  });
});

describe("gridStep", () => {
  it("stays between 12 and 48 pixels at any zoom", () => {
    for (const scale of [MIN_SCALE, 0.1, 0.33, 1, 2.5, MAX_SCALE]) {
      expect(gridStep(scale)).toBeGreaterThanOrEqual(12);
      expect(gridStep(scale)).toBeLessThanOrEqual(48);
    }
    expect(gridStep(1)).toBe(24);
  });
});
