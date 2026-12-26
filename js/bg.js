'use strict';
/* Animated backgrounds, one theme per page. */
const Background = (() => {
  const canvas = document.getElementById('bg');
  const ctx = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = { x: -999, y: -999 };
  let w = 0, h = 0, theme = 'login', points = [], frame = 0;

  function resize() {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * d; canvas.height = h * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const n = Math.min(110, Math.floor(w * h / 13000));
    points = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - .5) * .5, vy: (Math.random() - .5) * .5
    }));
    if (still) draw(0);
  }

  function glow(x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'transparent');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }

  function network(color, link) {
    for (const p of points) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;
    }
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      for (let j = i + 1; j < points.length; j++) {
        const b = points[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < link) {
          ctx.strokeStyle = `rgba(${color},${(1 - d / link) * .35})`;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      const m = Math.hypot(a.x - mouse.x, a.y - mouse.y);
      if (m < 170) {
        ctx.strokeStyle = `rgba(255,255,255,${(1 - m / 170) * .6})`;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
      }
      ctx.fillStyle = `rgba(${color},.9)`;
      ctx.fillRect(a.x - 1.5, a.y - 1.5, 3, 3);
    }
  }

  function waves(t, base) {
    const colors = ['34,211,238', '167,139,250', '244,114,182', '52,211,153'];
    colors.forEach((c, k) => {
      for (let n = 0; n < 3; n++) {
        ctx.strokeStyle = `rgba(${c},${.3 - n * .08})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 6) {
          const env = Math.sin(Math.PI * x / w);
          const y = h * base + k * 26 + n * 7 +
            Math.sin(x * .011 + t * (1 + k * .3) + n) * (55 + k * 12) * env +
            Math.sin(x * .037 - t * 2) * 10 * env;
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
    });
    ctx.lineWidth = 1;
  }

  function grid(t) {
    const horizon = h * .45;
    ctx.strokeStyle = 'rgba(56,189,248,.22)';
    for (let i = -20; i <= 20; i++) {
      ctx.beginPath(); ctx.moveTo(w / 2 + i * 22, horizon); ctx.lineTo(w / 2 + i * w * .16, h); ctx.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const p = ((i + t * .6) % 16) / 16, y = horizon + p * p * (h - horizon);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    const scan = (t * 90) % (h + 200) - 100;
    const g = ctx.createLinearGradient(0, scan - 80, 0, scan);
    g.addColorStop(0, 'transparent'); g.addColorStop(1, 'rgba(34,211,238,.2)');
    ctx.fillStyle = g; ctx.fillRect(0, scan - 80, w, 80);
  }

  function hexes(t) {
    const r = 34, dx = r * 1.732, dy = r * 1.5;
    for (let row = 0; row * dy < h + r; row++) {
      for (let col = 0; col * dx < w + dx; col++) {
        const x = col * dx + (row % 2) * dx / 2, y = row * dy;
        const pulse = Math.max(0, Math.sin(Math.hypot(x - w / 2, y - h / 2) * .012 - t * 1.6));
        ctx.strokeStyle = `rgba(52,211,153,${.06 + pulse ** 6 * .4})`;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = Math.PI / 3 * i + Math.PI / 6;
          ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
        }
        ctx.closePath(); ctx.stroke();
      }
    }
  }

  function draw(ms) {
    const t = ms / 1000;
    ctx.clearRect(0, 0, w, h);
    glow(w * (.2 + .1 * Math.sin(t * .3)), h * .25, Math.max(w, h) * .55, 'rgba(99,102,241,.28)');
    glow(w * (.8 + .1 * Math.cos(t * .23)), h * .75, Math.max(w, h) * .5, 'rgba(236,72,153,.18)');
    if (theme === 'login') { waves(t, .72); network('125,211,252', 140); }
    else if (theme === 'home') network('167,139,250', 150);
    else if (theme === 'face' || theme === 'kyc') { grid(t); if (theme === 'kyc') network('52,211,153', 90); }
    else if (theme === 'voice') waves(t, .55);
    else hexes(t);
  }

  function loop(ms) {
    if (++frame % 2 === 0) draw(ms);   // about 30 fps, to leave CPU for analysis
    requestAnimationFrame(loop);
  }
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
  resize();
  if (!still) requestAnimationFrame(loop);
  return { set(name) { theme = name; if (still) draw(0); } };
})();
