import { useEffect, useRef } from "react";

const rows = 32;
const columns = 58;

export function HorizonWave() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let frame = 0;
    let elapsed = 0;
    let previousFrame = 0;
    let visible = true;

    function draw(time: number) {
      if (!context || !width || !height) return;
      context.clearRect(0, 0, width, height);
      const spread = width * 0.72;
      const depthHeight = height * 0.44;
      const waveHeight = height * 0.18;
      const center = width * 0.5;
      const mesh: { x: number; y: number }[][] = [];

      for (let row = 0; row <= rows; row++) {
        const depth = row / rows;
        const scale = 0.53 + depth * 0.56;
        const points = [];
        for (let col = 0; col <= columns; col++) {
          const x = (col / columns) * 2 - 1;
          const envelope = 0.55 + 0.45 * Math.cos(x * 1.9);
          const ripple = Math.sin(x * 4.5 + depth * 7.5 - time * 0.8) * 0.64
            + Math.cos(x * 2.4 - depth * 4.8 + time * 0.53) * 0.36;
          points.push({
            x: center + x * spread * scale,
            y: height * 0.21 + depth * depthHeight + x * height * 0.07 - ripple * envelope * waveHeight * scale,
          });
        }
        mesh.push(points);
      }

      const glow = context.createLinearGradient(0, 0, width, 0);
      glow.addColorStop(0, "rgba(70, 200, 180, 0)");
      glow.addColorStop(0.22, "rgba(80, 222, 203, .52)");
      glow.addColorStop(0.52, "rgba(180, 251, 178, .9)");
      glow.addColorStop(0.78, "rgba(90, 223, 205, .56)");
      glow.addColorStop(1, "rgba(70, 200, 180, 0)");
      context.strokeStyle = glow;

      for (let row = 0; row <= rows; row++) {
        const line = mesh[row];
        context.beginPath();
        line.forEach(({ x, y }, index) => {
          if (index === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        });
        const crest = (Math.sin(row * 0.52 - time * 0.76) + 1) / 2;
        context.globalAlpha = 0.16 + crest ** 4 * 0.54;
        context.lineWidth = 0.6 + crest * 0.65;
        context.stroke();
      }

      context.lineWidth = 0.55;
      context.globalAlpha = 0.15;
      for (let col = 0; col <= columns; col += 2) {
        context.beginPath();
        mesh.forEach((line, row) => {
          const { x, y } = line[col];
          if (row === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        });
        context.stroke();
      }
      context.globalAlpha = 1;
    }

    function resize() {
      if (!canvas || !context) return;
      const bounds = canvas.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      const pixelRatio = Math.min(window.devicePixelRatio, 1.6);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      draw(elapsed);
    }

    function animate(timestamp: number) {
      if (previousFrame === 0) previousFrame = timestamp;
      const delta = timestamp - previousFrame;
      if (delta >= 29) {
        elapsed += Math.min(delta, 65) / 1000;
        previousFrame = timestamp;
        draw(elapsed);
      }
      frame = requestAnimationFrame(animate);
    }

    function refreshPlayback() {
      cancelAnimationFrame(frame);
      previousFrame = 0;
      if (visible && !document.hidden && !reducedMotion.matches) frame = requestAnimationFrame(animate);
      else draw(elapsed);
    }

    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(canvas);
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refreshPlayback();
    });
    visibilityObserver.observe(canvas);
    reducedMotion.addEventListener("change", refreshPlayback);
    document.addEventListener("visibilitychange", refreshPlayback);
    resize();
    refreshPlayback();

    return () => {
      cancelAnimationFrame(frame);
      sizeObserver.disconnect();
      visibilityObserver.disconnect();
      reducedMotion.removeEventListener("change", refreshPlayback);
      document.removeEventListener("visibilitychange", refreshPlayback);
    };
  }, []);

  return <canvas ref={ref} className="home-horizon-wave" aria-hidden="true" />;
}
