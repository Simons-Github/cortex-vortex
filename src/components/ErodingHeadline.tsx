import { Fragment, useEffect, useRef } from "react";

export type HeadlineLine = {
  text: string;
  className?: string;
};

type Mote = { hx: number; hy: number; x: number; y: number; seed: number };

const MAX_MOTES = 22000;
/** Seconds until the gathered dust has turned into solid type. */
const GATHER_SECONDS = 2.4;
const RESTORE_RADIUS = 90;

/**
 * Headline whose letters crumble into dust that drifts into a small ink vortex.
 * The pointer (or a tap) pulls the letters back. The real <h1> stays in the DOM
 * and is only made transparent while the canvas draws the same text over it, so
 * without JavaScript or with reduced motion the plain headline is shown.
 *
 * The canvas fills the closest positioned ancestor.
 */
export function ErodingHeadline({ lines }: { lines: HeadlineLine[] }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const heading = headingRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!heading || !canvas || !ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const spans = Array.from(heading.querySelectorAll<HTMLElement>("[data-ink-line]"));
    const pointer = { x: -9999, y: -9999 };
    let motes: Mote[] = [];
    const stencil = document.createElement("canvas");
    let width = 0;
    let height = 0;
    let step = 2;
    let ink = "#fff";
    let spark = "#9db8ff";
    let frame = 0;
    let started = 0;
    let visible = true;
    let disposed = false;
    let release = 0;

    const fontOf = (style: CSSStyleDeclaration) =>
      `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

    const build = (scatter: boolean) => {
      const box = canvas.getBoundingClientRect();
      width = Math.round(box.width);
      height = Math.round(box.height);
      if (width === 0 || height === 0) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const rootStyle = getComputedStyle(document.documentElement);
      ink = rootStyle.getPropertyValue("--foreground").trim() || ink;
      spark = rootStyle.getPropertyValue("--spark").trim() || spark;

      // Same pixel density as the visible canvas, so the solid type stays sharp.
      stencil.width = width * ratio;
      stencil.height = height * ratio;
      const pen = stencil.getContext("2d", { willReadFrequently: true });
      if (!pen) return;
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      pen.clearRect(0, 0, width, height);
      pen.fillStyle = ink;
      for (const span of spans) {
        const rect = span.getBoundingClientRect();
        pen.font = fontOf(getComputedStyle(span));
        const text = span.textContent ?? "";
        const metrics = pen.measureText(text);
        const ascent = metrics.fontBoundingBoxAscent;
        const descent = metrics.fontBoundingBoxDescent;
        const baseline = rect.top - box.top + (rect.height - ascent - descent) / 2 + ascent;
        pen.fillText(text, rect.left - box.left, baseline);
      }

      const pixels = pen.getImageData(0, 0, stencil.width, stencil.height).data;
      const sample = (gap: number) => {
        const found: Mote[] = [];
        for (let y = 0; y < height; y += gap) {
          for (let x = 0; x < width; x += gap) {
            const index = (Math.floor(y * ratio) * stencil.width + Math.floor(x * ratio)) * 4 + 3;
            if ((pixels[index] ?? 0) <= 60) continue;
            found.push({
              hx: x,
              hy: y,
              x: scatter ? Math.random() * width : x,
              y: scatter ? Math.random() * height : y,
              seed: Math.random(),
            });
          }
        }
        return found;
      };
      step = 2;
      motes = sample(step);
      if (motes.length > MAX_MOTES) {
        step = 3;
        motes = sample(step);
      }
    };

    const sink = () =>
      width < 768 ? { x: width * 0.78, y: height * 0.12 } : { x: width * 0.8, y: height * 0.52 };

    const drawVortex = (time: number) => {
      const { x, y } = sink();
      const scale = Math.min(1.5, Math.max(0.7, width / 900));
      ctx.strokeStyle = spark;
      for (let i = 0; i < 16; i++) {
        const radius = (14 + i * 12) * scale;
        const start = time * (0.45 - i * 0.018) + i * 0.9;
        ctx.globalAlpha = Math.max(0.05, 0.5 - i * 0.03);
        ctx.lineWidth = Math.max(0.6, 2 - i * 0.1);
        ctx.beginPath();
        ctx.ellipse(x, y, radius, radius * 0.42, -0.25, start, start + 4.2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    const draw = (now: number) => {
      const time = (now - started) / 1000;
      const target = sink();
      const textRight = heading.getBoundingClientRect().width || width;
      // Erosion sets in after the letters have gathered, then breathes.
      const wave =
        Math.max(0, Math.min(1, (time - GATHER_SECONDS) / 4)) *
        (0.74 + 0.26 * Math.sin(time * 0.6));
      const gathered = time >= GATHER_SECONDS;
      ctx.clearRect(0, 0, width, height);
      // Once gathered, draw real type and cut out only the grains that left it.
      if (gathered) ctx.drawImage(stencil, 0, 0, width, height);
      const holes: Mote[] = [];
      const dust: number[] = [];
      ctx.fillStyle = ink;
      for (const mote of motes) {
        const reach = Math.pow(Math.min(1, mote.hx / textRight), 2.6) * wave;
        let tx = mote.hx;
        let ty = mote.hy;
        let loose = false;
        if (mote.seed < reach * 0.42) {
          const phase = (time * (0.06 + mote.seed * 0.12) + mote.seed * 9) % 1;
          const pull = phase * phase;
          const swirl = Math.sin(phase * 9 + mote.seed * 40) * 30 * phase * (1 - pull);
          tx = mote.hx + (target.x - mote.hx) * pull + swirl;
          ty = mote.hy + (target.y - mote.hy) * pull + swirl * 0.5;
          loose = true;
        }
        const dx = mote.hx - pointer.x;
        const dy = mote.hy - pointer.y;
        if (dx * dx + dy * dy < RESTORE_RADIUS * RESTORE_RADIUS) {
          tx = mote.hx;
          ty = mote.hy;
          loose = false;
        }
        mote.x += (tx - mote.x) * 0.09;
        mote.y += (ty - mote.y) * 0.09;
        const away = Math.abs(mote.x - mote.hx) + Math.abs(mote.y - mote.hy) > 0.8;
        if (!gathered) ctx.fillRect(mote.x, mote.y, step, step);
        else if (loose || away) {
          holes.push(mote);
          dust.push(mote.x, mote.y);
        }
      }
      for (const hole of holes) ctx.clearRect(hole.hx, hole.hy, step, step);
      drawVortex(time);
      ctx.fillStyle = spark;
      for (let i = 0; i < dust.length; i += 2) ctx.fillRect(dust[i]!, dust[i + 1]!, 1.8, 1.8);
      heading.style.color = "transparent";
      frame = visible ? requestAnimationFrame(draw) : 0;
    };

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      heading.style.color = "";
    };

    const start = (scatter: boolean) => {
      stop();
      if (disposed) return;
      build(scatter);
      if (width === 0) return;
      if (motionQuery.matches) {
        ctx.clearRect(0, 0, width, height);
        drawVortex(0);
        return;
      }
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

    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      if (visible && frame === 0 && heading.style.color) frame = requestAnimationFrame(draw);
    });

    let resizeTimer = 0;
    let observer: ResizeObserver | undefined;
    const onMotionChange = () => start(false);

    const fonts = spans.map((span) => document.fonts.load(fontOf(getComputedStyle(span))));
    void Promise.allSettled(fonts).then(() => {
      if (disposed) return;
      start(true);
      visibility.observe(canvas);
      let seen = `${canvas.clientWidth}x${canvas.clientHeight}`;
      observer = new ResizeObserver(() => {
        const size = `${canvas.clientWidth}x${canvas.clientHeight}`;
        if (size === seen) return;
        seen = size;
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => start(false), 150);
      });
      observer.observe(canvas);
      motionQuery.addEventListener("change", onMotionChange);
    });

    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointer, { passive: true });

    return () => {
      disposed = true;
      stop();
      window.clearTimeout(release);
      window.clearTimeout(resizeTimer);
      visibility.disconnect();
      observer?.disconnect();
      motionQuery.removeEventListener("change", onMotionChange);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      />
      <h1
        ref={headingRef}
        className="relative w-fit font-serif text-[clamp(3.1rem,11vw,8.5rem)] font-normal leading-[0.98] text-foreground"
      >
        {lines.map((line) => (
          <Fragment key={line.text}>
            <span data-ink-line className={`block w-fit whitespace-nowrap ${line.className ?? ""}`}>
              {line.text}
            </span>{" "}
          </Fragment>
        ))}
      </h1>
    </>
  );
}
