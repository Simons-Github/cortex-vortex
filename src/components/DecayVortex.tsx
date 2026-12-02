import { useEffect, useRef } from "react";

type Mote = { hx: number; hy: number; x: number; y: number; seed: number };
type Stroke = { radius: number; angle: number; seed: number };

const HEIGHT = 390;
const VORTEX_Y = 118;
const BASELINE = 350;
const FLATTEN = 0.4;
const STROKES = 1100;
const RESTORE_RADIUS = 64;

/**
 * Dashboard centrepiece: a flat vortex of ink strokes, and below it the decay
 * percentage set as grains that drift up into it. The more decay, the more of
 * the figure is on its way. The real heading stays in the DOM and is only made
 * transparent while the canvas draws it, so without JavaScript it is plain text.
 */
export function DecayVortex({ decay, loading = false }: { decay: number; loading?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const text = loading ? "—" : `${decay}%`;

  useEffect(() => {
    const canvas = canvasRef.current;
    const heading = headingRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !heading || !ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointer = { x: -9999, y: -9999 };
    const strokes: Stroke[] = Array.from({ length: STROKES }, () => ({
      radius: 34 + Math.pow(Math.random(), 1.4) * 190,
      angle: Math.random() * Math.PI * 2,
      seed: Math.random(),
    }));
    // How eagerly grains leave the figure: a little even when little is lost.
    const appetite = loading || decay <= 0 ? 0 : Math.min(0.75, 0.2 + decay / 110);
    let motes: Mote[] = [];
    let width = 0;
    let ink = "#edeae3";
    let spark = "#9db8ff";
    let frame = 0;
    let started = 0;
    let release = 0;
    let disposed = false;

    const build = (scatter: boolean) => {
      width = Math.round(canvas.clientWidth);
      if (width === 0) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * ratio;
      canvas.height = HEIGHT * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const rootStyle = getComputedStyle(document.documentElement);
      ink = rootStyle.getPropertyValue("--foreground").trim() || ink;
      spark = rootStyle.getPropertyValue("--spark").trim() || spark;

      const stencil = document.createElement("canvas");
      stencil.width = width;
      stencil.height = HEIGHT;
      const pen = stencil.getContext("2d", { willReadFrequently: true });
      if (!pen) return;
      const style = getComputedStyle(heading);
      pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      pen.textAlign = "center";
      pen.fillStyle = "#fff";
      pen.fillText(text, width / 2, BASELINE);
      const pixels = pen.getImageData(0, 0, width, HEIGHT).data;
      motes = [];
      for (let y = 0; y < HEIGHT; y += 2) {
        for (let x = 0; x < width; x += 2) {
          if ((pixels[(y * width + x) * 4 + 3] ?? 0) <= 90) continue;
          motes.push({
            hx: x,
            hy: y,
            x: scatter ? Math.random() * width : x,
            y: scatter ? Math.random() * HEIGHT : y,
            seed: Math.random(),
          });
        }
      }
    };

    const drawVortex = (time: number) => {
      const cx = width / 2;
      const scale = Math.min(1.1, width / 470);
      for (const stroke of strokes) {
        const angle = stroke.angle + time * (26 / (stroke.radius + 20)) + stroke.radius * 0.018;
        const radius = stroke.radius * scale;
        ctx.globalAlpha = Math.max(0.08, 1 - stroke.radius / 225);
        ctx.strokeStyle = stroke.seed > 0.8 ? ink : spark;
        ctx.lineWidth = 1 + stroke.seed;
        ctx.beginPath();
        ctx.ellipse(
          cx,
          VORTEX_Y,
          radius,
          radius * FLATTEN,
          0,
          angle - 0.12 - stroke.seed * 0.12,
          angle,
        );
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    const draw = (now: number) => {
      const still = motionQuery.matches;
      const time = still ? 0 : (now - started) / 1000;
      const cx = width / 2;
      const wave = still ? 0 : Math.max(0, Math.min(1, (time - 1.8) / 3));
      ctx.clearRect(0, 0, width, HEIGHT);
      drawVortex(time);
      for (const mote of motes) {
        const right = Math.pow(Math.max(0, (mote.hx - (cx - 120)) / 240), 2);
        let tx = mote.hx;
        let ty = mote.hy;
        let colour = ink;
        if (mote.seed < right * wave * appetite) {
          const phase = (time * (0.08 + mote.seed * 0.12) + mote.seed * 7) % 1;
          const pull = phase * phase;
          tx =
            mote.hx +
            (cx - mote.hx) * pull +
            Math.sin(phase * 8 + mote.seed * 30) * 22 * phase * (1 - pull);
          ty = mote.hy + (VORTEX_Y - mote.hy) * pull;
          colour = spark;
        }
        if (Math.hypot(mote.hx - pointer.x, mote.hy - pointer.y) < RESTORE_RADIUS) {
          tx = mote.hx;
          ty = mote.hy;
          colour = ink;
        }
        mote.x += (tx - mote.x) * (still ? 1 : 0.09);
        mote.y += (ty - mote.y) * (still ? 1 : 0.09);
        ctx.fillStyle = colour;
        ctx.fillRect(mote.x, mote.y, 1.9, 1.9);
      }
      heading.style.color = "transparent";
      frame = still ? 0 : requestAnimationFrame(draw);
    };

    const start = (scatter: boolean) => {
      cancelAnimationFrame(frame);
      if (disposed) return;
      build(scatter && !motionQuery.matches);
      if (width === 0) return;
      if (scatter) started = performance.now();
      frame = requestAnimationFrame(draw);
    };

    const onPointer = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      pointer.x = event.clientX - box.left;
      pointer.y = event.clientY - box.top;
      window.clearTimeout(release);
      // A finger has no hover state: let go again shortly after the tap.
      if (event.pointerType !== "mouse") {
        release = window.setTimeout(() => {
          pointer.x = -9999;
        }, 1800);
      }
    };

    const onMotionChange = () => start(false);
    let seenWidth = 0;
    const observer = new ResizeObserver(() => {
      if (canvas.clientWidth === seenWidth) return;
      const first = seenWidth === 0;
      seenWidth = canvas.clientWidth;
      if (!first) start(false);
    });

    const style = getComputedStyle(heading);
    void document.fonts
      .load(`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`)
      .catch(() => [])
      .then(() => {
        if (disposed) return;
        start(true);
        observer.observe(canvas);
      });
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointer, { passive: true });
    motionQuery.addEventListener("change", onMotionChange);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(release);
      observer.disconnect();
      motionQuery.removeEventListener("change", onMotionChange);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
      heading.style.color = "";
    };
  }, [decay, loading, text]);

  return (
    <div className="relative w-full max-w-3xl" style={{ height: HEIGHT }}>
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      />
      <h1
        ref={headingRef}
        className="absolute inset-x-0 bottom-0 text-center font-serif text-[clamp(6.5rem,28vw,9.5rem)] font-medium leading-none text-foreground"
      >
        {text}
      </h1>
    </div>
  );
}
