import { describe, expect, it } from "vitest";

import { anglesAt, EDGES, project, projectAll, rotate, VERTICES } from "./tesseractGeometry";

describe("tesseract", () => {
  it("has 16 corners and 32 edges, each joining corners that differ in one coordinate", () => {
    expect(new Set(VERTICES.map((vertex) => vertex.join())).size).toBe(16);
    expect(EDGES).toHaveLength(32);
    for (const [from, to] of EDGES) {
      const differences = VERTICES[from].filter((value, axis) => value !== VERTICES[to][axis]);
      expect(differences).toHaveLength(1);
    }
  });

  it("meets four edges at every corner", () => {
    for (let index = 0; index < 16; index++) {
      expect(EDGES.filter((edge) => edge.includes(index))).toHaveLength(4);
    }
  });

  it("turns without changing the cube's size", () => {
    const angles = { xw: 1.2, yw: -0.7, zx: 2.9 };
    for (const vertex of VERTICES) {
      expect(Math.hypot(...rotate(vertex, angles))).toBeCloseTo(2);
    }
  });

  it("keeps every pose within ±1.6 of the centre, and nearness between 0 and 1", () => {
    for (let seconds = 0; seconds < 3600; seconds += 0.5) {
      for (const point of projectAll(anglesAt(seconds))) {
        expect(Math.abs(point.x)).toBeLessThanOrEqual(1.6);
        expect(Math.abs(point.y)).toBeLessThanOrEqual(1.6);
        expect(point.near).toBeGreaterThanOrEqual(0);
        expect(point.near).toBeLessThanOrEqual(1);
      }
    }
  });

  it("draws the nearer corners in w bigger", () => {
    expect(project([1, 1, 0, 1]).x).toBeGreaterThan(project([1, 1, 0, -1]).x);
  });
});
