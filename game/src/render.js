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
  drawWorkshop(ctx, time);
}

// The workshop itself, painted as layered silhouettes behind the action so
// no part of the frame is ever empty wall: a moonlit window, a pegboard of
// hanging tools, stocked shelves, a wall clock, and two pendant lamps whose
// warm cones are the light the scene is built under. Everything sits in
// desaturated blue-grey, a step darker than the parts, so the builds in
// front keep the eye while the room reads as a real place.
function drawWorkshop(ctx, time) {
  const ink = 'rgba(8,12,17,0.62)';
  const inkSoft = 'rgba(10,15,21,0.45)';
  const edge = 'rgba(170,200,230,0.07)';

  // Ceiling beam and the skirting shadow where wall meets floor.
  ctx.fillStyle = 'rgba(6,9,13,0.85)';
  ctx.fillRect(-24, -24, VIEW_W + 48, 30);
  ctx.fillStyle = 'rgba(190,215,240,0.05)';
  ctx.fillRect(-24, 6, VIEW_W + 48, 2);
  const skirt = ctx.createLinearGradient(0, 600, 0, GROUND_Y);
  skirt.addColorStop(0, 'rgba(0,0,0,0)');
  skirt.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = skirt;
  ctx.fillRect(-24, 600, VIEW_W + 48, GROUND_Y - 600);

  // Window, upper left: four panes of cold moonlight.
  const wx = 128;
  const wy = 58;
  const ww = 196;
  const wh = 148;
  const moon = ctx.createLinearGradient(wx, wy, wx, wy + wh);
  moon.addColorStop(0, 'rgba(120,165,215,0.20)');
  moon.addColorStop(1, 'rgba(70,100,140,0.10)');
  ctx.fillStyle = moon;
  ctx.fillRect(wx, wy, ww, wh);
  ctx.fillStyle = 'rgba(225,238,250,0.75)';
  ctx.beginPath();
  ctx.arc(wx + ww - 42, wy + 36, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(6,9,13,0.9)';
  ctx.lineWidth = 9;
  ctx.strokeRect(wx, wy, ww, wh);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy);
  ctx.lineTo(wx + ww / 2, wy + wh);
  ctx.moveTo(wx, wy + wh / 2);
  ctx.lineTo(wx + ww, wy + wh / 2);
  ctx.stroke();
  const spill = ctx.createRadialGradient(wx + ww / 2, wy + wh, 10, wx + ww / 2, wy + wh, 300);
  spill.addColorStop(0, 'rgba(120,165,215,0.07)');
  spill.addColorStop(1, 'rgba(120,165,215,0)');
  ctx.fillStyle = spill;
  ctx.fillRect(wx - 90, wy, ww + 180, 320);

  // Pegboard with hanging tool silhouettes, upper middle.
  const px = 428;
  const py = 62;
  const pw = 300;
  const ph = 128;
  ctx.fillStyle = inkSoft;
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);
  ctx.fillStyle = 'rgba(190,215,240,0.05)';
  for (let x = px + 12; x < px + pw; x += 18) {
    for (let y = py + 12; y < py + ph; y += 18) {
      ctx.beginPath();
      ctx.arc(x, y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = ink;
  // Saw: a long blade with a handle, hanging at the left of the board.
  ctx.beginPath();
  ctx.moveTo(px + 26, py + 34);
  ctx.lineTo(px + 118, py + 34);
  ctx.lineTo(px + 108, py + 58);
  ctx.lineTo(px + 26, py + 52);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(px + 112, py + 26, 20, 26);
  // Hammer: head and handle in the middle.
  ctx.fillRect(px + 168, py + 24, 40, 15);
  ctx.fillRect(px + 183, py + 24, 9, 62);
  // Wrench: a bar with an open jaw, at the right.
  ctx.save();
  ctx.translate(px + 252, py + 30);
  ctx.rotate(0.5);
  ctx.fillRect(-4, 0, 8, 58);
  ctx.beginPath();
  ctx.arc(0, -4, 11, 0.7, Math.PI * 2 - 0.7);
  ctx.lineTo(0, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // A coiled rope or cable loop under the board.
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(px + 70, py + ph + 26, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px + 70, py + ph + 26, 8, 0, Math.PI * 2);
  ctx.stroke();

  // Wall clock, upper right of the pegboard.
  ctx.beginPath();
  ctx.arc(806, 108, 27, 0, Math.PI * 2);  ctx.fillStyle = 'rgba(16,22,29,0.8)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(190,215,240,0.16)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(220,232,245,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(806, 108);
  ctx.lineTo(806, 90);
  ctx.moveTo(806, 108);
  ctx.lineTo(819, 114);
  ctx.stroke();

  // The shop's name stencilled big on the back wall, paint worn to a
  // ghost — it fills the middle distance behind the builds.
  ctx.save();
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(190,215,240,0.05)';
  ctx.fillText('TOPPLE LAB', 640, 268);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(190,215,240,0.045)';
  ctx.fillText('· EST · 2026 · PHYSICS WORKSHOP ·', 640, 294);
  ctx.restore();

  // Chain hoist hanging from the ceiling beam, centre frame: a run of
  // links, a block, and an open hook, swaying almost imperceptibly.
  const hx = 596 + Math.sin(time * 0.6) * 2.5;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(596, 4);
  ctx.lineTo(hx, 96);
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.fillRect(hx - 11, 96, 22, 30);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(hx, 140, 11, Math.PI * 0.4, Math.PI * 1.9);
  ctx.stroke();

  // Shelves on the right wall, stocked with crates, jars and bottles.
  const shelf = (y, items) => {
    ctx.fillStyle = 'rgba(14,19,25,0.9)';
    ctx.fillRect(928, y, 322, 9);
    ctx.fillStyle = 'rgba(190,215,240,0.06)';
    ctx.fillRect(928, y, 322, 2);
    ctx.fillStyle = ink;
    for (const [ix, iw, ih, kind] of items) {
      const bx = 928 + ix;
      if (kind === 'crate') {
        ctx.fillRect(bx, y - ih, iw, ih);
        ctx.strokeStyle = 'rgba(190,215,240,0.08)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx + 3, y - ih + 3);
        ctx.lineTo(bx + iw - 3, y - 3);
        ctx.moveTo(bx + iw - 3, y - ih + 3);
        ctx.lineTo(bx + 3, y - 3);
        ctx.stroke();
        ctx.fillStyle = ink;
      } else if (kind === 'jar') {
        ctx.beginPath();
        ctx.arc(bx + iw / 2, y - ih / 2, iw / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Bottle: shoulders and a neck.
        ctx.beginPath();
        ctx.moveTo(bx, y);
        ctx.lineTo(bx, y - ih * 0.55);
        ctx.lineTo(bx + iw * 0.32, y - ih * 0.8);
        ctx.lineTo(bx + iw * 0.32, y - ih);
        ctx.lineTo(bx + iw * 0.68, y - ih);
        ctx.lineTo(bx + iw * 0.68, y - ih * 0.8);
        ctx.lineTo(bx + iw, y - ih * 0.55);
        ctx.lineTo(bx + iw, y);
        ctx.closePath();
        ctx.fill();
      }
    }
  };
  shelf(238, [[8, 52, 40, 'crate'], [70, 26, 44, 'bottle'], [106, 30, 30, 'jar'], [146, 64, 34, 'crate'], [222, 24, 50, 'bottle'], [256, 34, 34, 'jar']]);
  shelf(392, [[16, 70, 42, 'crate'], [98, 28, 28, 'jar'], [136, 24, 46, 'bottle'], [172, 52, 36, 'crate'], [238, 30, 30, 'jar'], [278, 36, 40, 'bottle']]);
  // A leaning plank and a stacked pair of crates under the lower shelf.
  ctx.fillStyle = inkSoft;
  ctx.save();
  ctx.translate(1206, 470);
  ctx.rotate(0.16);
  ctx.fillRect(-7, -120, 14, 120);
  ctx.restore();
  ctx.fillStyle = ink;
  ctx.fillRect(952, 470 - 44, 46, 44);
  ctx.fillRect(958, 470 - 84, 40, 40);

  // Pendant lamps: cords from the beam, shades, warm cones of light.
  for (const lx of [300, 1010]) {
    ctx.strokeStyle = 'rgba(6,9,13,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lx, 4);
    ctx.lineTo(lx, 44);
    ctx.stroke();
    ctx.fillStyle = 'rgba(10,14,19,0.95)';
    ctx.beginPath();
    ctx.moveTo(lx - 26, 74);
    ctx.lineTo(lx + 26, 74);
    ctx.lineTo(lx + 11, 44);
    ctx.lineTo(lx - 11, 44);
    ctx.closePath();
    ctx.fill();
    const flicker = 0.92 + Math.sin(time * 7 + lx) * 0.08;
    const cone = ctx.createRadialGradient(lx, 78, 6, lx, 78, 300);
    cone.addColorStop(0, `rgba(255,205,130,${0.15 * flicker})`);
    cone.addColorStop(1, 'rgba(255,205,130,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx - 12, 74);
    ctx.lineTo(lx + 12, 74);
    ctx.lineTo(lx + 150, 400);
    ctx.lineTo(lx - 150, 400);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(lx, 76, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,220,160,${0.85 * flicker})`;
    ctx.fill();
  }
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
  // A worn hazard stripe runs along the bench edge, chipped dark yellow.
  ctx.save();
  ctx.beginPath();
  ctx.rect(-body.hw, -body.hh + 13, w, 7);
  ctx.clip();
  for (let x = -body.hw - 14; x < body.hw; x += 28) {
    ctx.fillStyle = (Math.round((x + body.hw) / 28) % 2 === 0)
      ? 'rgba(214,164,52,0.34)'
      : 'rgba(12,13,15,0.42)';
    ctx.beginPath();
    ctx.moveTo(x, -body.hh + 20);
    ctx.lineTo(x + 10, -body.hh + 13);
    ctx.lineTo(x + 24, -body.hh + 13);
    ctx.lineTo(x + 14, -body.hh + 20);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Bench planks: seams across the front face, bolts along the top edge,
  // and scuffs where a thousand builds have been dragged across it.
  ctx.strokeStyle = 'rgba(0,0,0,0.30)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = -body.hw + 128; x < body.hw; x += 128) {
    ctx.moveTo(x, -body.hh + 22);
    ctx.lineTo(x, body.hh);
  }
  ctx.stroke();
  const scuff = makeRng(4242);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 22; i++) {
    const sx = (scuff() - 0.5) * w;
    const sy = -body.hh + 26 + scuff() * (h - 30);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 14 + scuff() * 42, sy + (scuff() - 0.5) * 3);
    ctx.stroke();
  }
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
    // Big masonry: a vertical shade so the block has weight, quarry seams
    // across it, soft blotches and speckle, and a worn light edge on top.
    const shade = ctx.createLinearGradient(0, -body.hh, 0, body.hh);
    shade.addColorStop(0, 'rgba(255,255,255,0.07)');
    shade.addColorStop(0.55, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = shade;
    ctx.fillRect(-body.hw, -body.hh, w, h);
    ctx.strokeStyle = 'rgba(0,0,0,0.20)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let y = -body.hh + 52; y < body.hh - 8; y += 52) {
      ctx.moveTo(-body.hw, y + (rng() - 0.5) * 4);
      ctx.lineTo(body.hw, y + (rng() - 0.5) * 4);
    }
    for (let x = -body.hw + 84; x < body.hw - 8; x += 84) {
      ctx.moveTo(x + (rng() - 0.5) * 4, -body.hh);
      ctx.lineTo(x + (rng() - 0.5) * 4, body.hh);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.ellipse((rng() - 0.5) * w * 0.9, (rng() - 0.5) * h * 0.9, 22 + rng() * 46, 12 + rng() * 26, rng() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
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
  if (body.label === 'crate' && !body.isStatic) {
    // Iron corner brackets: the detail that makes a crate read as built,
    // not drawn. Four L-brackets with a bolt each.
    ctx.strokeStyle = 'rgba(24,27,31,0.6)';
    ctx.lineWidth = 3.4;
    const ix = body.hw - 8;
    const iy = body.hh - 8;
    ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.moveTo(sx * ix - sx * 9, sy * iy);
      ctx.lineTo(sx * ix, sy * iy);
      ctx.lineTo(sx * ix, sy * iy - sy * 9);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(15,17,20,0.65)';
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.arc(sx * (ix - 1.5), sy * (iy - 1.5), 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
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
    // Brushed-metal streaks running the length of the part, then rivets.
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1.2;
    const streaks = Math.max(2, Math.floor(h / 9));
    for (let i = 0; i < streaks; i++) {
      const yy = -h / 2 + ((i + 0.5) * h) / streaks + (rng() - 0.5) * 2;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 2, yy);
      ctx.lineTo(w / 2 - 2, yy + (rng() - 0.5) * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(20,26,33,0.35)';
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0);
    ctx.lineTo(w / 2, 0);
    ctx.stroke();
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
