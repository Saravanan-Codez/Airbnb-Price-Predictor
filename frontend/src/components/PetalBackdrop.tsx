import { useEffect, useRef } from "react";

interface PetalBackdropProps {
  theme: "dark" | "light";
}

interface BloomThemePalette {
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  ambientGlow: string;
  crestLight: string;
  crestMid: string;
  foldBody: string;
  foldShadow: string;
  rimStroke: string;
  aoFill: string;
}

const DARK_BLOOM: BloomThemePalette = {
  bgTop: "#080d14",
  bgMid: "#0f1926",
  bgBottom: "#090e16",
  ambientGlow: "rgba(164, 198, 228, 0.22)",
  crestLight: "#bfd5ea",
  crestMid: "#87a4c0",
  foldBody: "#4e6a86",
  foldShadow: "#141f2d",
  rimStroke: "rgba(218, 234, 250, 0.44)",
  aoFill: "rgba(3, 7, 13, 0.34)",
};

const LIGHT_BLOOM: BloomThemePalette = {
  bgTop: "#c8d0d6",
  bgMid: "#b8c1c9",
  bgBottom: "#ced5db",
  ambientGlow: "rgba(232, 243, 252, 0.72)",
  crestLight: "#e8f2fa",
  crestMid: "#c2d7e8",
  foldBody: "#95b2cb",
  foldShadow: "#5b748c",
  rimStroke: "rgba(255, 255, 255, 0.78)",
  aoFill: "rgba(42, 61, 80, 0.16)",
};

const TARGET_FRAME_MS = 1000 / 30; // Smooth 30fps for slow ambient wallpaper -> huge GPU savings

/**
 * Full-screen animated sculpted ribbon bloom inspired by the Windows 11 default
 * wallpaper — optimized with zero per-frame shadowBlur, 1x soft canvas backing,
 * and 30fps throttling so overlapping Liquid Glass blurs stay smooth and lag-free.
 */
export function PetalBackdrop({ theme }: PetalBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const palette = theme === "dark" ? DARK_BLOOM : LIGHT_BLOOM;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      // Soft atmospheric wallpaper behind blurred glass needs only 1x backing resolution
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width));
      canvas.height = Math.max(1, Math.floor(height));
    };

    const drawRibbonFold = (
      cx: number,
      cy: number,
      radius: number,
      baseAngle: number,
      spread: number,
      wave: number,
      depthRatio: number,
      flip: number
    ) => {
      const curlAngle = baseAngle + wave * 0.14;
      const tipAngle = curlAngle + spread * flip;
      const midAngle = curlAngle + spread * 0.48 * flip;

      const rInner = radius * (0.12 + 0.06 * Math.sin(wave * 1.1));
      const rOuter = radius * (0.94 + 0.08 * Math.cos(wave * 0.9));
      const rCrest = radius * (1.06 + 0.07 * Math.sin(wave * 0.8 + depthRatio * 1.7));

      const p0x = cx + Math.cos(curlAngle - 0.55 * flip) * rInner;
      const p0y = cy + Math.sin(curlAngle - 0.55 * flip) * rInner * 0.88;

      const c1x = cx + Math.cos(curlAngle - 0.25 * flip) * (radius * 0.72);
      const c1y = cy + Math.sin(curlAngle - 0.25 * flip) * (radius * 0.78) - radius * 0.18;

      const c2x = cx + Math.cos(midAngle) * rCrest;
      const c2y = cy + Math.sin(midAngle) * rCrest * 0.9 - radius * 0.12;

      const tipX = cx + Math.cos(tipAngle) * rOuter;
      const tipY = cy + Math.sin(tipAngle) * rOuter * 0.86;

      const c3x = cx + Math.cos(tipAngle + 0.22 * flip) * (radius * 0.62);
      const c3y = cy + Math.sin(tipAngle + 0.22 * flip) * (radius * 0.7) + radius * 0.18;

      const c4x = cx + Math.cos(curlAngle + 0.5 * flip) * (radius * 0.34);
      const c4y = cy + Math.sin(curlAngle + 0.5 * flip) * (radius * 0.42) + radius * 0.2;

      // Fast soft ambient-occlusion shadow offset (replaces expensive shadowBlur!)
      ctx.fillStyle = palette.aoFill;
      ctx.beginPath();
      ctx.moveTo(p0x - 5 * flip, p0y + 10);
      ctx.bezierCurveTo(c1x - 5 * flip, c1y + 10, c2x - 5 * flip, c2y + 10, tipX - 5 * flip, tipY + 10);
      ctx.bezierCurveTo(c3x - 5 * flip, c3y + 10, c4x - 5 * flip, c4y + 10, p0x - 5 * flip, p0y + 10);
      ctx.closePath();
      ctx.fill();

      // Main sculpted silk ribbon gradient
      const grad = ctx.createLinearGradient(c2x, c2y, p0x + (tipX - p0x) * 0.4, p0y + radius * 0.45);
      grad.addColorStop(0, palette.crestLight);
      grad.addColorStop(0.28, palette.crestMid);
      grad.addColorStop(0.68, palette.foldBody);
      grad.addColorStop(1, palette.foldShadow);

      ctx.globalAlpha = 0.9 - depthRatio * 0.12;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(p0x, p0y);
      ctx.bezierCurveTo(c1x, c1y, c2x, c2y, tipX, tipY);
      ctx.bezierCurveTo(c3x, c3y, c4x, c4y, p0x, p0y);
      ctx.closePath();
      ctx.fill();

      // Crisp specular crest highlight
      ctx.strokeStyle = palette.rimStroke;
      ctx.lineWidth = 1.2 + (1 - depthRatio) * 0.7;
      ctx.globalAlpha = 0.56 - depthRatio * 0.2;
      ctx.beginPath();
      ctx.moveTo(p0x, p0y);
      ctx.bezierCurveTo(c1x, c1y, c2x, c2y, tipX, tipY);
      ctx.stroke();

      ctx.globalAlpha = 1;
    };

    const drawSecondaryRibbonWave = (t: number) => {
      const layers = 4;
      for (let i = 0; i < layers; i++) {
        const ratio = i / (layers - 1);
        const phase = t * 0.28 + i * 0.65;
        const yBase = height * (0.28 + ratio * 0.5);

        const grad = ctx.createLinearGradient(width * 0.1, yBase - 140, width * 0.9, yBase + 160);
        grad.addColorStop(0, palette.foldShadow);
        grad.addColorStop(0.45, palette.foldBody);
        grad.addColorStop(0.78, palette.crestMid);
        grad.addColorStop(1, palette.crestLight);

        ctx.globalAlpha = theme === "dark" ? 0.16 + ratio * 0.06 : 0.22 + ratio * 0.06;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-width * 0.06, yBase + Math.sin(phase) * 32);
        ctx.bezierCurveTo(
          width * 0.25,
          yBase - 170 + Math.cos(phase * 0.85) * 44,
          width * 0.58,
          yBase + 155 + Math.sin(phase * 0.72) * 50,
          width * 1.1,
          yBase - 85 + Math.cos(phase * 0.9) * 38
        );
        ctx.lineTo(width * 1.1, height + 80);
        ctx.lineTo(-width * 0.06, height + 80);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = palette.rimStroke;
        ctx.lineWidth = 1;
        ctx.globalAlpha = theme === "dark" ? 0.22 : 0.42;
        ctx.beginPath();
        ctx.moveTo(-width * 0.06, yBase + Math.sin(phase) * 32);
        ctx.bezierCurveTo(
          width * 0.25,
          yBase - 170 + Math.cos(phase * 0.85) * 44,
          width * 0.58,
          yBase + 155 + Math.sin(phase * 0.72) * 50,
          width * 1.1,
          yBase - 85 + Math.cos(phase * 0.9) * 38
        );
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    const renderFrame = (t: number) => {
      const bgGrad = ctx.createRadialGradient(
        width * 0.58,
        height * 0.42,
        Math.min(width, height) * 0.05,
        width * 0.52,
        height * 0.5,
        Math.max(width, height) * 0.88
      );
      bgGrad.addColorStop(0, palette.bgMid);
      bgGrad.addColorStop(0.6, palette.bgTop);
      bgGrad.addColorStop(1, palette.bgBottom);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      const halo = ctx.createRadialGradient(
        width * 0.56,
        height * 0.52,
        10,
        width * 0.56,
        height * 0.52,
        Math.max(width, height) * 0.52
      );
      halo.addColorStop(0, palette.ambientGlow);
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);

      drawSecondaryRibbonWave(t);

      const scaleBase = Math.max(width, height);
      const centerX = width * (0.56 + Math.sin(t * 0.17) * 0.018);
      const centerY = height * (0.62 + Math.cos(t * 0.14) * 0.02);

      // Back crest fan
      const backFolds = 7;
      for (let i = 0; i < backFolds; i++) {
        const d = i / (backFolds - 1);
        const wave = Math.sin(t * 0.4 - i * 0.34);
        drawRibbonFold(
          centerX - scaleBase * 0.03,
          centerY - scaleBase * 0.04,
          scaleBase * (0.44 - d * 0.12),
          -Math.PI * 0.78 + d * 0.62,
          0.92 + d * 0.14,
          wave,
          0.55 + d * 0.35,
          1
        );
      }

      // Main sweeping front fan
      const frontFolds = 8;
      for (let i = 0; i < frontFolds; i++) {
        const d = i / (frontFolds - 1);
        const wave = Math.sin(t * 0.35 - i * 0.38 + 1.2);
        drawRibbonFold(
          centerX + scaleBase * 0.015,
          centerY + scaleBase * 0.02,
          scaleBase * (0.48 - d * 0.17),
          Math.PI * 0.08 - d * 1.18,
          1.08 - d * 0.12,
          wave,
          d * 0.75,
          -1
        );
      }

      // Luminous top accent curl
      const curlFolds = 4;
      for (let i = 0; i < curlFolds; i++) {
        const d = i / (curlFolds - 1);
        const wave = Math.cos(t * 0.38 - i * 0.42);
        drawRibbonFold(
          centerX - scaleBase * 0.02,
          centerY + scaleBase * 0.05,
          scaleBase * (0.31 - d * 0.09),
          Math.PI * 0.85 + d * 0.48,
          0.95,
          wave,
          d * 0.5,
          1
        );
      }

      const vig = ctx.createRadialGradient(
        width * 0.5,
        height * 0.45,
        Math.min(width, height) * 0.32,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.78
      );
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(
        1,
        theme === "dark" ? "rgba(4, 7, 12, 0.46)" : "rgba(155, 168, 180, 0.22)"
      );
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    };

    window.addEventListener("resize", resize, { passive: true });
    resize();
    renderFrame(0);

    if (prefersReducedMotion) {
      return () => window.removeEventListener("resize", resize);
    }

    let rafId = 0;
    const start = performance.now();
    let lastDraw = start;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden || now - lastDraw < TARGET_FRAME_MS) return;
      lastDraw = now;
      renderFrame((now - start) * 0.001);
    };

    rafId = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full z-0 block"
      style={{ transform: "translateZ(0)" }}
    />
  );
}
