import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { addPictures, clearCanvas, getCanvasState, removePicture, selectPicture, updatePicture } from "./store";

const picture = (name: string) => ({ url: `blob:${name}`, name, x: 0, y: 0, width: 10, height: 10 });

describe("the canvas's store", () => {
  const revoke = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("URL", { revokeObjectURL: revoke });
  });

  afterEach(() => {
    clearCanvas();
    revoke.mockClear();
    vi.unstubAllGlobals();
  });

  it("adds pictures over the others and selects the last", () => {
    addPictures([picture("a"), picture("b")]);
    const { pictures, selected } = getCanvasState();
    expect(pictures.map((entry) => entry.name)).toEqual(["a", "b"]);
    expect(pictures[1].z).toBeGreaterThan(pictures[0].z);
    expect(selected).toBe(pictures[1].id);
  });

  it("brings a selected picture to the top without moving it in the list", () => {
    addPictures([picture("a"), picture("b")]);
    const [a, b] = getCanvasState().pictures;
    selectPicture(a.id);
    const after = getCanvasState();
    expect(after.pictures.map((entry) => entry.id)).toEqual([a.id, b.id]);
    expect(after.pictures[0].z).toBeGreaterThan(after.pictures[1].z);
    expect(after.selected).toBe(a.id);

    selectPicture(null);
    expect(getCanvasState().selected).toBeNull();
  });

  it("moves a picture", () => {
    addPictures([picture("a")]);
    const [a] = getCanvasState().pictures;
    updatePicture(a.id, { x: 40, y: 50 });
    expect(getCanvasState().pictures[0]).toMatchObject({ x: 40, y: 50, width: 10 });
  });

  it("lets the browser forget a removed picture's file", () => {
    addPictures([picture("a"), picture("b")]);
    const [a] = getCanvasState().pictures;
    removePicture(a.id);
    expect(revoke).toHaveBeenCalledWith("blob:a");
    expect(getCanvasState().pictures.map((entry) => entry.name)).toEqual(["b"]);
  });

  it("has nothing to forget for a picture shown from its own address", () => {
    addPictures([{ ...picture("a"), url: "https://example.com/a.png" }]);
    clearCanvas();
    expect(revoke).not.toHaveBeenCalled();
  });

  it("forgets them all when cleared", () => {
    addPictures([picture("a"), picture("b")]);
    clearCanvas();
    expect(revoke).toHaveBeenCalledTimes(2);
    expect(getCanvasState()).toMatchObject({ pictures: [], selected: null });
  });
});
