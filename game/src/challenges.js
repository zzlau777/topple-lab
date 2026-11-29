// Challenges: goals beyond free play. Each challenge builds its own scene
// and watches the world for its win condition — knock every crate off the
// deck, park the target ball in the bucket, or drive the car over the
// bridge. The game polls check() and celebrates the first time it passes.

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
];
