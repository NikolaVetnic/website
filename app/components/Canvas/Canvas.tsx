import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

import { FOLDER_LIMIT } from "~/canvas/drive";
import { canTake, getFiles, readLinks, readPictures, type LoadedPicture, type ReadResult } from "~/canvas/files";
import {
  arrangeAround,
  clampScale,
  fitSize,
  fitView,
  gridStep,
  resizeBy,
  toCanvas,
  toStage,
  zoomAt,
  type Point,
  type Size,
  type View,
} from "~/canvas/geometry";
import { getDroppedLinks, parseLinks, type CanvasLink } from "~/canvas/links";
import {
  addPictures,
  clearCanvas,
  getCanvasState,
  removePicture,
  selectPicture,
  setView,
  updatePicture,
  useCanvas,
} from "~/canvas/store";
import "./Canvas.css";

// What a press on the stage is doing until it's let go.
type Gesture =
  | { kind: "pan"; start: Point; view: View }
  | { kind: "move"; id: number; start: Point; origin: Point }
  | { kind: "resize"; id: number; start: Point; size: Size }
  | { kind: "pinch"; distance: number; middle: Point; view: View };

const ZOOM_STEP = 1.25;

// The longest side of a newly added picture on the screen, at most.
const NEW_PICTURE_SIDE = 360;

function getStageSize(stage: HTMLElement | null): Size {
  return stage ? { width: stage.clientWidth, height: stage.clientHeight } : { width: 800, height: 600 };
}

function getStagePoint(stage: HTMLElement, event: { clientX: number; clientY: number }): Point {
  const box = stage.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

// Puts pictures on the canvas, centred on `at` in the stage (its middle if not given), each at most
// NEW_PICTURE_SIDE on the screen.
function placePictures(pictures: LoadedPicture[], stage: HTMLElement | null, at?: Point) {
  const { view } = getCanvasState();
  const size = getStageSize(stage);
  const longest = Math.min(NEW_PICTURE_SIDE, Math.min(size.width, size.height) * 0.6) / view.scale;
  const sizes = pictures.map((picture) => fitSize(picture.size, longest));
  const center = toCanvas(view, at ?? { x: size.width / 2, y: size.height / 2 });
  const places = arrangeAround(sizes, center, 24 / view.scale);
  addPictures(
    pictures.map((picture, index) => ({ url: picture.url, name: picture.name, ...places[index], ...sizes[index] })),
  );
}

// What reading gave, in a sentence or a few, for files from the computer or for links.
function describe({ pictures, failed, notes }: ReadResult, from: "files" | "links"): string {
  const added = pictures.length > 0 ? `Added ${plural(pictures.length, "picture")}.` : "";
  const skipped =
    failed === 0
      ? ""
      : from === "files"
        ? `${plural(failed, "file")} couldn't be shown as a picture.`
        : `${plural(failed, "picture")} couldn't be loaded.`;
  return [added, skipped, ...notes].filter(Boolean).join(" ");
}

// The Canvas: pictures from the visitor's own computer, or behind links (Google Drive files and folders too), laid
// out on a large canvas that pans and zooms. Files are read in the browser and never leave it, links are fetched
// from where they point, and nothing is kept: reloading the page clears the canvas.
function Canvas() {
  const { pictures, view, selected } = useCanvas();
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const linkInputRef = useRef<HTMLInputElement>(null);
  const [dropping, setDropping] = useState(false);
  const [message, setMessage] = useState("");
  // What's being fetched, while links load.
  const [loading, setLoading] = useState("");
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkText, setLinkText] = useState("");
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);

  const add = (files: File[], at?: Point) => {
    if (files.length === 0) return;
    void readPictures(files).then((result) => {
      placePictures(result.pictures, stageRef.current, at);
      setMessage(describe(result, "files"));
    });
  };

  const addLinks = (links: CanvasLink[], at?: Point) => {
    if (links.length === 0) return;
    setLoading(links.length === 1 ? "Looking up the link…" : "Looking up the links…");
    const onProgress = (done: number, total: number) => setLoading(total > 0 ? `Loading ${done} of ${total}…` : "");
    void readLinks(links, onProgress).then((result) => {
      placePictures(result.pictures, stageRef.current, at);
      setLoading("");
      setMessage(describe(result, "links"));
    });
  };

  // For the listeners on the page, which outlive a render.
  const addRef = useRef({ add, addLinks });
  useEffect(() => {
    addRef.current = { add, addLinks };
  });

  // What happened stays for a few seconds, a longer message longer, then the count again.
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), message.length > 60 ? 10000 : 4000);
    return () => window.clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    if (linkOpen) linkInputRef.current?.focus();
  }, [linkOpen]);

  // The wheel pans the canvas, and with Ctrl or Cmd (which a trackpad's pinch also sends) zooms it. Listened to
  // here, not in React, which can't stop the page from scrolling. Safari pinches with gesture events instead.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let pinchStart: View | null = null;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const { view } = getCanvasState();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1;
      if (event.ctrlKey || event.metaKey) {
        if (pinchStart) return;
        // A trackpad's pinch sends small steps; a mouse's wheel large ones, each capped to about a zoom step.
        const delta = Math.max(-20, Math.min(20, event.deltaY * unit));
        const scale = view.scale * Math.exp(-delta * 0.01);
        setView(zoomAt(view, scale, getStagePoint(stage, event)));
      } else {
        setView({ ...view, x: view.x - event.deltaX * unit, y: view.y - event.deltaY * unit });
      }
    };

    type GestureEvent = UIEvent & { scale: number; clientX: number; clientY: number };
    const onGestureStart = (event: Event) => {
      event.preventDefault();
      pinchStart = getCanvasState().view;
    };
    const onGestureChange = (event: Event) => {
      event.preventDefault();
      const gesture = event as GestureEvent;
      if (pinchStart) {
        setView(zoomAt(pinchStart, pinchStart.scale * gesture.scale, getStagePoint(stage, gesture)));
      }
    };
    const onGestureEnd = () => {
      pinchStart = null;
    };

    stage.addEventListener("wheel", onWheel, { passive: false });
    stage.addEventListener("gesturestart", onGestureStart);
    stage.addEventListener("gesturechange", onGestureChange);
    stage.addEventListener("gestureend", onGestureEnd);
    return () => {
      stage.removeEventListener("wheel", onWheel);
      stage.removeEventListener("gesturestart", onGestureStart);
      stage.removeEventListener("gesturechange", onGestureChange);
      stage.removeEventListener("gestureend", onGestureEnd);
    };
  }, []);

  // Pictures and links pasted while the Canvas's window has the focus land on the canvas (not those pasted into a
  // field, such as the link's). And while it's open, files and links dropped anywhere on the page are kept from the
  // browser, which would open them in place of the site and lose the canvas.
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const root = rootRef.current;
      const windowElement = root?.closest(".app-window") ?? root;
      if (!windowElement?.contains(document.activeElement)) return;
      if ((event.target as Element | null)?.closest?.("input, textarea, [contenteditable]")) return;
      const files = getFiles(event.clipboardData);
      const links = files.length > 0 ? [] : parseLinks(event.clipboardData?.getData("text") ?? "");
      if (files.length === 0 && links.length === 0) return;
      event.preventDefault();
      addRef.current.add(files);
      addRef.current.addLinks(links);
    };
    const keepFiles = (event: globalThis.DragEvent) => {
      if (canTake(event.dataTransfer)) event.preventDefault();
    };

    document.addEventListener("paste", onPaste);
    window.addEventListener("dragover", keepFiles);
    window.addEventListener("drop", keepFiles);
    return () => {
      document.removeEventListener("paste", onPaste);
      window.removeEventListener("dragover", keepFiles);
      window.removeEventListener("drop", keepFiles);
    };
  }, []);

  const stageCenter = (): Point => {
    const size = getStageSize(stageRef.current);
    return { x: size.width / 2, y: size.height / 2 };
  };

  const zoomTo = (scale: number) => setView(zoomAt(view, scale, stageCenter()));

  const fit = () => setView(fitView(pictures, getStageSize(stageRef.current)));

  const remove = (id: number) => {
    removePicture(id);
    // The removed picture may have had the focus; the stage takes it, so the keys still work.
    stageRef.current?.focus();
  };

  const closeLinkForm = () => {
    setLinkOpen(false);
    setLinkText("");
    stageRef.current?.focus();
  };

  const handleLinkSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const links = parseLinks(linkText);
    if (links.length === 0) {
      setMessage("That isn't a link to a picture or to a Google Drive file or folder.");
      return;
    }
    closeLinkForm();
    addLinks(links);
  };

  const handleChoose = (event: ChangeEvent<HTMLInputElement>) => {
    add(Array.from(event.target.files ?? []));
    // So the same file can be chosen again.
    event.target.value = "";
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!canTake(event.dataTransfer)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setDropping(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false);
  };

  // A picture dragged from another page may bring its file and its address: the file wins.
  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!canTake(event.dataTransfer)) return;
    event.preventDefault();
    setDropping(false);
    const stage = stageRef.current;
    const at = stage && stage.contains(event.target as Node) ? getStagePoint(stage, event) : undefined;
    const files = getFiles(event.dataTransfer);
    if (files.length > 0) {
      add(files, at);
    } else {
      addLinks(getDroppedLinks(event.dataTransfer), at);
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const stage = event.currentTarget;
    const target = event.target as Element;
    if (target.closest("button") || event.button > 1) return;

    const point = getStagePoint(stage, event);
    stage.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, point);

    // A second finger turns whatever the first was doing into pinching the canvas.
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = {
        kind: "pinch",
        distance: Math.max(Math.hypot(a.x - b.x, a.y - b.y), 1),
        middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        view,
      };
      return;
    }
    if (pointers.current.size > 2) return;

    const pictureElement = target.closest<HTMLElement>("[data-picture]");
    const picture = selected !== null ? pictures.find((entry) => entry.id === selected) : undefined;
    if (target.closest("[data-resize]") && picture) {
      gesture.current = { kind: "resize", id: picture.id, start: point, size: picture };
    } else if (pictureElement && event.button === 0) {
      const id = Number(pictureElement.dataset.picture);
      const pressed = pictures.find((entry) => entry.id === id);
      selectPicture(id);
      gesture.current = pressed ? { kind: "move", id, start: point, origin: pressed } : null;
    } else {
      if (event.button === 0) selectPicture(null);
      gesture.current = { kind: "pan", start: point, view };
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    const point = getStagePoint(event.currentTarget, event);
    pointers.current.set(event.pointerId, point);

    const current = gesture.current;
    if (!current) return;
    const scale = getCanvasState().view.scale;
    switch (current.kind) {
      case "pan":
        setView({
          ...current.view,
          x: current.view.x + point.x - current.start.x,
          y: current.view.y + point.y - current.start.y,
        });
        break;
      case "move":
        updatePicture(current.id, {
          x: current.origin.x + (point.x - current.start.x) / scale,
          y: current.origin.y + (point.y - current.start.y) / scale,
        });
        break;
      case "resize":
        updatePicture(current.id, resizeBy(current.size, point.x - current.start.x, point.y - current.start.y, scale));
        break;
      case "pinch": {
        const [a, b] = [...pointers.current.values()];
        const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const next = clampScale((current.view.scale * Math.hypot(a.x - b.x, a.y - b.y)) / current.distance);
        const anchor = toCanvas(current.view, current.middle);
        setView({ x: middle.x - anchor.x * next, y: middle.y - anchor.y * next, scale: next });
        break;
      }
    }
  };

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    // Lifting one finger of two ends the pinch; the other does nothing until it's lifted too.
    if (pointers.current.size === 0 || gesture.current?.kind === "pinch") gesture.current = null;
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Ctrl or Cmd with a key is the browser's (zooming the page, copying).
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const picture = pictures.find((entry) => entry.id === selected);
    const step = event.shiftKey ? 50 : 10;
    const arrows: Record<string, Point> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    };

    if (event.key in arrows) {
      const by = arrows[event.key];
      // The selected picture moves; with none, the canvas does, the other way, as if looking around it.
      if (picture) {
        updatePicture(picture.id, { x: picture.x + by.x / view.scale, y: picture.y + by.y / view.scale });
      } else {
        setView({ ...view, x: view.x - by.x, y: view.y - by.y });
      }
    } else if ((event.key === "Delete" || event.key === "Backspace") && picture) {
      remove(picture.id);
    } else if (event.key === "Escape" && picture) {
      // Only lets go of the picture: the window closes on the next Escape.
      selectPicture(null);
      stageRef.current?.focus();
    } else if (event.key === "+" || event.key === "=") {
      zoomTo(view.scale * ZOOM_STEP);
    } else if (event.key === "-") {
      zoomTo(view.scale / ZOOM_STEP);
    } else if (event.key === "0") {
      zoomTo(1);
    } else {
      return;
    }
    event.preventDefault();
  };

  const picture = pictures.find((entry) => entry.id === selected);
  const box = picture ? toStage(view, picture) : null;
  const step = gridStep(view.scale);
  const stageStyle = {
    "--grid-step": `${step}px`,
    "--grid-x": `${view.x % step}px`,
    "--grid-y": `${view.y % step}px`,
  } as CSSProperties;

  return (
    <div
      ref={rootRef}
      className={`canvas${dropping ? " canvas--dropping" : ""}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="canvas__toolbar">
        <button
          type="button"
          className="canvas__button canvas__button--primary"
          onClick={() => inputRef.current?.click()}
        >
          Add pictures
        </button>
        <button
          type="button"
          className="canvas__button"
          aria-expanded={linkOpen}
          onClick={() => (linkOpen ? closeLinkForm() : setLinkOpen(true))}
        >
          Add from link
        </button>
        <input
          ref={inputRef}
          className="canvas__input"
          type="file"
          accept="image/*"
          multiple
          tabIndex={-1}
          onChange={handleChoose}
        />
        <div className="canvas__group">
          <button
            type="button"
            className="canvas__button"
            aria-label="Zoom out"
            title="Zoom out (−)"
            onClick={() => zoomTo(view.scale / ZOOM_STEP)}
          >
            −
          </button>
          <button
            type="button"
            className="canvas__button canvas__zoom"
            aria-label={`Zoom ${Math.round(view.scale * 100)}%, back to 100%`}
            title="Back to 100% (0)"
            onClick={() => zoomTo(1)}
          >
            {Math.round(view.scale * 100)}%
          </button>
          <button
            type="button"
            className="canvas__button"
            aria-label="Zoom in"
            title="Zoom in (+)"
            onClick={() => zoomTo(view.scale * ZOOM_STEP)}
          >
            +
          </button>
        </div>
        <button type="button" className="canvas__button" onClick={fit} disabled={pictures.length === 0}>
          Fit
        </button>
        <button type="button" className="canvas__button" onClick={clearCanvas} disabled={pictures.length === 0}>
          Clear
        </button>
        <p className="canvas__status" role="status">
          {loading || message || (pictures.length > 0 ? plural(pictures.length, "picture") : "")}
        </p>
      </div>
      {linkOpen ? (
        <form className="canvas__link-form" onSubmit={handleLinkSubmit}>
          <input
            ref={linkInputRef}
            className="canvas__link-input"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            aria-label="Link"
            aria-describedby="canvas-link-hint"
            placeholder="A Google Drive file or folder, or a picture's address"
            value={linkText}
            onChange={(event) => setLinkText(event.target.value)}
            onKeyDown={(event) => {
              // Closes the field, not the window.
              if (event.key === "Escape") {
                event.preventDefault();
                closeLinkForm();
              }
            }}
          />
          <button type="submit" className="canvas__button canvas__button--primary">
            Add
          </button>
          <button type="button" className="canvas__button" onClick={closeLinkForm}>
            Cancel
          </button>
          <p id="canvas-link-hint" className="canvas__link-hint">
            Google Drive files and folders must be shared with “Anyone with the link”. A folder adds the pictures in it,
            up to {FOLDER_LIMIT}.
          </p>
        </form>
      ) : null}
      <div
        ref={stageRef}
        className="canvas__stage"
        style={stageStyle}
        tabIndex={0}
        role="group"
        aria-label="Canvas: drag to pan, Ctrl or Cmd and the wheel to zoom; arrows move the selected picture, Delete removes it"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
      >
        <div
          className="canvas__world"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
        >
          {pictures.map((entry) => (
            <img
              key={entry.id}
              className="canvas__picture"
              src={entry.url}
              alt={entry.name}
              draggable={false}
              tabIndex={0}
              data-picture={entry.id}
              style={{ left: entry.x, top: entry.y, width: entry.width, height: entry.height, zIndex: entry.z }}
              onFocus={() => selectPicture(entry.id)}
            />
          ))}
        </div>
        {picture && box ? (
          <div className="canvas__selection" style={{ left: box.x, top: box.y, width: box.width, height: box.height }}>
            <button
              type="button"
              className="canvas__remove"
              aria-label={`Remove ${picture.name}`}
              title="Remove (Delete)"
              onClick={() => remove(picture.id)}
            >
              <svg viewBox="0 0 10 10" aria-hidden="true">
                <path d="M2 2l6 6M8 2l-6 6" />
              </svg>
            </button>
            <div className="canvas__resize" data-resize aria-hidden="true" title="Drag to resize" />
          </div>
        ) : null}
        {pictures.length === 0 ? (
          <div className="canvas__empty">
            <p className="canvas__empty-title">Drop pictures here</p>
            <p className="canvas__empty-text">
              Or paste them or a link to them, or{" "}
              <button type="button" className="canvas__link" onClick={() => inputRef.current?.click()}>
                choose them from your computer
              </button>
              .
            </p>
            <p className="canvas__empty-note">
              Pictures from your computer stay in your browser: nothing is uploaded. Links, Google Drive’s too, are
              fetched from where they point. Reloading the page clears the canvas.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default Canvas;
