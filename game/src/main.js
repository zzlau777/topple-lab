// Topple Lab: a physics sandbox workshop. Build with crates, planks, wheels
// and springs; pin a motorised car together; blow it all up with bombs;
// take on challenges. This file owns the game state — the world, the tools,
// the scenes and challenges, gravity and drive toggles, detonations — and
// the fixed-step loop that keeps the simulation steady. A #shot=<name>
// address stages a deterministic scene for the entry's screenshots.

import { World } from './engine.js';
import { ParticleSystem } from './particles.js';
import { SoundFX } from './sound.js';
import { buildWorkshop } from './parts.js';
import { SCENES } from './scenes.js';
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
    this.shotMode = new URLSearchParams(location.hash.replace(/^#/, '')).get('shot');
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
  if (mode === 'workshop' || mode === 'collapse') {
    game.loadScene('tower');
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
  const preRoll = { workshop: 95, collapse: 125, bridge: 130, challenge: 100 };
  const frames = preRoll[game.shotMode] ?? 120;
  for (let i = 0; i < frames; i++) {
    game.step(1 / 60);
    game.runShotTimeline();
  }
  game.shotFrozen = true;
  render(game.ctx, game);
}
game.frame();
