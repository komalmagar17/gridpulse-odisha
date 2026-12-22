import { useEffect, useRef, useState } from 'react';

const MAJOR_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];
const MINOR_ANGLES = [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5];

/**
 * Custom Konark Sun Temple Wheel cursor with floating bubble trail and click ripple.
 * Disabled on touch devices and respects prefers-reduced-motion.
 */
export function CustomCursor() {
  const wheelWrapRef = useRef<HTMLDivElement>(null);
  const bubbleLayerRef = useRef<HTMLDivElement>(null);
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
    let spin = 0;
    let speedBoost = 0;
    let lastBubbleAt = 0;
    let rafId = 0;

    const spawnBubble = (x: number, y: number, burst = false) => {
      const layer = bubbleLayerRef.current;
      if (!layer) return;
      const b = document.createElement('span');
      const size = burst ? 8 + Math.random() * 14 : 6 + Math.random() * 11;
      const driftX = (Math.random() - 0.5) * (burst ? 48 : 26);
      const driftY = -(14 + Math.random() * (burst ? 38 : 26));
      b.className = 'cursor-bubble';
      b.style.width = `${size.toFixed(1)}px`;
      b.style.height = `${size.toFixed(1)}px`;
      b.style.left = `${x.toFixed(1)}px`;
      b.style.top = `${y.toFixed(1)}px`;
      b.style.setProperty('--dx', `${driftX.toFixed(1)}px`);
      b.style.setProperty('--dy', `${driftY.toFixed(1)}px`);
      layer.appendChild(b);
      b.addEventListener('animationend', () => b.remove(), { once: true });
      // Hard safety cap so DOM stays light
      if (layer.childElementCount > 45) {
        layer.firstElementChild?.remove();
      }
    };

    const onMove = (e: MouseEvent) => {
      const dist = Math.hypot(e.clientX - mx, e.clientY - my);
      speedBoost = Math.min(4.2, speedBoost + dist * 0.035);
      mx = e.clientX;
      my = e.clientY;

      const now = performance.now();
      if (dist > 3 && now - lastBubbleAt > 42) {
        lastBubbleAt = now;
        spawnBubble(mx + (Math.random() - 0.5) * 10, my + (Math.random() - 0.5) * 10);
      }

      const target = e.target as HTMLElement | null;
      const interactive = Boolean(
        target?.closest('a, button, input, select, textarea, [role="button"], .nav-tab')
      );
      wheelWrapRef.current?.classList.toggle('is-locked', interactive);
    };

    const onDown = (e: MouseEvent) => {
      speedBoost = Math.min(6, speedBoost + 3);
      wheelWrapRef.current?.classList.add('is-pressed');
      for (let i = 0; i < 5; i++) {
        spawnBubble(e.clientX, e.clientY, true);
      }
      if (rippleRef.current) {
        rippleRef.current.style.left = `${e.clientX}px`;
        rippleRef.current.style.top = `${e.clientY}px`;
        rippleRef.current.classList.remove('pop');
        void rippleRef.current.offsetWidth;
        rippleRef.current.classList.add('pop');
      }
    };

    const onUp = () => wheelWrapRef.current?.classList.remove('is-pressed');
    const onLeave = () => {
      if (wheelWrapRef.current) wheelWrapRef.current.style.opacity = '0';
    };
    const onEnter = () => {
      if (wheelWrapRef.current) wheelWrapRef.current.style.opacity = '1';
    };

    const loop = () => {
      rx += (mx - rx) * 0.25;
      ry += (my - ry) * 0.25;
      speedBoost *= 0.92;
      spin = (spin + 0.45 + speedBoost) % 360;

      if (wheelWrapRef.current) {
        wheelWrapRef.current.style.transform = `translate3d(${rx}px, ${ry}px, 0) rotate(${spin.toFixed(1)}deg)`;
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
      <div ref={bubbleLayerRef} className="cursor-bubbles" />
      <div ref={rippleRef} className="cursor-ripple" />
      <div ref={wheelWrapRef} className="cursor-konark">
        <svg viewBox="0 0 64 64" width="100%" height="100%">
          {/* Outer carved rim */}
          <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="2.4" />
          <circle
            cx="32"
            cy="32"
            r="25"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeDasharray="2.5 2.5"
          />
          {/* 8 minor delicate spokes */}
          {MINOR_ANGLES.map((deg) => (
            <line
              key={`m-${deg}`}
              x1="32"
              y1="32"
              x2="32"
              y2="7"
              stroke="currentColor"
              strokeWidth="1.1"
              opacity="0.78"
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
          {/* 8 major carved diamond spokes */}
          {MAJOR_ANGLES.map((deg) => (
            <g key={`M-${deg}`} transform={`rotate(${deg} 32 32)`}>
              <line x1="32" y1="32" x2="32" y2="5" stroke="currentColor" strokeWidth="2.4" />
              <polygon points="32,12 34.4,17 32,22 29.6,17" fill="currentColor" />
              <circle cx="32" cy="7.5" r="1.4" fill="currentColor" />
            </g>
          ))}
          {/* Central lotus medallion hub */}
          <circle cx="32" cy="32" r="7.5" fill="var(--surface)" stroke="currentColor" strokeWidth="2.2" />
          <circle cx="32" cy="32" r="3.2" fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}
