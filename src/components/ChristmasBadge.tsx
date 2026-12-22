import React, { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Floating Christmas tree with twinkling lights and gold sparkle. Click opens the HTB Christmas greeting.
 * Self-contained (no dependencies). It removes itself automatically after Twelfth Night (SHOW_UNTIL).
 */
const SHOW_UNTIL = new Date('2027-01-07T00:00:00Z');
const ARTWORK_SRC = '/christmas-htb.webp';

// Tree lights: position in the 100x100 SVG, colour and twinkle delay.
const LIGHTS: Array<[number, number, string, number]> = [
  [50, 24, '#ff5a5a', 0], [42, 36, '#ffd166', 0.4], [58, 38, '#ffffff', 0.8],
  [34, 52, '#ffffff', 0.2], [50, 54, '#ff5a5a', 0.6], [67, 52, '#ffd166', 1.0],
  [26, 72, '#ffd166', 0.5], [42, 74, '#ff5a5a', 0.1], [58, 72, '#ffffff', 0.9], [74, 74, '#ff5a5a', 0.3],
];

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

type Particle = { x: number; y: number; r: number; vx: number; vy: number; life: number; max: number; twinkle: number };

/** Gold dust: soft glowing specks that rise, drift and twinkle out. */
function useGoldParticles(canvasRef: React.RefObject<HTMLCanvasElement | null>, opts: { count: number; spread: number; active: boolean }) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !opts.active || prefersReducedMotion()) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = 0;
    let height = 0;
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const spawn = (initial = false): Particle => {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * opts.spread * Math.min(width, height) * 0.5;
      const max = 90 + Math.random() * 140;
      return {
        x: width / 2 + Math.cos(angle) * dist,
        y: height / 2 + Math.sin(angle) * dist,
        r: 0.6 + Math.random() * 1.9,
        vx: (Math.random() - 0.5) * 0.25,
        vy: -(0.15 + Math.random() * 0.45),
        life: initial ? Math.random() * max : 0,
        max,
        twinkle: Math.random() * Math.PI * 2,
      };
    };
    const particles = Array.from({ length: opts.count }, () => spawn(true));
    let frame = 0;
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.life += 1;
        p.x += p.vx;
        p.y += p.vy;
        p.twinkle += 0.08;
        if (p.life > p.max) { particles[i] = spawn(); continue; }
        const fade = Math.sin((p.life / p.max) * Math.PI);
        const alpha = Math.max(0, fade * (0.55 + 0.45 * Math.sin(p.twinkle)));
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
        glow.addColorStop(0, `rgba(255, 236, 170, ${alpha})`);
        glow.addColorStop(0.35, `rgba(232, 182, 74, ${alpha * 0.6})`);
        glow.addColorStop(1, 'rgba(232, 182, 74, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      frame = window.requestAnimationFrame(draw);
    };
    frame = window.requestAnimationFrame(draw);
    const onVisibility = () => {
      if (document.hidden) window.cancelAnimationFrame(frame);
      else frame = window.requestAnimationFrame(draw);
    };
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [canvasRef, opts.count, opts.spread, opts.active]);
}

const STYLES = `
.htbx-wrap{position:fixed;z-index:39;left:max(1.25rem,env(safe-area-inset-left));bottom:max(1.25rem,env(safe-area-inset-bottom));width:104px;height:104px;animation:htbx-float 5s ease-in-out infinite}
.htbx-dust{position:absolute;left:50%;top:50%;width:230px;height:230px;transform:translate(-50%,-55%);pointer-events:none}
.htbx-badge{position:relative;display:grid;place-items:center;width:100%;height:100%;padding:0;border:0;border-radius:0;cursor:pointer;background:radial-gradient(120% 120% at 30% 20%,#173f6e 0%,#0a2a4f 45%,#001b36 100%);box-shadow:0 14px 34px rgba(0,20,41,.45),0 0 0 1px rgba(232,182,74,.35),0 0 26px rgba(232,182,74,.22);overflow:hidden;transition:transform .25s ease,box-shadow .25s ease}
.htbx-badge:hover,.htbx-badge:focus-visible{transform:scale(1.06);box-shadow:0 18px 40px rgba(0,20,41,.5),0 0 0 1px rgba(255,214,120,.7),0 0 40px rgba(232,182,74,.45)}
.htbx-badge:focus-visible{outline:2px solid #f6d77d;outline-offset:4px}
.htbx-ring{position:absolute;inset:0;border-radius:0;padding:2px;background:conic-gradient(from 0deg,transparent 0deg,#fff1c1 40deg,#e8b64a 90deg,transparent 150deg,transparent 210deg,#e8b64a 270deg,#fff1c1 300deg,transparent 360deg);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:htbx-spin 6s linear infinite;pointer-events:none}
.htbx-tree{position:relative;width:78%;height:78%;overflow:visible}
.htbx-star{transform-origin:50px 9px;animation:htbx-star 2.4s ease-in-out infinite}
.htbx-light{animation:htbx-twinkle 1.6s ease-in-out infinite}
.htbx-tip{position:absolute;left:calc(100% + 14px);top:50%;transform:translate(-6px,-50%);white-space:nowrap;padding:8px 12px;border-radius:0;background:#001b36;color:#f3e3b3;font:500 12px/1.2 system-ui,sans-serif;box-shadow:0 8px 20px rgba(0,0,0,.3);border:1px solid rgba(232,182,74,.35);opacity:0;pointer-events:none;transition:opacity .2s ease,transform .2s ease}
.htbx-wrap:hover .htbx-tip{opacity:1;transform:translate(0,-50%)}
.htbx-overlay{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:20px;background:radial-gradient(circle at 50% 45%,rgba(10,42,79,.88),rgba(0,12,26,.94));animation:htbx-fade .3s ease}
.htbx-shower{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.htbx-card{position:relative;width:min(92vw,520px);padding:3px;background:linear-gradient(140deg,#fff1c1,#c8942e 35%,#6b4a12 55%,#f2c75c 80%,#fff1c1);box-shadow:0 30px 80px rgba(0,0,0,.55),0 0 60px rgba(232,182,74,.3);animation:htbx-pop .45s cubic-bezier(.2,.9,.3,1.2)}
.htbx-card img{display:block;width:100%;height:auto}
.htbx-cap{margin:0;padding:12px 16px;background:#001b36;color:#f3e3b3;text-align:center;font:500 14px/1.4 Georgia,'Times New Roman',serif}
.htbx-x{position:absolute;top:-14px;right:-14px;display:grid;place-items:center;width:40px;height:40px;padding:0;border:1px solid rgba(232,182,74,.7);border-radius:50%;background:#001b36;color:#f6d77d;font:500 22px/1 system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.4)}
.htbx-x:focus-visible{outline:2px solid #f6d77d;outline-offset:3px}
@keyframes htbx-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
@keyframes htbx-spin{to{transform:rotate(360deg)}}
@keyframes htbx-twinkle{0%,100%{opacity:.25}50%{opacity:1}}
@keyframes htbx-star{0%,100%{transform:scale(1);filter:drop-shadow(0 0 2px #ffd166)}50%{transform:scale(1.18);filter:drop-shadow(0 0 7px #fff1c1)}}
@keyframes htbx-fade{from{opacity:0}}
@keyframes htbx-pop{from{opacity:0;transform:scale(.9) translateY(12px)}}
@media (max-width:640px){.htbx-wrap{width:82px;height:82px}.htbx-dust{width:180px;height:180px}.htbx-tip{display:none}}
@media (prefers-reduced-motion:reduce){.htbx-wrap,.htbx-ring,.htbx-star,.htbx-light,.htbx-card,.htbx-overlay{animation:none}.htbx-light{opacity:1}}
`;

export const ChristmasBadge: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const dustRef = useRef<HTMLCanvasElement>(null);
  const showerRef = useRef<HTMLCanvasElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const badgeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setVisible(Date.now() < SHOW_UNTIL.getTime());
  }, []);

  useGoldParticles(dustRef, { count: 26, spread: 0.85, active: visible });
  useGoldParticles(showerRef, { count: 90, spread: 1.6, active: open });

  const close = useCallback(() => {
    setOpen(false);
    window.requestAnimationFrame(() => badgeRef.current?.focus());
  }, []);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, close]);

  if (!visible) return null;

  return (
    <>
      <style>{STYLES}</style>
      <div className="htbx-wrap">
        <canvas ref={dustRef} className="htbx-dust" aria-hidden="true" />
        <button ref={badgeRef} type="button" className="htbx-badge" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label="Merry Christmas from HTB Consult. Open the Christmas message.">
          <span className="htbx-ring" aria-hidden="true" />
          <svg className="htbx-tree" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
            <polygon points="50,14 78,46 22,46" fill="#1f8a4c" />
            <polygon points="50,30 84,66 16,66" fill="#17753f" />
            <polygon points="50,48 90,86 10,86" fill="#0f5f33" />
            <rect x="44" y="86" width="12" height="10" fill="#7a4a21" />
            <polygon className="htbx-star" points="50,1 53,8 60,8 54.5,12.5 56.5,19.5 50,15.5 43.5,19.5 45.5,12.5 40,8 47,8" fill="#ffd166" />
            {LIGHTS.map(([cx, cy, fill, delay]) => (
              <circle key={`${cx}-${cy}`} className="htbx-light" cx={cx} cy={cy} r="2.6" fill={fill} style={{ animationDelay: `${delay}s` }} />
            ))}
          </svg>
        </button>
        <span className="htbx-tip" aria-hidden="true">Merry Christmas 🎄</span>
      </div>
      {open && (
        <div className="htbx-overlay" role="dialog" aria-modal="true" aria-label="Merry Christmas from HTB Consult" onClick={close}>
          <canvas ref={showerRef} className="htbx-shower" aria-hidden="true" />
          <div className="htbx-card" onClick={(event) => event.stopPropagation()}>
            <img src={ARTWORK_SRC} alt="The HTB logo wearing a Santa hat" width={1254} height={1254} />
            <p className="htbx-cap">Merry Christmas from all of us at HTB Consult</p>
            <button ref={closeRef} type="button" className="htbx-x" onClick={close} aria-label="Close">×</button>
          </div>
        </div>
      )}
    </>
  );
};

export default ChristmasBadge;
