import { useEffect, useRef, useState } from 'react';

const MAJOR_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];
const MINOR_ANGLES = [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5];
const GHOST_COUNT = 5;

function ChakraSvg({ ghost = false }: { ghost?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%">
      <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth={ghost ? '1.8' : '2.4'} />
      {!ghost && (
        <circle
          cx="32"
          cy="32"
          r="25"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeDasharray="2.5 2.5"
        />
      )}
      {MINOR_ANGLES.map((deg) => (
        <line
          key={`m-${deg}`}
          x1="32"
          y1="32"
          x2="32"
          y2="7"
          stroke="currentColor"
          strokeWidth={ghost ? '0.9' : '1.1'}
          opacity={ghost ? '0.55' : '0.78'}
          transform={`rotate(${deg} 32 32)`}
        />
      ))}
      {MAJOR_ANGLES.map((deg) => (
        <g key={`M-${deg}`} transform={`rotate(${deg} 32 32)`}>
          <line x1="32" y1="32" x2="32" y2="5" stroke="currentColor" strokeWidth={ghost ? '1.6' : '2.4'} />
          {!ghost && <polygon points="32,12 34.4,17 32,22 29.6,17" fill="currentColor" />}
          {!ghost && <circle cx="32" cy="7.5" r="1.4" fill="currentColor" />}
        </g>
      ))}
      <circle
        cx="32"
        cy="32"
        r="7.5"
        fill={ghost ? 'none' : 'var(--surface)'}
        stroke="currentColor"
        strokeWidth={ghost ? '1.6' : '2.2'}
      />
      {!ghost && <circle cx="32" cy="32" r="3.2" fill="currentColor" />}
    </svg>
  );
}

/**
 * Custom Konark Sun Temple Wheel cursor trailed by soft fading chakra shadows.
 * Disabled on touch devices and respects prefers-reduced-motion.
 */
export function CustomCursor() {
  const wheelWrapRef = useRef<HTMLDivElement>(null);
  const ghostRefs = useRef<Array<HTMLDivElement | null>>([]);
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
    let rafId = 0;

    const ghosts = Array.from({ length: GHOST_COUNT }, () => ({ x: mx, y: my, spin: 0 }));

    const onMove = (e: MouseEvent) => {
      const dist = Math.hypot(e.clientX - mx, e.clientY - my);
      speedBoost = Math.min(4.2, speedBoost + dist * 0.035);
      mx = e.clientX;
      my = e.clientY;

      const target = e.target as HTMLElement | null;
      const interactive = Boolean(
        target?.closest('a, button, input, select, textarea, [role="button"], .nav-tab')
      );
      wheelWrapRef.current?.classList.toggle('is-locked', interactive);
    };

    const onDown = (e: MouseEvent) => {
      speedBoost = Math.min(6, speedBoost + 3);
      wheelWrapRef.current?.classList.add('is-pressed');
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
      ghostRefs.current.forEach((g) => {
        if (g) g.style.opacity = '0';
      });
    };
    const onEnter = () => {
      if (wheelWrapRef.current) wheelWrapRef.current.style.opacity = '1';
      ghostRefs.current.forEach((g, i) => {
        if (g) g.style.opacity = String((0.36 - i * 0.06).toFixed(2));
      });
    };

    const loop = () => {
      rx += (mx - rx) * 0.26;
      ry += (my - ry) * 0.26;
      speedBoost *= 0.92;
      spin = (spin + 0.45 + speedBoost) % 360;

      if (wheelWrapRef.current) {
        wheelWrapRef.current.style.transform = `translate3d(${rx}px, ${ry}px, 0) rotate(${spin.toFixed(1)}deg)`;
      }

      // Each shadow chakra smoothly trails the previous one
      for (let i = 0; i < GHOST_COUNT; i++) {
        const target = i === 0 ? { x: rx, y: ry, spin } : ghosts[i - 1];
        const ease = 0.22 - i * 0.022;
        ghosts[i].x += (target.x - ghosts[i].x) * ease;
        ghosts[i].y += (target.y - ghosts[i].y) * ease;
        ghosts[i].spin = (target.spin - 10 * (i + 1)) % 360;

        const el = ghostRefs.current[i];
        if (el) {
          const scale = (0.9 - i * 0.1).toFixed(2);
          el.style.transform = `translate3d(${ghosts[i].x}px, ${ghosts[i].y}px, 0) rotate(${ghosts[i].spin.toFixed(1)}deg) scale(${scale})`;
        }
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
      {Array.from({ length: GHOST_COUNT }).map((_, i) => (
        <div
          key={i}
          ref={(el) => {
            ghostRefs.current[i] = el;
          }}
          className="cursor-chakra-shadow"
          style={{ opacity: Number((0.36 - i * 0.06).toFixed(2)) }}
        >
          <ChakraSvg ghost />
        </div>
      ))}
      <div ref={rippleRef} className="cursor-ripple" />
      <div ref={wheelWrapRef} className="cursor-konark">
        <ChakraSvg />
      </div>
    </div>
  );
}
