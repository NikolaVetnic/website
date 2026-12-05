import { useEffect, useRef } from "react";

import { anglesAt, EDGES, projectAll } from "./tesseractGeometry";

// The cube's half side as a share of the screen's shorter side: its widest pose is 1.6 times that.
const SIZE = 0.16;

// How far its centre drifts from the screen's, as a share of the width and the height, and how fast (radians a
// second): one sway takes a few minutes, so nothing stays lit in one place.
const DRIFT_X = 0.18;
const DRIFT_Y = 0.14;
const DRIFT_SPEED_X = 0.031;
const DRIFT_SPEED_Y = 0.023;

// The screensaver's second look: a tesseract turning slowly in two planes at once, as thin lines in the accent
// colour, brighter and thicker where it's nearer in the fourth dimension. Drawn on a canvas, a frame at a time, from
// when it's shown until it's gone; the browser pauses the frames in a hidden tab.
function Tesseract() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) {
      return;
    }

    // The colour's channels, as the stylesheets write it ("118 213 255"), from the accent the visitor chose.
    const accent = getComputedStyle(canvas).getPropertyValue("--chrome-accent").trim();
    // A random point in the cube's turning, so it doesn't always start in the same pose.
    const offset = Math.random() * 600;
    const startedAt = performance.now();
    let width = 0;
    let height = 0;
    let ratio = 1;
    let frame = 0;

    // The canvas at the screen's own pixels, so the lines stay sharp on high-density screens.
    const resize = () => {
      ratio = window.devicePixelRatio || 1;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    };

    const draw = (now: number) => {
      const seconds = offset + (now - startedAt) / 1000;
      const unit = Math.min(width, height) * SIZE;
      const centreX = width / 2 + Math.sin(seconds * DRIFT_SPEED_X) * width * DRIFT_X;
      const centreY = height / 2 + Math.sin(seconds * DRIFT_SPEED_Y) * height * DRIFT_Y;
      const points = projectAll(anglesAt(seconds));

      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      context.lineCap = "round";
      for (const [from, to] of EDGES) {
        const a = points[from];
        const b = points[to];
        const near = (a.near + b.near) / 2;
        context.strokeStyle = `rgb(${accent} / ${0.25 + near * 0.6})`;
        context.lineWidth = 1 + near * 1.25;
        context.beginPath();
        context.moveTo(centreX + a.x * unit, centreY + a.y * unit);
        context.lineTo(centreX + b.x * unit, centreY + b.y * unit);
        context.stroke();
      }

      frame = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize);
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="screensaver__tesseract" />;
}

export default Tesseract;
