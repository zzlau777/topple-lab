// The renderer: everything the player (and the judge's screenshot sheet)
// sees. A blueprint-workshop backdrop, a workbench floor, soft shadows under
// parts, and materials painted with texture — wood grain, steel rivets,
// stone speckle, ice shine — so weight reads at a glance. Joints are drawn
// as bolts and coils, bombs get a flickering fuse, and force shows up as
// the particle system's dust, sparks and smoke on top.

import { makeRng } from './random.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 672;

export function render(ctx, game) {
  const { world, fx } = game;
  ctx.save();
  if (fx.shake > 0.2) {
    const s = fx.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawBackdrop(ctx, game.time);
  drawDecorations(ctx, world, game.time);
  drawShadows(ctx, world);
  for (const body of world.bodies) drawBody(ctx, body, game.time);
  drawJoints(ctx, world);
  fx.draw(ctx);
  drawInputPreview(ctx, game);
  ctx.restore();
}

function drawBackdrop(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#232f3d');
  grad.addColorStop(0.72, '#18222d');
  grad.addColorStop(1, '#12181f');
  ctx.fillStyle = grad;
  ctx.fillRect(-24, -24, VIEW_W + 48, VIEW_H + 48);
  const glow = ctx.createRadialGradient(640, 150, 60, 640, 150, 620);
  glow.addColorStop(0, 'rgba(255,214,150,0.13)');
  glow.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.strokeStyle = 'rgba(140,180,220,0.055)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= VIEW_W; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, VIEW_H); }
  for (let y = 0; y <= VIEW_H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(VIEW_W, y); }
  ctx.stroke();
  void time;
}

function drawDecorations(ctx, world, time) {
  for (const d of world.decorations ?? []) {
    if (d.type === 'water') {
      ctx.fillStyle = 'rgba(38,96,140,0.55)';
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.strokeStyle = 'rgba(140,210,245,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = d.x; x < d.x + d.w; x += 26) {
        const yy = d.y + 6 + Math.sin(time * 2 + x * 0.05) * 2.5;
        ctx.moveTo(x, yy);
        ctx.quadraticCurveTo(x + 7, yy - 4, x + 13, yy);
      }
      ctx.stroke();
    } else if (d.type === 'zone') {
      ctx.fillStyle = 'rgba(84,199,110,0.13)';
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.strokeStyle = 'rgba(110,230,140,0.75)';
      ctx.setLineDash([7, 6]);
      ctx.lineWidth = 2;
      ctx.strokeRect(d.x, d.y, d.w, d.h);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(150,240,170,0.9)';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.label, d.x + d.w / 2, d.y - 8);
    }
  }
}

function drawShadows(ctx, world) {
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  for (const b of world.bodies) {
    if (b.isStatic) continue;
    // The shadow lands on the highest static top below the body, else the floor.
    let surface = GROUND_Y;
    for (const s of world.bodies) {
      if (!s.isStatic || s.kind !== 'box' || s.label === 'floor') continue;
      const top = s.y - s.hh;
      if (top >= b.y - 4 && Math.abs(s.x - b.x) < s.hw + b.radius * 0.4 && top < surface) {
        surface = top;
      }
    }
    const height = Math.max(0, surface - b.y);
    const k = Math.max(0, 1 - height / 420);
    if (k <= 0.03) continue;
    ctx.globalAlpha = 0.30 * k;
    ctx.beginPath();
    ctx.ellipse(b.x, surface + 4, b.radius * (0.7 + 0.3 * k), 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawBody(ctx, body, time) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  const m = body.material;
  if (body.label === 'floor') {
    drawFloor(ctx, body);
  } else if (body.kind === 'box') {
    drawBox(ctx, body, m);
  } else {
    drawCircle(ctx, body, m, time);
  }
  ctx.restore();
  if (body.asleep && !body.isStatic) {
    ctx.fillStyle = 'rgba(200,220,255,0.5)';
    ctx.font = 'italic 700 12px system-ui, sans-serif';
    ctx.fillText('z', body.x + body.radius * 0.4, body.y - body.radius * 0.5);
  }
}

function drawFloor(ctx, body) {
  const w = body.hw * 2;
  const h = body.hh * 2;
  ctx.fillStyle = '#3a3f45';
  ctx.fillRect(-body.hw, -body.hh, w, h);
  ctx.fillStyle = '#596068';
  ctx.fillRect(-body.hw, -body.hh, w, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(-body.hw, -body.hh, w, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let x = -body.hw + 30; x < body.hw; x += 90) {
    ctx.beginPath();
    ctx.arc(x, 4, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBox(ctx, body, m) {
  const w = body.hw * 2;
  const h = body.hh * 2;
  if (body.isStatic) {
    ctx.fillStyle = '#6d6a63';
  } else {
    const grad = ctx.createLinearGradient(0, -body.hh, 0, body.hh);
    grad.addColorStop(0, m.light);
    grad.addColorStop(0.5, m.base);
    grad.addColorStop(1, m.dark);
    ctx.fillStyle = grad;
  }
  ctx.fillRect(-body.hw, -body.hh, w, h);
  const rng = makeRng(body.seed);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-body.hw, -body.hh, w, h);
  ctx.clip();
  if (body.isStatic) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.arc((rng() - 0.5) * w, (rng() - 0.5) * h, 1 + rng() * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.fillRect(-body.hw, -body.hh, w, 3);
  } else {
    drawTexture(ctx, body, rng, w, h);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.38)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-body.hw + 1, -body.hh + 1, w - 2, h - 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.13)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-body.hw + 3.5, -body.hh + 3.5, w - 7, h - 7);
}

function drawTexture(ctx, body, rng, w, h) {
  const key = materialKeyOf(body);
  if (key === 'wood') {
    ctx.strokeStyle = 'rgba(90,55,20,0.35)';
    ctx.lineWidth = 1.4;
    const lines = Math.max(2, Math.floor(h / 11));
    for (let i = 0; i < lines; i++) {
      const yy = -h / 2 + ((i + 0.5) * h) / lines + (rng() - 0.5) * 3;
      ctx.beginPath();
      ctx.moveTo(-w / 2, yy);
      for (let x = -w / 2; x <= w / 2; x += 16) {
        ctx.lineTo(x, yy + Math.sin(x * 0.05 + body.seed + i) * 1.6);
      }
      ctx.stroke();
    }
    if (body.label === 'crate') {
      ctx.strokeStyle = 'rgba(70,42,16,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 3, -h / 2 + 3);
      ctx.lineTo(w / 2 - 3, h / 2 - 3);
      ctx.moveTo(w / 2 - 3, -h / 2 + 3);
      ctx.lineTo(-w / 2 + 3, h / 2 - 3);
      ctx.stroke();
    }
  } else if (key === 'steel') {
    ctx.fillStyle = 'rgba(30,36,44,0.55)';
    for (const [rx, ry] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.arc(rx * (w / 2 - 6), ry * (h / 2 - 6), 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (key === 'stone') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.arc((rng() - 0.5) * w, (rng() - 0.5) * h, 1 + rng() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (key === 'ice') {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-w * 0.28, h / 2 - 3);
    ctx.lineTo(-w * 0.05, -h / 2 + 3);
    ctx.moveTo(w * 0.08, h / 2 - 3);
    ctx.lineTo(w * 0.3, -h / 2 + 3);
    ctx.stroke();
  } else if (key === 'rubber') {
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.fillRect(-w / 2, -h / 2, w, 4);
  }
}

function materialKeyOf(body) {
  // Materials are compared by their base colour, which is unique per kind.
  const base = body.material.base;
  if (base === '#b57e46') return 'wood';
  if (base === '#9aa7b4') return 'steel';
  if (base === '#83807a') return 'stone';
  if (base === '#aedcf0') return 'ice';
  return 'rubber';
}

function drawCircle(ctx, body, m, time) {
  const r = body.r;
  if (body.label === 'wheel') {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#26292d';
    ctx.fill();
    ctx.strokeStyle = '#101215';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = '#8b96a3';
    ctx.fill();
    ctx.strokeStyle = '#4a545f';
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = '#39424c';
    ctx.fill();
    return;
  }
  if (body.label === 'bomb') {
    const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.2, 0, 0, r * 1.05);
    grad.addColorStop(0, '#5a626c');
    grad.addColorStop(0.55, '#2c3138');
    grad.addColorStop(1, '#14171b');
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.fillStyle = '#c33';
    ctx.fillRect(-r, -3, r * 2, 6);
    ctx.strokeStyle = '#0c0e10';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Fuse with a flickering spark.
    ctx.strokeStyle = '#8a6f3c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(4, -r - 7, 9, -r - 8);
    ctx.stroke();
    const flicker = 0.55 + Math.sin(time * 31 + body.seed) * 0.45;
    ctx.beginPath();
    ctx.arc(9, -r - 8, 3.2 * flicker + 1, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,190,70,${0.65 + flicker * 0.35})`;
    ctx.fill();
    return;
  }
  const grad = ctx.createRadialGradient(-r * 0.38, -r * 0.42, r * 0.15, 0, 0, r * 1.1);
  grad.addColorStop(0, m.light);
  grad.addColorStop(0.6, m.base);
  grad.addColorStop(1, m.dark);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (body.label === 'target-ball' || body.label === 'prize-ball') {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (materialKeyOf(body) === 'steel') {
    ctx.fillStyle = 'rgba(30,36,44,0.5)';
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawJoints(ctx, world) {
  for (const joint of world.joints) {
    const pa = joint.anchorA();
    const pb = joint.anchorB();
    if (joint.restLength !== undefined) {
      // Spring: a zigzag coil between the anchors.
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;
      const coils = 7;
      ctx.strokeStyle = '#d8b25c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      for (let i = 1; i < coils; i++) {
        const t = i / coils;
        const off = (i % 2 === 0 ? -1 : 1) * 6;
        ctx.lineTo(pa.x + dx * t + nx * off, pa.y + dy * t + ny * off);
      }
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#e8edf2';
      ctx.strokeStyle = '#39424c';
      ctx.lineWidth = 1.6;
      for (const p of [pa, pb]) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(pa.x, pa.y, 1.7, 0, Math.PI * 2);
      ctx.fillStyle = '#39424c';
      ctx.fill();
    }
  }
}

function drawInputPreview(ctx, game) {
  const view = game.inputView;
  if (!view) return;
  if (view.plankPreview) {
    const { x1, y1, x2, y2 } = view.plankPreview;
    ctx.strokeStyle = 'rgba(120,220,255,0.85)';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
  if (view.linkMarker) {
    const { x, y } = view.linkMarker;
    ctx.strokeStyle = 'rgba(255,210,90,0.95)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y, 10 + Math.sin(game.time * 6) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (view.hoverBody) {
    const b = view.hoverBody;
    ctx.strokeStyle = 'rgba(140,220,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
  }
}
