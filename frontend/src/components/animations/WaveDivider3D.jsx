import { useEffect, useRef } from 'react';
import { cn } from '../../lib/utils.js';

/**
 * Multi-plane 3D-shaded ocean wave transition set on a crisp white backdrop,
 * curving seamlessly into the Ocean Breeze light (`#F0F8FF`) or dark (`#0F172A`) canvas below.
 */
export function WaveDivider3D({ isDark = false, className }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;

    const ctx = canvas.getContext?.('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let width = 1280;
    let height = 160;
    let isVisible = true;
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const bottomFill = isDark ? '#0F172A' : '#F0F8FF';

    // Back-to-front 3D wave planes with independent harmonic frequencies, depths, and lighting
    const layers = [
      {
        yRatio: 0.28,
        amp: 16,
        freq: 0.0032,
        speed: 0.42,
        phase: 0.2,
        topColor: 'rgba(186, 230, 253, 0.34)',
        bottomColor: 'rgba(224, 242, 254, 0.08)',
        ridgeColor: 'rgba(14, 165, 233, 0.22)',
        ridgeWidth: 1,
        depthParallax: 4,
      },
      {
        yRatio: 0.39,
        amp: 20,
        freq: 0.0041,
        speed: -0.58,
        phase: 1.7,
        topColor: 'rgba(167, 243, 208, 0.32)',
        bottomColor: 'rgba(209, 250, 229, 0.1)',
        ridgeColor: 'rgba(16, 185, 129, 0.26)',
        ridgeWidth: 1.15,
        depthParallax: 7,
      },
      {
        yRatio: 0.5,
        amp: 22,
        freq: 0.0029,
        speed: 0.74,
        phase: 3.1,
        topColor: 'rgba(56, 189, 248, 0.24)',
        bottomColor: 'rgba(14, 165, 233, 0.08)',
        ridgeColor: 'rgba(2, 132, 199, 0.32)',
        ridgeWidth: 1.25,
        depthParallax: 11,
      },
      {
        yRatio: 0.62,
        amp: 24,
        freq: 0.0038,
        speed: -0.9,
        phase: 4.4,
        topColor: 'rgba(16, 185, 129, 0.24)',
        bottomColor: 'rgba(4, 120, 87, 0.12)',
        ridgeColor: 'rgba(4, 120, 87, 0.35)',
        ridgeWidth: 1.4,
        depthParallax: 15,
      },
      {
        yRatio: 0.74,
        amp: 19,
        freq: 0.0046,
        speed: 1.08,
        phase: 0.9,
        topColor: isDark ? 'rgba(30, 41, 59, 0.38)' : 'rgba(186, 230, 253, 0.42)',
        bottomColor: isDark ? 'rgba(15, 23, 42, 0.55)' : 'rgba(224, 242, 254, 0.45)',
        ridgeColor: isDark ? 'rgba(52, 211, 153, 0.42)' : 'rgba(4, 120, 87, 0.3)',
        ridgeWidth: 1.5,
        depthParallax: 19,
      },
    ];

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(320, Math.round(rect.width || window.innerWidth || 1280));
      height = Math.max(120, Math.round(rect.height || 160));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const computeWaveY = (x, layer, timeSec, parallaxShiftX, parallaxShiftY) => {
      const shiftedX = x + parallaxShiftX;
      const primary = Math.sin(shiftedX * layer.freq + timeSec * layer.speed + layer.phase);
      const secondary =
        Math.cos(shiftedX * layer.freq * 1.85 - timeSec * layer.speed * 0.65 + layer.phase) * 0.42;
      const envelope = 0.85 + 0.15 * Math.sin((x / width) * Math.PI);
      return (
        height * layer.yRatio +
        parallaxShiftY +
        (primary + secondary) * layer.amp * envelope
      );
    };

    const drawFrame = (timeSec) => {
      pointer.x += (pointer.targetX - pointer.x) * 0.08;
      pointer.y += (pointer.targetY - pointer.y) * 0.08;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      const step = width > 900 ? 10 : 8;

      for (let i = 0; i < layers.length; i += 1) {
        const layer = layers[i];
        const pxShiftX = pointer.x * layer.depthParallax * 1.8;
        const pxShiftY = pointer.y * layer.depthParallax * 0.45;

        ctx.beginPath();
        const firstY = computeWaveY(0, layer, timeSec, pxShiftX, pxShiftY);
        ctx.moveTo(0, firstY);

        for (let x = step; x <= width + step; x += step) {
          const clampedX = Math.min(x, width);
          const y = computeWaveY(clampedX, layer, timeSec, pxShiftX, pxShiftY);
          ctx.lineTo(clampedX, y);
        }

        // Stroke illuminated 3D crest line before filling down
        ctx.strokeStyle = layer.ridgeColor;
        ctx.lineWidth = layer.ridgeWidth;
        ctx.stroke();

        ctx.lineTo(width, height + 2);
        ctx.lineTo(0, height + 2);
        ctx.closePath();

        const grad = ctx.createLinearGradient(0, height * layer.yRatio - layer.amp, 0, height);
        grad.addColorStop(0, layer.topColor);
        grad.addColorStop(1, layer.bottomColor);
        ctx.fillStyle = grad;
        ctx.fill();
      }

      // Foreground horizon wave sealing cleanly into the section below
      const frontX = pointer.x * 24;
      const frontY = pointer.y * 7;
      ctx.beginPath();
      for (let x = 0; x <= width + step; x += step) {
        const clampedX = Math.min(x, width);
        const y =
          height * 0.84 +
          frontY +
          Math.sin((clampedX + frontX) * 0.0036 + timeSec * 1.15) * 14 +
          Math.cos((clampedX + frontX) * 0.0062 - timeSec * 0.72) * 5;
        if (x === 0) {
          ctx.moveTo(0, y);
        } else {
          ctx.lineTo(clampedX, y);
        }
      }
      ctx.strokeStyle = isDark ? 'rgba(52, 211, 153, 0.55)' : 'rgba(4, 120, 87, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.lineTo(width, height + 2);
      ctx.lineTo(0, height + 2);
      ctx.closePath();
      ctx.fillStyle = bottomFill;
      ctx.fill();
    };

    syncSize();
    drawFrame(0);

    if (prefersReducedMotion) return undefined;

    const loop = (nowMs) => {
      if (!isVisible) {
        rafId = 0;
        return;
      }
      drawFrame(nowMs * 0.001);
      rafId = window.requestAnimationFrame(loop);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            syncSize();
            drawFrame(performance.now() * 0.001);
          })
        : null;
    resizeObserver?.observe(container);

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              const wasVisible = isVisible;
              isVisible = entry.isIntersecting;
              if (isVisible && !wasVisible && !rafId) {
                rafId = window.requestAnimationFrame(loop);
              }
            },
            { threshold: 0.01 }
          )
        : null;
    io?.observe(container);

    const handlePointerMove = (event) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    };

    const handlePointerLeave = () => {
      pointer.targetX = 0;
      pointer.targetY = 0;
    };

    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    container.addEventListener('pointerleave', handlePointerLeave);

    rafId = window.requestAnimationFrame(loop);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      io?.disconnect();
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [isDark]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn('relative h-32 w-full overflow-hidden bg-white sm:h-44', className)}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}

export default WaveDivider3D;
