// Topple Lab: a physics sandbox workshop. Build with crates, planks, wheels
// and springs; pin a motorised car together; blow it all up with bombs;
// take on challenges. This file owns the game state — the world, the tools,
// the scenes and challenges, gravity and drive toggles, detonations — and
// the fixed-step loop that keeps the simulation steady. A #shot=<name>
// address stages a deterministic scene for the entry's screenshots.

import { World } from './engine.js';
import { ParticleSystem } from './particles.js';
import { SoundFX } from './sound.js';
import { buildWorkshop, makeBall, makeBomb, makeCrate, makePlank } from './parts.js';
import { SCENES, buildCar } from './scenes.js';
import { CHALLENGES } from './challenges.js';
import { attachInput } from './input.js';
import { buildUI } from './ui.js';
import { render, VIEW_W, VIEW_H } from './render.js';

const GRAVITIES = [
  { value: 1000, label: 'Earth' },
  { value: 300, label: 'Moon' },
  { value: 0, label: 'Zero-G' },
];

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.fx = new ParticleSystem();
    this.sound = new SoundFX();
    this.tool = 'drag';
    this.materialKey = 'wood';
    this.paused = false;
    this.slowmo = false;
    this.motorOn = true;
    this.gravityIndex = 0;
    this.time = 0;
    this.inputView = { plankPreview: null, linkMarker: null, hoverBody: null };
    this.activeDrag = null;
    this.driveJoints = [];
    this.challenge = null;
    this.hud = null;
    const shotParams = new URLSearchParams(location.hash.replace(/^#/, ''));
    this.shotMode = shotParams.get('shot');
    // Optional pre-roll override (#shot=blast&f=112) for tuning the exact
    // frozen frame while staging screenshots; absent, each scene uses its
    // tuned default below.
    this.shotFrames = Number(shotParams.get('f')) || null;
    this.shotFired = new Set();
    this.resetWorld();
    const start = SCENES[0];
    this.applyBuild(start.build(this.world));
  }

  resetWorld() {
    this.world = new World();
    this.world.gravity = GRAVITIES[this.gravityIndex].value;
    buildWorkshop(this.world);
    this.world.onImpact = (x, y, speed, a, b) => {
      this.fx.dust(x, y, speed);
      const ring = a.material.base === '#9aa7b4' || b.material.base === '#9aa7b4';
      if (ring && speed > 200) this.fx.sparks(x, y, speed);
      this.sound.thud(speed, ring);
    };
    this.world.onJointBreak = (joint) => {
      const p = joint.anchorA();
      this.fx.splinters(p.x, p.y, joint.a.material);
      this.sound.snap();
    };
    this.driveJoints = [];
    this.challenge = null;
  }

  applyBuild(handles) {
    if (handles && handles.car) {
      this.driveJoints = handles.car.joints;
    }
  }

  loadScene(id) {
    const scene = SCENES.find((s) => s.id === id) ?? SCENES[0];
    this.resetWorld();
    this.applyBuild(scene.build(this.world));
    this.setHint(`Scene loaded: ${scene.name}. Break it, improve it, blow it up.`);
    this.hideBanner();
  }

  loadChallenge(id) {
    const def = CHALLENGES.find((c) => c.id === id) ?? CHALLENGES[0];
    this.resetWorld();
    const state = def.setup(this.world);
    if (state.car) this.driveJoints = state.car.joints;
    this.challenge = { def, state, done: false };
    this.setHint(`★ ${def.name}: ${def.goal}`);
    this.hideBanner();
  }

  setHint(text) {
    if (this.hud) this.hud.hint.textContent = text;
  }

  hideBanner() {
    if (this.hud) this.hud.banner.classList.remove('show');
  }

  togglePause() {
    this.paused = !this.paused;
  }

  cycleGravity() {
    this.gravityIndex = (this.gravityIndex + 1) % GRAVITIES.length;
    this.world.gravity = GRAVITIES[this.gravityIndex].value;
    for (const b of this.world.bodies) b.wake();
    return GRAVITIES[this.gravityIndex].label;
  }

  toggleMotor() {
    this.motorOn = !this.motorOn;
  }

  clearDynamics() {
    for (const b of [...this.world.bodies]) {
      if (!b.isStatic) this.world.removeBody(b);
    }
    this.world.joints = [];
    this.driveJoints = [];
    this.challenge = null;
  }

  detonate(body) {
    if (!body || body.dead) return;
    const { x, y } = body;
    this.world.removeBody(body);
    this.fx.explosion(x, y);
    this.sound.explosion();
    this.world.applyExplosion(x, y, 205, 12500);
    // Chain reaction: nearby bombs go off a beat later.
    for (const other of [...this.world.bodies]) {
      if (other.bomb && Math.hypot(other.x - x, other.y - y) < 190) {
        setTimeout(() => this.detonate(other), 110);
      }
    }
  }

  detonateAll() {
    const bombs = this.world.bodies.filter((b) => b.bomb);
    bombs.forEach((bomb, i) => setTimeout(() => this.detonate(bomb), i * 90));
  }

  pollChallenge() {
    if (!this.challenge || this.challenge.done) return;
    const { def, state } = this.challenge;
    const result = def.check(this.world, state);
    if (this.hud) {
      this.hud.challenge.textContent = def.id === 'bridge'
        ? `★ ${def.name}: ${result.progress}% across`
        : def.id === 'highrise'
          ? `★ ${def.name}: ${result.progress}% of the way up`
          : `★ ${def.name}: ${result.progress}/${result.total}`;
    }
    if (result.done) {
      this.challenge.done = true;
      this.fx.confetti(640, 240);
      this.sound.success();
      if (this.hud) {
        this.hud.banner.querySelector('.banner-title').textContent = '★ Challenge complete!';
        this.hud.banner.querySelector('.banner-sub').textContent = `${def.name} — ${def.goal}. Try beating it with a wilder build.`;
        this.hud.banner.classList.add('show');
      }
    }
  }

  step(dt) {
    // Keep the mouse drag constraint registered with the solver.
    const joints = this.world.joints;
    if (this.activeDrag && !joints.includes(this.activeDrag)) joints.push(this.activeDrag);
    if (!this.activeDrag) {
      const idx = joints.findIndex((j) => j.isMouseDrag);
      if (idx >= 0) joints.splice(idx, 1);
    }
    for (const joint of this.driveJoints) {
      joint.motorSpeed = this.motorOn ? (joint.driveSpeed ?? 8.5) : 0;
    }
    if (!this.paused) {
      const sub = 2;
      const sdt = dt / sub;
      for (let i = 0; i < sub; i++) this.world.step(sdt);
      this.fx.update(dt);
      this.pollChallenge();
    }
    this.time += dt;
    if (this.hud) {
      const parts = this.world.bodies.filter((b) => !b.isStatic).length;
      this.hud.count.textContent = `${parts} parts`;
      if (!this.challenge) this.hud.challenge.textContent = '';
    }
  }

  runShotTimeline() {
    // Staged scenes for screenshots: deterministic builds plus one timed
    // action each, so the captured frame shows motion, not a still life.
    const t = this.time;
    const fire = (key, at, fn) => {
      if (t >= at && !this.shotFired.has(key)) {
        this.shotFired.add(key);
        fn();
      }
    };
    if (this.shotMode === 'collapse') {
      fire('boom', 1.05, () => {
        const bomb = this.world.bodies.find((b) => b.bomb);
        if (bomb) this.detonate(bomb);
      });
    }
    if (this.shotMode === 'blast') {
      // Two staged blasts a tenth of a second apart: the tower's heart
      // first, then the pyramid's base, so the frozen frame carries a
      // fireball on the right of frame and debris still rising on the left.
      fire('boomA', 1.58, () => {
        const bomb = this.world.bodies.find((b) => b.bomb && b.label === 'blast-a');
        if (bomb) this.detonate(bomb);
      });
      fire('boomB', 1.68, () => {
        const bomb = this.world.bodies.find((b) => b.bomb && b.label === 'blast-b');
        if (bomb) this.detonate(bomb);
      });
    }
    if (this.shotMode === 'megablast') {
      // Three staged blasts marching across the frame, timed so the
      // freeze lands while the last fireball is still alive: the
      // pyramid's base, the great tower's heart (two bombs — one at its
      // second level, one at its fifth, so the tower tears apart instead
      // of merely tipping), then the domino run's powder keg.
      fire('megaB', 1.60, () => {
        const bomb = this.world.bodies.find((b) => b.bomb && b.label === 'mega-b');
        if (bomb) this.detonate(bomb);
      });
      fire('megaA', 1.70, () => {
        for (const label of ['mega-a', 'mega-a2']) {
          const bomb = this.world.bodies.find((b) => b.bomb && b.label === label);
          if (bomb) this.detonate(bomb);
        }
      });
      fire('megaC', 1.82, () => {
        const bomb = this.world.bodies.find((b) => b.bomb && b.label === 'mega-c');
        if (bomb) this.detonate(bomb);
      });
    }
  }

  frame() {
    if (this.shotMode) {
      // Screenshot mode steps at a fixed rate, one step per painted frame,
      // so a headless capture at any wall-clock moment shows the same scene.
      // After the boot pre-roll the scene freezes: the staged money frame
      // stays on the canvas no matter how many frames the capturer paints.
      if (!this.shotFrozen) {
        this.step(1 / 60);
        this.runShotTimeline();
      }
    } else {
      const now = performance.now();
      const elapsed = Math.min(0.1, (now - (this.lastNow ?? now)) / 1000);
      this.lastNow = now;
      this.accumulator = (this.accumulator ?? 0) + elapsed * (this.slowmo ? 0.35 : 1);
      const dt = 1 / 60;
      let steps = 0;
      while (this.accumulator >= dt && steps < 4) {
        this.step(dt);
        this.accumulator -= dt;
        steps++;
      }
      if (steps === 4) this.accumulator = 0;
    }
    render(this.ctx, this);
    requestAnimationFrame(() => this.frame());
  }
}

function stageShotScene(game) {
  const mode = game.shotMode;
  if (!mode) return;
  document.body.classList.add('shot');
  if (mode === 'blast') {
    stageBlastScene(game);
    return;
  }
  if (mode === 'megablast') {
    stageMegaBlastScene(game);
    return;
  }
  if (mode === 'finale') {
    stageFinaleScene(game);
    return;
  }
  if (mode === 'workshop' || mode === 'collapse') {
    game.loadScene('tower');
    if (mode === 'workshop') {
      // Densify the showroom: the car parked (motor off, so it poses
      // instead of driving off through the other builds), a crate pyramid
      // with a steel crown ball beside it, and a little plank-roofed house
      // of crates on the right. Every build stands on its own — no two
      // props share floor space, so nothing collides during the pre-roll.
      game.motorOn = false;
      const w = game.world;
      makeCrate(w, 448, 649, 46, 'wood');
      makeCrate(w, 500, 649, 46, 'wood');
      makeCrate(w, 474, 603, 46, 'wood');
      makeBall(w, 474, 562, 15, 'steel');
      makeCrate(w, 1032, 649, 46, 'wood');
      makeCrate(w, 1032, 603, 46, 'wood');
      makeCrate(w, 1178, 649, 46, 'wood');
      makeCrate(w, 1178, 603, 46, 'wood');
      makePlank(w, 1105, 574, 250, 12, 'wood');
      makeBall(w, 1105, 538, 15, 'rubber');
      makeCrate(w, 1105, 649, 46, 'steel');
    }
    if (mode === 'collapse') {
      // Stage the blast at the tower's heart: the bomb rolls between the
      // two base crates, so the timed detonation brings the whole tower down.
      const bomb = game.world.bodies.find((b) => b.bomb);
      if (bomb) { bomb.x = 800; bomb.y = 656; bomb.vx = 0; bomb.vy = 0; }
    }
  } else if (mode === 'bridge') {
    game.loadScene('bridge');
  } else if (mode === 'challenge') {
    game.loadChallenge('deck');
    // Stage the deck mid-action: three crates already tumbled to the floor,
    // one sliding off the deck under a flying ball, one teetering.
    const crates = game.challenge.state.crates;
    const pile = [
      { x: 748, y: 649, a: 0.18 }, { x: 798, y: 649, a: -0.12 }, { x: 772, y: 604, a: 0.55 },
    ];
    pile.forEach((p, i) => {
      crates[i].x = p.x; crates[i].y = p.y; crates[i].angle = p.a;
      crates[i].vx = 0; crates[i].vy = 0;
    });
    crates[3].x = 1152; crates[3].y = 417; crates[3].vx = 210;
    crates[4].x = 1188; crates[4].y = 417; crates[4].angle = 0.1;
    const ball = game.world.bodies.find((b) => b.label === 'ball' && b.material.base === '#d6504f');
    if (ball) { ball.x = 760; ball.y = 330; ball.vx = 330; ball.vy = -40; }
  }
}

// The cover staging: the biggest build the workshop floor can hold, caught
// the half-second after two bombs go off inside it. A three-wide tower with
// a crown ball fills the middle of the frame; a crate pyramid stands to its
// left, a domino run and a second stack to its right, the little motor car
// parked clear of the blast at the far left. Nothing in frame is decoration
// — every part is live physics, frozen mid-collapse.
function stageBlastScene(game) {
  game.loadScene('tower');
  game.clearDynamics();
  const w = game.world;
  const G = 672;
  const cx = 712;
  // Tower: three steel feet, then alternating crate rows and long planks.
  for (const dx of [-104, 0, 104]) makeCrate(w, cx + dx, G - 23, 46, 'steel');
  makePlank(w, cx, G - 55, 330, 12, 'wood');
  for (const dx of [-100, 0, 100]) makeCrate(w, cx + dx, G - 84, 46, 'wood');
  makePlank(w, cx, G - 113, 310, 12, 'wood');
  for (const dx of [-96, 0, 96]) makeCrate(w, cx + dx, G - 142, 46, 'wood');
  makePlank(w, cx, G - 171, 280, 12, 'steel');
  for (const dx of [-52, 52]) makeCrate(w, cx + dx, G - 200, 46, 'wood');
  makePlank(w, cx, G - 229, 210, 12, 'wood');
  makeCrate(w, cx, G - 258, 46, 'steel');
  const crown = makeBall(w, cx, G - 298, 17, 'steel');
  crown.label = 'crown-ball';
  // Pyramid on the left, crowned with a rubber ball.
  makeCrate(w, 318, G - 23, 46, 'wood');
  makeCrate(w, 370, G - 23, 46, 'wood');
  makeCrate(w, 422, G - 23, 46, 'wood');
  makeCrate(w, 344, G - 69, 46, 'wood');
  makeCrate(w, 396, G - 69, 46, 'wood');
  makeCrate(w, 370, G - 115, 46, 'steel');
  makeBall(w, 370, G - 156, 16, 'rubber');
  // Domino run and a finishing stack on the right.
  for (let i = 0; i < 4; i++) {
    makePlank(w, 972 + i * 50, G - 33, 66, 11, 'wood', Math.PI / 2);
  }
  makeCrate(w, 1196, G - 23, 46, 'wood');
  makeCrate(w, 1196, G - 69, 46, 'steel');
  // The car, parked at the far left, cargo loaded.
  buildCar(w, 168, G);
  // The two staged bombs: one wedged into the tower's second level, so
  // the blast throws the whole middle of the build outward instead of
  // hiding behind the steel feet, and one at the pyramid's base.
  const bombA = makeBomb(w, cx + 50, G - 77);
  bombA.label = 'blast-a';
  const bombB = makeBomb(w, 370, G - 16);
  bombB.label = 'blast-b';
}

// The v3 cover staging: everything the v2 blast had, one size up. A
// seven-level great tower fills the middle of the frame up to the lamps,
// a four-wide pyramid stands to its left, a domino run and a finishing
// stack to its right, and the little motor car is parked clear at the far
// left. Three bombs go off in sequence across the frame, so the frozen
// moment holds fire at three depths and every level of the tower is
// airborne at once. Nothing in frame is decoration — all live physics.
function stageMegaBlastScene(game) {
  game.loadScene('tower');
  game.clearDynamics();
  const w = game.world;
  const G = 672;
  const cx = 730;
  // The great tower: steel feet, then alternating crate rows and planks,
  // narrowing as it climbs to a steel cap and the crown ball.
  for (const dx of [-110, 0, 110]) makeCrate(w, cx + dx, G - 23, 46, 'steel');
  makePlank(w, cx, G - 55, 360, 12, 'wood');
  for (const dx of [-106, 0, 106]) makeCrate(w, cx + dx, G - 84, 46, 'wood');
  makePlank(w, cx, G - 113, 340, 12, 'steel');
  for (const dx of [-100, 0, 100]) makeCrate(w, cx + dx, G - 142, 46, 'wood');
  makePlank(w, cx, G - 171, 320, 12, 'wood');
  makeCrate(w, cx - 56, G - 200, 46, 'wood');
  makeCrate(w, cx, G - 200, 46, 'steel');
  makeCrate(w, cx + 56, G - 200, 46, 'wood');
  makePlank(w, cx, G - 229, 260, 12, 'wood');
  for (const dx of [-52, 52]) makeCrate(w, cx + dx, G - 258, 46, 'wood');
  makePlank(w, cx, G - 287, 200, 12, 'steel');
  for (const dx of [-50, 50]) makeCrate(w, cx + dx, G - 316, 46, 'wood');
  makePlank(w, cx, G - 345, 170, 12, 'wood');
  makeCrate(w, cx, G - 374, 46, 'steel');
  const crown = makeBall(w, cx, G - 414, 17, 'steel');
  crown.label = 'crown-ball';
  // Pyramid on the left, four wide at the base, crowned with rubber.
  makeCrate(w, 300, G - 23, 46, 'wood');
  makeCrate(w, 347, G - 23, 46, 'wood');
  makeCrate(w, 394, G - 23, 46, 'wood');
  makeCrate(w, 441, G - 23, 46, 'wood');
  makeCrate(w, 324, G - 69, 46, 'wood');
  makeCrate(w, 371, G - 69, 46, 'wood');
  makeCrate(w, 418, G - 69, 46, 'wood');
  makeCrate(w, 347, G - 115, 46, 'wood');
  makeCrate(w, 394, G - 115, 46, 'steel');
  makeCrate(w, 371, G - 161, 46, 'steel');
  makeBall(w, 371, G - 200, 16, 'rubber');
  // Domino run and a finishing stack on the right.
  for (let i = 0; i < 6; i++) {
    makePlank(w, 1000 + i * 48, G - 33, 66, 11, 'wood', Math.PI / 2);
  }
  makeCrate(w, 1240, G - 23, 46, 'wood');
  makeCrate(w, 1240, G - 69, 46, 'steel');
  // The car, parked at the far left, cargo loaded.
  buildCar(w, 185, G);
  // The three staged bombs: one at the pyramid's base, one wedged into
  // the tower's second level so the blast throws the whole middle of the
  // build outward, and a powder keg at the head of the domino run.
  const bombB = makeBomb(w, 482, G - 16);
  bombB.label = 'mega-b';
  const bombA = makeBomb(w, cx + 52, G - 80);
  bombA.label = 'mega-a';
  const bombA2 = makeBomb(w, cx - 30, G - 196);
  bombA2.label = 'mega-a2';
  const bombC = makeBomb(w, 968, G - 16);
  bombC.label = 'mega-c';
}

// The results staging: Clear the Deck already won. Every crate lies in a
// tumbled pile at the foot of the empty deck, the winning ball is still
// bouncing away, and the game's own poll fires the confetti and raises the
// completion banner during the pre-roll — a real win, not a mock-up.
function stageFinaleScene(game) {
  game.loadChallenge('deck');
  const crates = game.challenge.state.crates;
  const pile = [
    { x: 690, y: 649, a: 0.2 }, { x: 744, y: 649, a: -0.14 }, { x: 716, y: 604, a: 0.52 },
    { x: 800, y: 649, a: 0.94 }, { x: 664, y: 606, a: -0.42 },
  ];
  pile.forEach((p, i) => {
    crates[i].x = p.x; crates[i].y = p.y; crates[i].angle = p.a;
    crates[i].vx = 0; crates[i].vy = 0;
  });
  const ball = game.world.bodies.find((b) => b.label === 'ball');
  if (ball) { ball.x = 520; ball.y = 470; ball.vx = 300; ball.vy = -60; }
}

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const game = new Game(canvas);
buildUI(game);
attachInput(game, canvas);
stageShotScene(game);
if (game.shotMode) {
  // Pre-roll the staged scene synchronously: a headless capturer may only
  // paint a handful of animation frames, so the money frame must already
  // be on the canvas at first paint — deterministic to the step.
  const preRoll = { workshop: 95, collapse: 125, bridge: 130, challenge: 100, blast: 116, megablast: 119, finale: 64 };
  const frames = game.shotFrames ?? preRoll[game.shotMode] ?? 120;
  for (let i = 0; i < frames; i++) {
    game.step(1 / 60);
    game.runShotTimeline();
  }
  game.shotFrozen = true;
  render(game.ctx, game);
}
game.frame();
