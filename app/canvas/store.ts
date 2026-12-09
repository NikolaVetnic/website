import { useSyncExternalStore } from "react";

import { DEFAULT_VIEW, type Rect, type View } from "./geometry";

// A picture on the Canvas: a file from the visitor's computer (or downloaded from Google Drive), read by the browser
// into an object URL, or a picture at an address of its own. Nothing is sent anywhere, and nothing is stored: the
// state lives as long as the page, so reloading it clears the canvas.
// `z` stacks them: the highest is drawn over the others. Their order in the list never changes, so a picture that
// comes to the top keeps its place in the page and, with it, the focus.
export type Picture = Rect & { id: number; url: string; name: string; z: number };

// Lets the browser forget a picture read from a file; one shown from its own address has nothing to forget.
function release(picture: Picture) {
  if (picture.url.startsWith("blob:")) URL.revokeObjectURL(picture.url);
}

export type CanvasState = {
  // In the order they were added.
  pictures: Picture[];
  view: View;
  selected: number | null;
};

const EMPTY: CanvasState = { pictures: [], view: DEFAULT_VIEW, selected: null };

// Kept here rather than in the window, so closing the Canvas and opening it again finds it as it was.
let state = EMPTY;
let nextId = 1;
let nextZ = 1;
const listeners = new Set<() => void>();

function setState(next: CanvasState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getCanvasState(): CanvasState {
  return state;
}

// The canvas's state; empty in the pre-rendered page.
export function useCanvas(): CanvasState {
  return useSyncExternalStore(subscribe, getCanvasState, () => EMPTY);
}

// Puts the pictures over the others and selects the last of them.
export function addPictures(pictures: Omit<Picture, "id" | "z">[]) {
  if (pictures.length === 0) return;
  const added = pictures.map((picture) => ({ ...picture, id: nextId++, z: nextZ++ }));
  setState({ ...state, pictures: [...state.pictures, ...added], selected: added[added.length - 1].id });
}

export function updatePicture(id: number, change: Partial<Rect>) {
  setState({
    ...state,
    pictures: state.pictures.map((picture) => (picture.id === id ? { ...picture, ...change } : picture)),
  });
}

// Selects a picture and brings it to the top; null selects none.
export function selectPicture(id: number | null) {
  const picture = state.pictures.find((entry) => entry.id === id);
  if (!picture) {
    if (state.selected !== null) setState({ ...state, selected: null });
    return;
  }
  const top = Math.max(...state.pictures.map((entry) => entry.z));
  if (picture.z === top && state.selected === id) return;
  setState({
    ...state,
    pictures:
      picture.z === top
        ? state.pictures
        : state.pictures.map((entry) => (entry === picture ? { ...entry, z: nextZ++ } : entry)),
    selected: picture.id,
  });
}

export function removePicture(id: number) {
  const picture = state.pictures.find((entry) => entry.id === id);
  if (!picture) return;
  release(picture);
  setState({
    ...state,
    pictures: state.pictures.filter((entry) => entry !== picture),
    selected: state.selected === id ? null : state.selected,
  });
}

export function clearCanvas() {
  state.pictures.forEach(release);
  setState({ ...state, pictures: [], selected: null });
}

export function setView(view: View) {
  setState({ ...state, view });
}
