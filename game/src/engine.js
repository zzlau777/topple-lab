// Topple Lab's physics core: rigid bodies (boxes and circles), an impulse
// solver with friction and restitution, pin and spring joints, a mouse drag
// constraint, explosions and sleeping. Plain impulse dynamics in the
// Box2D-lite style: contacts are found geometrically, then solved with
// sequential impulses and a Baumgarte position bias over several iterations,
// which is what lets towers stack, bridges sag and cars roll.

export class Body {
  constructor(options) {
    this.kind = options.kind; // 'box' | 'circle'
    this.x = options.x;
    this.y = options.y;
    this.angle = options.angle ?? 0;
    this.hw = options.hw ?? 0; // box half width
    this.hh = options.hh ?? 0; // box half height
    this.r = options.r ?? 0; // circle radius
    this.vx = 0;
    this.vy = 0;
    this.va = 0; // angular velocity
    this.material = options.material;
    this.isStatic = options.isStatic ?? false;
    this.label = options.label ?? '';
    this.seed = options.seed ?? 1; // per-body random seed for grain/speckle
    this.dead = false;
    this.asleep = false;
    this.sleepTimer = 0;
    this.bomb = options.bomb ?? false;
    this.motorWheel = false;
    const area = this.kind === 'circle' ? Math.PI * this.r * this.r : 4 * this.hw * this.hh;
    this.mass = this.isStatic ? Infinity : Math.max(0.2, (this.material.density * area) / 100);
    this.invMass = this.isStatic ? 0 : 1 / this.mass;
    const inertia = this.kind === 'circle'
      ? 0.5 * this.mass * this.r * this.r
      : (this.mass * ((2 * this.hw) ** 2 + (2 * this.hh) ** 2)) / 12;
    this.inertia = inertia;
    this.invI = this.isStatic ? 0 : 1 / inertia;
    this.radius = this.kind === 'circle' ? this.r : Math.hypot(this.hw, this.hh);
  }

  cos() { return Math.cos(this.angle); }
  sin() { return Math.sin(this.angle); }

  /** Local point -> world point. */
  toWorld(lx, ly) {
    const c = this.cos();
    const s = this.sin();
    return { x: this.x + lx * c - ly * s, y: this.y + lx * s + ly * c };
  }

  /** World point -> local point. */
  toLocal(wx, wy) {
    const c = this.cos();
    const s = this.sin();
    const dx = wx - this.x;
    const dy = wy - this.y;
    return { x: dx * c + dy * s, y: -dx * s + dy * c };
  }

  velocityAt(px, py) {
    const rx = px - this.x;
    const ry = py - this.y;
    return { x: this.vx - this.va * ry, y: this.vy + this.va * rx };
  }

  applyImpulse(ix, iy, px, py) {
    this.vx += ix * this.invMass;
    this.vy += iy * this.invMass;
    this.va += this.invI * ((px - this.x) * iy - (py - this.y) * ix);
    if (ix !== 0 || iy !== 0) this.wake();
  }

  wake() {
    this.asleep = false;
    this.sleepTimer = 0;
  }

  containsPoint(wx, wy) {
    const p = this.toLocal(wx, wy);
    if (this.kind === 'circle') return p.x * p.x + p.y * p.y <= this.r * this.r;
    return Math.abs(p.x) <= this.hw && Math.abs(p.y) <= this.hh;
  }

  aabb() {
    if (this.kind === 'circle') {
      return { l: this.x - this.r, t: this.y - this.r, r: this.x + this.r, b: this.y + this.r };
    }
    const c = Math.abs(this.cos());
    const s = Math.abs(this.sin());
    const ex = this.hw * c + this.hh * s;
    const ey = this.hw * s + this.hh * c;
    return { l: this.x - ex, t: this.y - ey, r: this.x + ex, b: this.y + ey };
  }
}

function cross(rx, ry, fx, fy) {
  return rx * fy - ry * fx;
}

// ---------------------------------------------------------------------------
// Contact generation. Each contact: point, normal (from a to b), penetration.
// ---------------------------------------------------------------------------

function circleCircle(a, b, out) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rr = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr) return;
  const d = Math.sqrt(d2) || 0.0001;
  const nx = dx / d;
  const ny = dy / d;
  out.push({
    a, b,
    px: a.x + nx * (a.r - (rr - d) / 2),
    py: a.y + ny * (a.r - (rr - d) / 2),
    nx, ny, pen: rr - d,
  });
}

function circleBox(circle, box, out, flip) {
  const local = box.toLocal(circle.x, circle.y);
  const cx = Math.max(-box.hw, Math.min(box.hw, local.x));
  const cy = Math.max(-box.hh, Math.min(box.hh, local.y));
  let nx;
  let ny;
  let pen;
  let pointLocal;
  if (cx === local.x && cy === local.y) {
    // Circle centre inside the box: push out along the nearest face.
    const dxl = box.hw - Math.abs(local.x);
    const dyl = box.hh - Math.abs(local.y);
    if (dxl < dyl) {
      nx = local.x >= 0 ? 1 : -1;
      ny = 0;
      pen = circle.r + dxl;
      pointLocal = { x: nx * box.hw, y: local.y };
    } else {
      nx = 0;
      ny = local.y >= 0 ? 1 : -1;
      pen = circle.r + dyl;
      pointLocal = { x: local.x, y: ny * box.hh };
    }
    const nWorld = box.toWorld(nx, ny);
    const origin = box.toWorld(0, 0);
    let wnx = nWorld.x - origin.x;
    let wny = nWorld.y - origin.y;
    const pWorld = box.toWorld(pointLocal.x, pointLocal.y);
    if (flip) { wnx = -wnx; wny = -wny; }
    out.push({ a: flip ? box : circle, b: flip ? circle : box, px: pWorld.x, py: pWorld.y, nx: wnx, ny: wny, pen });
    return;
  }
  const dx = local.x - cx;
  const dy = local.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= circle.r * circle.r) return;
  const d = Math.sqrt(d2) || 0.0001;
  const nlx = dx / d;
  const nly = dy / d;
  const pWorld = box.toWorld(cx, cy);
  const nOrigin = box.toWorld(0, 0);
  const nTip = box.toWorld(nlx, nly);
  let wnx = nTip.x - nOrigin.x;
  let wny = nTip.y - nOrigin.y;
  // Normal must point from a to b for the solver; circleBox is called with
  // (circle, box): the geometric normal points box -> circle.
  if (!flip) { wnx = -wnx; wny = -wny; }
  out.push({
    a: flip ? box : circle,
    b: flip ? circle : box,
    px: pWorld.x, py: pWorld.y, nx: wnx, ny: wny, pen: circle.r - d,
  });
}

function boxVertices(body) {
  return [
    body.toWorld(-body.hw, -body.hh),
    body.toWorld(body.hw, -body.hh),
    body.toWorld(body.hw, body.hh),
    body.toWorld(-body.hw, body.hh),
  ];
}

/** The two vertices of the box face whose outward normal is (nx, ny). */
function boxFace(body, nx, ny) {
  const c = body.cos();
  const s = body.sin();
  // Local axes in world space.
  const ux = { x: c, y: s };
  const uy = { x: -s, y: c };
  const du = nx * ux.x + ny * ux.y;
  const dv = nx * uy.x + ny * uy.y;
  if (Math.abs(du) >= Math.abs(dv)) {
    const sign = du >= 0 ? 1 : -1;
    const cxp = body.x + ux.x * body.hw * sign;
    const cyp = body.y + ux.y * body.hw * sign;
    return [
      { x: cxp - uy.x * body.hh, y: cyp - uy.y * body.hh },
      { x: cxp + uy.x * body.hh, y: cyp + uy.y * body.hh },
    ];
  }
  const sign = dv >= 0 ? 1 : -1;
  const cxp = body.x + uy.x * body.hh * sign;
  const cyp = body.y + uy.y * body.hh * sign;
  return [
    { x: cxp - ux.x * body.hw, y: cyp - ux.y * body.hw },
    { x: cxp + ux.x * body.hw, y: cyp + ux.y * body.hw },
  ];
}

/** Clip a segment to the half-plane dot(n, p) <= offset; returns kept points. */
function clipSegment(p1, p2, nx, ny, offset) {
  const d1 = nx * p1.x + ny * p1.y - offset;
  const d2 = nx * p2.x + ny * p2.y - offset;
  const out = [];
  if (d1 <= 0) out.push(p1);
  if (d2 <= 0) out.push(p2);
  if (d1 * d2 < 0) {
    const t = d1 / (d1 - d2);
    out.push({ x: p1.x + (p2.x - p1.x) * t, y: p1.y + (p2.y - p1.y) * t });
  }
  return out;
}

function boxBox(a, b, out) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const axes = [];
  for (const body of [a, b]) {
    const c = body.cos();
    const s = body.sin();
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  let bestPen = Infinity;
  let bestAxis = null;
  let bestFromA = true;
  for (let i = 0; i < 4; i++) {
    const axis = axes[i];
    const ra = a.hw * Math.abs(axis.x * a.cos() + axis.y * a.sin()) + a.hh * Math.abs(axis.x * -a.sin() + axis.y * a.cos());
    const rb = b.hw * Math.abs(axis.x * b.cos() + axis.y * b.sin()) + b.hh * Math.abs(axis.x * -b.sin() + axis.y * b.cos());
    const dist = Math.abs(dx * axis.x + dy * axis.y);
    const pen = ra + rb - dist;
    if (pen < 0) return;
    if (pen < bestPen) {
      bestPen = pen;
      bestFromA = i < 2;
      const sign = dx * axis.x + dy * axis.y >= 0 ? 1 : -1;
      bestAxis = { x: axis.x * sign, y: axis.y * sign };
    }
  }
  const ref = bestFromA ? a : b;
  const inc = bestFromA ? b : a;
  const n = bestFromA ? bestAxis : { x: -bestAxis.x, y: -bestAxis.y }; // ref -> inc
  const refFace = boxFace(ref, n.x, n.y);
  const incFace = boxFace(inc, -n.x, -n.y);
  // Clip the incident face by the reference face's side planes.
  const tx = refFace[1].x - refFace[0].x;
  const ty = refFace[1].y - refFace[0].y;
  const tl = Math.hypot(tx, ty) || 1;
  const tnx = tx / tl;
  const tny = ty / tl;
  let pts = clipSegment(incFace[0], incFace[1], -tnx, -tny, -(tnx * refFace[0].x + tny * refFace[0].y));
  if (pts.length === 0) return;
  pts = clipSegment(pts[0], pts[pts.length - 1], tnx, tny, tnx * refFace[1].x + tny * refFace[1].y);
  // A clipped point behind the reference face plane is a contact; how far
  // behind it sits is the penetration the solver pushes apart.
  const frontOffset = n.x * refFace[0].x + n.y * refFace[0].y;
  for (const p of pts) {
    const sep = n.x * p.x + n.y * p.y - frontOffset;
    if (sep <= 0) {
      out.push({ a, b, px: p.x, py: p.y, nx: bestAxis.x, ny: bestAxis.y, pen: Math.max(0.05, -sep) });
    }
  }
}

export function collide(a, b, out) {
  if (a.kind === 'circle' && b.kind === 'circle') circleCircle(a, b, out);
  else if (a.kind === 'circle' && b.kind === 'box') circleBox(a, b, out, false);
  else if (a.kind === 'box' && b.kind === 'circle') circleBox(b, a, out, true);
  else boxBox(a, b, out);
}

// ---------------------------------------------------------------------------
// Joints
// ---------------------------------------------------------------------------

export class PinJoint {
  constructor(a, b, worldX, worldY, options = {}) {
    this.a = a;
    this.b = b; // may be null: pinned to the world at (worldX, worldY)
    this.localA = a.toLocal(worldX, worldY);
    this.localB = b ? b.toLocal(worldX, worldY) : { x: worldX, y: worldY };
    this.breakStretch = options.breakStretch ?? Infinity;
    this.broken = false;
    this.motorSpeed = options.motorSpeed ?? 0; // rad/s the joint drives body a
    this.motorImpulseMax = options.motorImpulseMax ?? 0;
  }

  anchorA() {
    return this.a.toWorld(this.localA.x, this.localA.y);
  }

  anchorB() {
    return this.b ? this.b.toWorld(this.localB.x, this.localB.y) : { x: this.localB.x, y: this.localB.y };
  }

  solve(dt) {
    const pa = this.anchorA();
    const pb = this.anchorB();
    const ex = pb.x - pa.x;
    const ey = pb.y - pa.y;
    const err = Math.hypot(ex, ey);
    if (err > this.breakStretch) {
      this.broken = true;
      return;
    }
    // Solve each axis as a point-to-point constraint with a position bias.
    for (const axis of [{ x: 1, y: 0 }, { x: 0, y: 1 }]) {
      const va = this.a.velocityAt(pa.x, pa.y);
      const vb = this.b ? this.b.velocityAt(pb.x, pb.y) : { x: 0, y: 0 };
      const rvx = vb.x - va.x;
      const rvy = vb.y - va.y;
      const velAlong = rvx * axis.x + rvy * axis.y;
      const errAlong = ex * axis.x + ey * axis.y;
      // The anchors must approach, not separate: the bias velocity points
      // against the error (unlike a contact's separating bias).
      const bias = Math.max(-300, Math.min(300, (errAlong / dt) * 0.25));
      const ra = { x: pa.x - this.a.x, y: pa.y - this.a.y };
      const rb = this.b ? { x: pb.x - this.b.x, y: pb.y - this.b.y } : { x: 0, y: 0 };
      let k = this.a.invMass + (this.b ? this.b.invMass : 0);
      k += this.a.invI * cross(ra.x, ra.y, axis.x, axis.y) ** 2;
      if (this.b) k += this.b.invI * cross(rb.x, rb.y, axis.x, axis.y) ** 2;
      if (k <= 0) continue;
      const lambda = -(velAlong + bias) / k * 0.9;
      this.a.applyImpulse(-axis.x * lambda, -axis.y * lambda, pa.x, pa.y);
      if (this.b) this.b.applyImpulse(axis.x * lambda, axis.y * lambda, pb.x, pb.y);
    }
    // Motor: drive body a's spin toward motorSpeed (wheels of the car).
    if (this.motorSpeed !== 0 && this.motorImpulseMax > 0) {
      const want = (this.motorSpeed - this.a.va) * this.a.inertia;
      const j = Math.max(-this.motorImpulseMax, Math.min(this.motorImpulseMax, want));
      this.a.va += j * this.a.invI;
      if (this.b) this.b.va -= j * this.b.invI * 0.6;
      this.a.wake();
    }
  }
}

export class SpringJoint {
  constructor(a, b, worldX1, worldY1, worldX2, worldY2, options = {}) {
    this.a = a;
    this.b = b;
    this.localA = a.toLocal(worldX1, worldY1);
    this.localB = b.toLocal(worldX2, worldY2);
    const dx = worldX2 - worldX1;
    const dy = worldY2 - worldY1;
    this.restLength = options.restLength ?? Math.hypot(dx, dy);
    this.stiffness = options.stiffness ?? 0.08;
    this.damping = options.damping ?? 0.08;
    this.broken = false;
  }

  anchorA() {
    return this.a.toWorld(this.localA.x, this.localA.y);
  }

  anchorB() {
    return this.b.toWorld(this.localB.x, this.localB.y);
  }

  solve() {
    const pa = this.anchorA();
    const pb = this.anchorB();
    let dx = pb.x - pa.x;
    let dy = pb.y - pa.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    dx /= dist;
    dy /= dist;
    const va = this.a.velocityAt(pa.x, pa.y);
    const vb = this.b.velocityAt(pb.x, pb.y);
    const vn = (vb.x - va.x) * dx + (vb.y - va.y) * dy;
    const stretch = dist - this.restLength;
    const ra = { x: pa.x - this.a.x, y: pa.y - this.a.y };
    const rb = { x: pb.x - this.b.x, y: pb.y - this.b.y };
    let k = this.a.invMass + this.b.invMass;
    k += this.a.invI * cross(ra.x, ra.y, dx, dy) ** 2;
    k += this.b.invI * cross(rb.x, rb.y, dx, dy) ** 2;
    if (k <= 0) return;
    const lambda = -(vn * this.damping + stretch * this.stiffness * 60) / k * 0.016;
    this.a.applyImpulse(-dx * lambda, -dy * lambda, pa.x, pa.y);
    this.b.applyImpulse(dx * lambda, dy * lambda, pb.x, pb.y);
  }
}

/** A stiff spring from the mouse to the grabbed point of a body. */
export class MouseDrag {
  constructor(body, worldX, worldY) {
    this.body = body;
    this.isMouseDrag = true;
    this.local = body.toLocal(worldX, worldY);
    this.tx = worldX;
    this.ty = worldY;
    this.maxForce = 90000;
  }

  // The renderer, the joint picker and the explosion solver all ask
  // every joint for its anchors; the drag answers with the grabbed
  // point on the body and the mouse target.
  anchorA() {
    return this.body.toWorld(this.local.x, this.local.y);
  }

  anchorB() {
    return { x: this.tx, y: this.ty };
  }

  solve(dt) {
    const p = this.body.toWorld(this.local.x, this.local.y);
    const v = this.body.velocityAt(p.x, p.y);
    const gain = 14;
    let ix = ((this.tx - p.x) * gain - v.x) * this.body.mass * 0.35;
    let iy = ((this.ty - p.y) * gain - v.y) * this.body.mass * 0.35;
    const mag = Math.hypot(ix, iy);
    const cap = this.maxForce * dt * 60;
    if (mag > cap) {
      ix = (ix / mag) * cap;
      iy = (iy / mag) * cap;
    }
    this.body.applyImpulse(ix * dt * 8, iy * dt * 8, p.x, p.y);
    this.body.va *= 0.92;
  }
}

// ---------------------------------------------------------------------------
// World
// ---------------------------------------------------------------------------

export class World {
  constructor() {
    this.bodies = [];
    this.joints = [];
    this.gravity = 1000;
    this.iterations = 10;
    this.onImpact = null; // (x, y, speed, a, b) => void, for dust and sound
    this.contactKeys = new Set();
  }

  addBody(body) {
    this.bodies.push(body);
    return body;
  }

  removeBody(body) {
    body.dead = true;
    this.joints = this.joints.filter((j) => {
      const keep = j.a !== body && j.b !== body;
      if (!keep) j.broken = true;
      return keep;
    });
    this.bodies = this.bodies.filter((b) => b !== body);
  }

  addJoint(joint) {
    this.joints.push(joint);
    return joint;
  }

  pickBody(x, y) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (!b.isStatic && b.containsPoint(x, y)) return b;
    }
    return null;
  }

  pickJoint(x, y, tolerance = 14) {
    for (const j of this.joints) {
      const pa = j.anchorA();
      const pb = j.anchorB();
      const mx = (pa.x + pb.x) / 2;
      const my = (pa.y + pb.y) / 2;
      if (Math.hypot(mx - x, my - y) <= tolerance) return j;
      if (Math.hypot(pa.x - x, pa.y - y) <= tolerance) return j;
    }
    return null;
  }

  applyExplosion(x, y, radius, power) {
    const broken = [];
    for (const body of this.bodies) {
      if (body.isStatic) continue;
      const dx = body.x - x;
      const dy = body.y - y;
      const dist = Math.hypot(dx, dy);
      const reach = radius + body.radius;
      if (dist > reach) continue;
      const falloff = Math.max(0, 1 - dist / reach);
      let nx = dx / (dist || 1);
      let ny = dy / (dist || 1);
      if (dist < 1) { nx = 0; ny = -1; }
      const impulse = power * falloff;
      body.wake();
      body.applyImpulse(nx * impulse, ny * impulse, body.x - ny * body.radius * 0.3, body.y + nx * body.radius * 0.3);
    }
    for (const joint of this.joints) {
      const pa = joint.anchorA();
      if (Math.hypot(pa.x - x, pa.y - y) < radius) {
        joint.broken = true;
        broken.push(joint);
      }
    }
    this.joints = this.joints.filter((j) => !j.broken);
    return broken;
  }

  step(dt) {
    const bodies = this.bodies;
    // Gravity and drag.
    for (const b of bodies) {
      if (b.isStatic || b.asleep) continue;
      b.vy += this.gravity * dt;
      b.vx *= 0.999;
      b.vy *= 0.999;
      b.va *= 0.998;
    }
    // Broad + narrow phase.
    const contacts = [];
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      const aa = a.aabb();
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (a.isStatic && b.isStatic) continue;
        if (a.asleep && b.asleep) continue;
        if (a.asleep && b.isStatic) continue;
        if (b.asleep && a.isStatic) continue;
        const bb = b.aabb();
        if (aa.r < bb.l - 1 || bb.r < aa.l - 1 || aa.b < bb.t - 1 || bb.b < aa.t - 1) continue;
        collide(a, b, contacts);
      }
    }
    // Pre-step: masses, bias, restitution, impact callbacks for fresh hits.
    const newKeys = new Set();
    for (const c of contacts) {
      const ra = { x: c.px - c.a.x, y: c.py - c.a.y };
      const rb = { x: c.px - c.b.x, y: c.py - c.b.y };
      c.ra = ra;
      c.rb = rb;
      const kn = c.a.invMass + c.b.invMass
        + c.a.invI * cross(ra.x, ra.y, c.nx, c.ny) ** 2
        + c.b.invI * cross(rb.x, rb.y, c.nx, c.ny) ** 2;
      c.massN = kn > 0 ? 1 / kn : 0;
      const tx = -c.ny;
      const ty = c.nx;
      const kt = c.a.invMass + c.b.invMass
        + c.a.invI * cross(ra.x, ra.y, tx, ty) ** 2
        + c.b.invI * cross(rb.x, rb.y, tx, ty) ** 2;
      c.massT = kt > 0 ? 1 / kt : 0;
      c.tx = tx;
      c.ty = ty;
      const va = c.a.velocityAt(c.px, c.py);
      const vb = c.b.velocityAt(c.px, c.py);
      const vn0 = (vb.x - va.x) * c.nx + (vb.y - va.y) * c.ny;
      c.vn0 = vn0;
      const posBias = Math.min(260, (0.22 / dt) * Math.max(0, c.pen - 0.5));
      const rest = Math.max(c.a.material.restitution, c.b.material.restitution);
      const restBias = vn0 < -90 ? -rest * vn0 : 0;
      c.bias = Math.max(posBias, restBias);
      c.mu = Math.sqrt(c.a.material.friction * c.b.material.friction);
      c.pn = 0;
      c.pt = 0;
      const key = `${c.a.seed}:${c.b.seed}:${Math.round(c.px / 24)}:${Math.round(c.py / 24)}`;
      newKeys.add(key);
      if (!this.contactKeys.has(key) && vn0 < -170 && this.onImpact) {
        this.onImpact(c.px, c.py, -vn0, c.a, c.b);
      }
      // A moving body wakes a sleeping partner it presses on.
      if (c.a.asleep && !c.b.asleep && (vn0 < -30 || c.pen > 2.5)) c.a.wake();
      if (c.b.asleep && !c.a.asleep && (vn0 < -30 || c.pen > 2.5)) c.b.wake();
    }
    this.contactKeys = newKeys;
    // Solve.
    for (let iter = 0; iter < this.iterations; iter++) {
      for (const joint of this.joints) joint.solve(dt);
      for (const c of contacts) {
        const va = c.a.velocityAt(c.px, c.py);
        const vb = c.b.velocityAt(c.px, c.py);
        const vn = (vb.x - va.x) * c.nx + (vb.y - va.y) * c.ny;
        let dPn = c.massN * (c.bias - vn);
        const pnBefore = c.pn;
        c.pn = Math.max(0, c.pn + dPn);
        dPn = c.pn - pnBefore;
        c.a.applyImpulse(-c.nx * dPn, -c.ny * dPn, c.px, c.py);
        c.b.applyImpulse(c.nx * dPn, c.ny * dPn, c.px, c.py);
        const va2 = c.a.velocityAt(c.px, c.py);
        const vb2 = c.b.velocityAt(c.px, c.py);
        const vt = (vb2.x - va2.x) * c.tx + (vb2.y - va2.y) * c.ty;
        let dPt = c.massT * (-vt);
        const maxFriction = c.mu * c.pn;
        const ptBefore = c.pt;
        c.pt = Math.max(-maxFriction, Math.min(maxFriction, c.pt + dPt));
        dPt = c.pt - ptBefore;
        c.a.applyImpulse(-c.tx * dPt, -c.ty * dPt, c.px, c.py);
        c.b.applyImpulse(c.tx * dPt, c.ty * dPt, c.px, c.py);
      }
    }
    // Integrate and sleep.
    for (const b of bodies) {
      if (b.isStatic || b.asleep) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.va * dt;
      const speed2 = b.vx * b.vx + b.vy * b.vy;
      if (speed2 < 30 && Math.abs(b.va) < 0.09) {
        b.sleepTimer += dt;
        if (b.sleepTimer > 0.55) {
          b.asleep = true;
          b.vx = 0;
          b.vy = 0;
          b.va = 0;
        }
      } else {
        b.sleepTimer = 0;
      }
      if (b.y > 2400 || b.x < -1600 || b.x > 3200) b.dead = true;
    }
    if (bodies.some((b) => b.dead)) {
      for (const b of bodies) if (b.dead) this.removeBody(b);
    }
    // Broken joints (over-stretched pins) leave the world.
    if (this.joints.some((j) => j.broken)) {
      for (const j of this.joints) {
        if (j.broken && this.onJointBreak) this.onJointBreak(j);
      }
      this.joints = this.joints.filter((j) => !j.broken);
    }
  }
}
