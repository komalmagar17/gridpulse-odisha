import { useEffect, useRef, useState } from 'react';

interface TrailPoint {
  x: number;
  y: number;
}

/**
 * Custom drafting-reticle cursor with a subtle fading energy ribbon trail.
 * Morphs into corner brackets over interactive targets and emits a click ripple.
 * Disabled on touch devices and respects prefers-reduced-motion.
 */
export function CustomCursor() {
  const reticleRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const rippleRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reduced) return;
    setEnabled(true);

    let mx = window.innerWidth / 2;
    let my = window.innerHeight / 2;
    let rx = mx;
    let ry = my;
    let angle = 0;
    let rafId = 0;
    const trail: TrailPoint[] = Array.from({ length: 10 }, () => ({ x: mx, y: my }));

    const onMove = (e: MouseEvent) => {
      const dx = e.clientX - mx;
      const dy = e.clientY - my;
      if (Math.hypot(dx, dy) > 1.5) {
        angle = Math.atan2(dy, dx) * (180 / Math.PI) * 0.12;
      }
      mx = e.clientX;
      my = e.clientY;

      const target = e.target as HTMLElement | null;
      const interactive = Boolean(
        target?.closest('a, button, input, select, textarea, [role="button"], .nav-tab')
      );
      reticleRef.current?.classList.toggle('is-locked', interactive);
    };

    const onDown = (e: MouseEvent) => {
      reticleRef.current?.classList.add('is-pressed');
      if (rippleRef.current) {
        rippleRef.current.style.left = `${e.clientX}px`;
        rippleRef.current.style.top = `${e.clientY}px`;
        rippleRef.current.classList.remove('pop');
        void rippleRef.current.offsetWidth;
        rippleRef.current.classList.add('pop');
      }
    };

    const onUp = () => reticleRef.current?.classList.remove('is-pressed');

    const onLeave = () => {
      if (reticleRef.current) reticleRef.current.style.opacity = '0';
      if (pathRef.current) pathRef.current.style.opacity = '0';
    };

    const onEnter = () => {
      if (reticleRef.current) reticleRef.current.style.opacity = '1';
      if (pathRef.current) pathRef.current.style.opacity = '0.55';
    };

    const loop = () => {
      rx += (mx - rx) * 0.24;
      ry += (my - ry) * 0.24;
      angle *= 0.88;

      if (reticleRef.current) {
        reticleRef.current.style.transform = `translate3d(${rx}px, ${ry}px, 0) rotate(${angle.toFixed(1)}deg)`;
      }

      trail.unshift({ x: rx, y: ry });
      trail.pop();
      if (pathRef.current) {
        const d = trail
          .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
          .join(' ');
        pathRef.current.setAttribute('d', d);
      }

      rafId = window.requestAnimationFrame(loop);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    document.addEventListener('mouseleave', onLeave);
    document.addEventListener('mouseenter', onEnter);
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      document.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('mouseenter', onEnter);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div className="cursor-layer" aria-hidden="true">
      <svg className="cursor-trail-svg" width="100%" height="100%">
        <path ref={pathRef} className="cursor-ribbon" fill="none" />
      </svg>
      <div ref={rippleRef} className="cursor-ripple" />
      <div ref={reticleRef} className="cursor-reticle">
        <span className="cr-corner cr-tl" />
        <span className="cr-corner cr-tr" />
        <span className="cr-corner cr-bl" />
        <span className="cr-corner cr-br" />
        <span className="cr-axis cr-h" />
        <span className="cr-axis cr-v" />
      </div>
    </div>
  );
}
