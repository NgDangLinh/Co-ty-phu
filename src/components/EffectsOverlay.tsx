import { useEffect, useRef } from 'react';
import type { GameLogEntry } from '../types/game';

export interface FloatingPopup {
  id: number;
  text: string;
  kind: GameLogEntry['kind'];
}

interface EffectsOverlayProps {
  enabled: boolean;
  popups: FloatingPopup[];
  confettiTrigger: number;
  coinBurstTrigger: number;
  jailFlashTrigger: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vRot: number;
  life: number;
  maxLife: number;
}

const CONFETTI_COLORS = [
  '#f59e0b',
  '#10b981',
  '#e11d48',
  '#38bdf8',
  '#fde047',
  '#a855f7',
  '#ffffff',
];

export function EffectsOverlay({
  enabled,
  popups,
  confettiTrigger,
  coinBurstTrigger,
  jailFlashTrigger,
}: EffectsOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled || confettiTrigger === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w;
    canvas.height = h;

    const count = 90;
    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0;
      particlesRef.current.push({
        x: fromLeft ? w * 0.25 : w * 0.75,
        y: h * 0.42,
        vx: (Math.random() - 0.5) * 14 + (fromLeft ? 2.5 : -2.5),
        vy: -8 - Math.random() * 10,
        size: 6 + Math.random() * 7,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        life: 0,
        maxLife: 75 + Math.floor(Math.random() * 45),
      });
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const alive: Particle[] = [];
      for (const p of particlesRef.current) {
        p.life += 1;
        if (p.life >= p.maxLife) continue;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.34;
        p.vx *= 0.985;
        p.rotation += p.vRot;

        const alpha = 1 - p.life / p.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        ctx.restore();
        alive.push(p);
      }
      particlesRef.current = alive;
      if (alive.length > 0) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafRef.current !== null && particlesRef.current.length === 0) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [confettiTrigger, enabled]);

  if (!enabled) return null;

  return (
    <div className="effects-overlay" aria-hidden="true">
      <canvas ref={canvasRef} className="confetti-canvas" />

      {jailFlashTrigger > 0 && (
        <div key={jailFlashTrigger} className="jail-slam">
          <div className="jail-slam-badge">⛓️ VÀO TÙ!</div>
        </div>
      )}

      {coinBurstTrigger > 0 && (
        <div key={coinBurstTrigger} className="bt-coin-burst">
          {Array.from({ length: 10 }).map((_, i) => {
            const angle = (i / 10) * Math.PI * 2;
            const dist = 70 + (i % 3) * 28;
            return (
              <span
                key={i}
                className="bt-flying-coin"
                style={
                  {
                    '--dx': `${Math.round(Math.cos(angle) * dist)}px`,
                    '--dy': `${Math.round(Math.sin(angle) * dist)}px`,
                  } as React.CSSProperties
                }
              >
                🪙
              </span>
            );
          })}
        </div>
      )}

      <div className="floating-popups">
        {popups.map((popup) => (
          <div key={popup.id} className={`fx-popup ${popup.kind}`}>
            {popup.text}
          </div>
        ))}
      </div>
    </div>
  );
}
