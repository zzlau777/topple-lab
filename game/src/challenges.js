// Challenges: goals beyond free play. Each challenge builds its own scene
// and watches the world for its win condition — knock every crate off the
// deck, park the target ball in the bucket, drive the car over the
// bridge, blow a nine-crate tower down, or stack parts up to a line.
// The game polls check() and celebrates the first time it passes.

import { PinJoint } from './engine.js';
import { makeBall, makeBomb, makeCrate, makePlank, makeStaticBox } from './parts.js';
import { buildBridgeScene } from './scenes.js';

function setupClearDeck(world) {
  world.decorations = [];
  makeStaticBox(world, 1010, 556, 360, 232, 'deck');
  const crates = [];
  for (const x of [880, 960, 1040, 1120]) {
    crates.push(makeCrate(world, x, 417, 46, 'wood'));
  }
  crates.push(makeCrate(world, 1000, 371, 46, 'wood'));
  crates.forEach((c) => { c.label = 'deck-crate'; });
  makeBall(world, 180, 640, 20, 'rubber');
  makeBall(world, 240, 648, 15, 'steel');
  makeBomb(world, 330, 656);
  makePlank(world, 520, 660, 150, 12, 'wood', -0.35);
  return { crates };
}

function checkClearDeck(world, state) {
  let cleared = 0;
  for (const crate of state.crates) {
    if (crate.dead) { cleared++; continue; }
    if (crate.y > 500 || crate.x < 815 || crate.x > 1205) cleared++;
  }
  return { done: cleared >= state.crates.length, progress: cleared, total: state.crates.length };
}

function setupBucketBall(world) {
  world.decorations = [{ type: 'zone', x: 1097, y: 540, w: 106, h: 132, label: 'BUCKET' }];
  makeStaticBox(world, 1090, 600, 14, 144, 'bucket-wall');
  makeStaticBox(world, 1210, 600, 14, 144, 'bucket-wall');
  const ball = makeBall(world, 190, 650, 18, 'rubber');
  ball.label = 'target-ball';
  // A seesaw and loose parts to build a launcher with.
  const fulcrum = makeCrate(world, 560, 649, 46, 'stone');
  const seesaw = makePlank(world, 560, 618, 240, 12, 'wood');
  world.addJoint(new PinJoint(seesaw, fulcrum, 560, 622));
  makeCrate(world, 452, 596, 34, 'steel');
  makeBall(world, 700, 640, 14, 'ice');
  return { ball, fulcrum, seesaw };
}

function checkBucketBall(world, state) {
  const b = state.ball;
  const inZone = b.x > 1097 && b.x < 1203 && b.y > 540 && b.y < 672;
  const slow = Math.hypot(b.vx, b.vy) < 60;
  return { done: inZone && slow, progress: inZone ? 1 : 0, total: 1 };
}

function setupBridgeRun(world) {
  const { car } = buildBridgeScene(world);
  return { car };
}

function checkBridgeRun(world, state) {
  const chassis = state.car.chassis;
  const done = chassis.x > 985 && chassis.y < 520;
  const progress = Math.max(0, Math.min(1, (chassis.x - 210) / (985 - 210)));
  return { done, progress: Math.round(progress * 100), total: 100 };
}

function setupDemolition(world) {
  world.decorations = [];
  const cx = 700;
  const crates = [];
  const add = (x, y, mat = 'wood') => {
    const c = makeCrate(world, x, y, 46, mat);
    c.label = 'demo-crate';
    crates.push({ body: c, y0: y });
  };
  add(cx - 47, 649); add(cx, 649); add(cx + 47, 649);
  makePlank(world, cx, 620, 210, 12, 'wood');
  add(cx - 47, 591); add(cx, 591, 'steel'); add(cx + 47, 591);
  makePlank(world, cx, 562, 200, 12, 'wood');
  add(cx - 24, 533); add(cx + 24, 533);
  makePlank(world, cx, 504, 150, 12, 'wood');
  add(cx, 481, 'steel');
  // Three bombs across the tower's feet and a loose ball to throw at it.
  makeBomb(world, cx - 105, 656);
  makeBomb(world, cx, 656);
  makeBomb(world, cx + 105, 656);
  makeBall(world, 470, 648, 16, 'rubber');
  makeCrate(world, 400, 649, 46, 'wood');
  return { crates };
}

function checkDemolition(world, state) {
  let down = 0;
  for (const { body, y0 } of state.crates) {
    if (body.dead) { down++; continue; }
    const tilted = Math.abs(Math.sin(body.angle)) > 0.5;
    if (tilted || body.y > y0 + 40) down++;
  }
  return { done: down >= 7, progress: down, total: state.crates.length };
}

function setupHighRise(world) {
  world.decorations = [{ type: 'zone', x: 150, y: 254, w: 980, h: 46, label: 'REACH THE LINE' }];
  // A builder's yard of stock: crates, planks and a ball to stack with.
  makeCrate(world, 300, 649, 46, 'wood');
  makeCrate(world, 352, 649, 46, 'wood');
  makeCrate(world, 326, 603, 46, 'wood');
  makeCrate(world, 440, 649, 46, 'steel');
  makePlank(world, 580, 660, 170, 12, 'wood');
  makePlank(world, 580, 642, 130, 12, 'wood');
  makeBall(world, 720, 650, 16, 'rubber');
  makeCrate(world, 790, 649, 46, 'wood');
  makePlank(world, 880, 628, 150, 12, 'wood', 0.42);
  return {};
}

function checkHighRise(world) {
  let bestTop = 672;
  let done = false;
  for (const b of world.bodies) {
    if (b.isStatic) continue;
    const halfH = b.kind === 'circle'
      ? b.r
      : Math.abs(Math.sin(b.angle)) * b.hw + Math.abs(Math.cos(b.angle)) * b.hh;
    const top = b.y - halfH;
    if (top < bestTop) bestTop = top;
    const slow = Math.hypot(b.vx, b.vy) < 90;
    if (top < 300 && slow) done = true;
  }
  const progress = Math.max(0, Math.min(1, (672 - bestTop) / (672 - 300)));
  return { done, progress: Math.round(progress * 100), total: 100 };
}

export const CHALLENGES = [
  {
    id: 'deck', name: 'Clear the Deck',
    goal: 'Knock all 5 crates off the platform',
    setup: setupClearDeck, check: checkClearDeck,
  },
  {
    id: 'bucket', name: 'Bucket Ball',
    goal: 'Get the red ball to rest inside the bucket',
    setup: setupBucketBall, check: checkBucketBall,
  },
  {
    id: 'bridge', name: 'Bridge Run',
    goal: 'Drive the car across the bridge to the far cliff',
    setup: setupBridgeRun, check: checkBridgeRun,
  },
  {
    id: 'demolition', name: 'Demolition',
    goal: 'Bring the tower down: topple at least 7 of its 9 crates',
    setup: setupDemolition, check: checkDemolition,
  },
  {
    id: 'highrise', name: 'High Rise',
    goal: 'Stack parts until one rests above the target line',
    setup: setupHighRise, check: checkHighRise,
  },
];
