// The preset builds: one click fills the workshop with a tower, a bridge, a
// car, a domino run, a pyramid or a ball pit. They are the game's showroom —
// the screenshots are staged from these — and the player's starting point
// for breaking and improving a build. Every builder takes a fresh world
// (floor and walls already in) and returns handles the game needs, such as
// the car's drive joints.

import { PinJoint } from './engine.js';
import { makeBall, makeBomb, makeCrate, makePlank, makeStaticBox, makeWheel } from './parts.js';

const GROUND = 672;

/** A little two-wheel car: plank chassis, rubber wheels on motorised pins. */
export function buildCar(world, x, floorY) {
  // The wheel centres sit one chassis half-thickness plus one wheel radius
  // below the chassis centre, so tyre and chassis just kiss — pin the wheel
  // any closer and the contact solver fights the pin and brakes the wheel.
  const chassis = makePlank(world, x, floorY - 46, 124, 18, 'wood');
  chassis.label = 'car-chassis';
  const wheelA = makeWheel(world, x - 42, floorY - 18, 18);
  const wheelB = makeWheel(world, x + 42, floorY - 18, 18);
  const joints = [];
  for (const wheel of [wheelA, wheelB]) {
    const pin = new PinJoint(wheel, chassis, wheel.x, wheel.y, {
      motorSpeed: 8.5, motorImpulseMax: 1500,
    });
    pin.driveSpeed = 8.5;
    world.addJoint(pin);
    joints.push(pin);
  }
  const cargo = makeCrate(world, x - 6, floorY - 72, 34, 'wood');
  return { chassis, wheels: [wheelA, wheelB], joints, cargo };
}

export function buildTowerScene(world) {
  world.decorations = [];
  const cx = 800;
  let y = GROUND;
  for (let level = 0; level < 4; level++) {
    makeCrate(world, cx - 50, y - 23, 46, 'wood');
    makeCrate(world, cx + 50, y - 23, 46, 'wood');
    makePlank(world, cx, y - 52, 190, 12, 'wood');
    y -= 58;
  }
  makeCrate(world, cx, y - 23, 46, 'steel');
  const ball = makeBall(world, cx, y - 62, 17, 'steel');
  ball.label = 'crown-ball';
  makeBomb(world, cx + 190, GROUND - 16);
  makeBall(world, 210, GROUND - 120, 20, 'rubber');
  makeBall(world, 262, GROUND - 60, 15, 'ice');
  const car = buildCar(world, 300, GROUND);
  return { car };
}

export function buildBridgeScene(world) {
  world.decorations = [{ type: 'water', x: 420, y: 606, w: 440, h: 66 }];
  makeStaticBox(world, 240, 556, 360, 232, 'cliff');
  makeStaticBox(world, 1040, 556, 360, 232, 'cliff');
  makeStaticBox(world, 640, 556, 56, 232, 'cliff');
  // The deck rests on the cliff tops (440): 12-thick planks centred at 434,
  // pinned end to end. Point pins alone would let it sag like a rope, so
  // diagonal struts triangulate it from anchors on the cliff faces — a
  // little truss bridge. The struts are ordinary pinned planks: overload
  // the deck and the pins snap, struts and all.
  const deckY = 434;
  const planks = [];
  for (let i = 0; i < 8; i++) {
    planks.push(makePlank(world, 448 + i * 56, deckY, 76, 12, 'wood'));
  }
  world.addJoint(new PinJoint(planks[0], null, 424, deckY, { breakStretch: 34 }));
  for (let i = 0; i < 7; i++) {
    const midX = (planks[i].x + planks[i + 1].x) / 2;
    world.addJoint(new PinJoint(planks[i], planks[i + 1], midX, deckY, { breakStretch: 30 }));
  }
  world.addJoint(new PinJoint(planks[7], null, 856, deckY, { breakStretch: 34 }));
  const anchorL = makeStaticBox(world, 416, 500, 14, 14, 'anchor');
  const anchorR = makeStaticBox(world, 864, 500, 14, 14, 'anchor');
  const strut = (anchor, plank) => {
    const x1 = anchor.x;
    const y1 = anchor.y;
    const x2 = plank.x;
    const y2 = deckY + 6;
    const length = Math.hypot(x2 - x1, y2 - y1);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const bar = makePlank(world, (x1 + x2) / 2, (y1 + y2) / 2, length, 9, 'steel', angle);
    world.addJoint(new PinJoint(bar, anchor, x1, y1, { breakStretch: 26 }));
    world.addJoint(new PinJoint(bar, plank, x2, y2, { breakStretch: 26 }));
  };
  strut(anchorL, planks[2]);
  strut(anchorL, planks[3]);
  strut(anchorR, planks[4]);
  strut(anchorR, planks[5]);
  makeCrate(world, 790, deckY - 29, 46, 'wood');
  const car = buildCar(world, 210, 440);
  return { car };
}

export function buildCarScene(world) {
  world.decorations = [];
  const car = buildCar(world, 230, GROUND);
  makeCrate(world, 620, GROUND - 23, 46, 'wood');
  makeCrate(world, 668, GROUND - 23, 46, 'wood');
  makeCrate(world, 644, GROUND - 69, 46, 'steel');
  // A staircase of stone steps up to a perch with a prize ball.
  makeStaticBox(world, 900, GROUND - 30, 120, 60, 'step');
  makeStaticBox(world, 1000, GROUND - 75, 120, 150, 'step');
  makeStaticBox(world, 1100, GROUND - 120, 120, 240, 'step');
  const prize = makeBall(world, 1100, GROUND - 258, 16, 'rubber');
  prize.label = 'prize-ball';
  return { car };
}

export function buildDominoScene(world) {
  world.decorations = [];
  makeStaticBox(world, 150, GROUND - 31, 190, 62, 'launch-pad');
  const starter = makeBall(world, 168, GROUND - 62 - 15, 15, 'rubber');
  starter.vx = 150;
  for (let i = 0; i < 11; i++) {
    makePlank(world, 330 + i * 62, GROUND - 33, 66, 11, 'wood', Math.PI / 2);
  }
  makeCrate(world, 330 + 11 * 62 + 30, GROUND - 23, 46, 'steel');
  const car = buildCar(world, 1080, GROUND);
  car.joints.forEach((j) => { j.motorSpeed = 0; j.driveSpeed = 0; });
  return { car };
}

export function buildPyramidScene(world) {
  world.decorations = [];
  const cx = 620;
  const size = 46;
  const rows = [5, 4, 3, 2, 1];
  rows.forEach((count, row) => {
    const y = GROUND - size / 2 - row * size;
    for (let i = 0; i < count; i++) {
      const x = cx + (i - (count - 1) / 2) * (size + 1);
      makeCrate(world, x, y, size, row === 4 ? 'steel' : 'wood');
    }
  });
  makeBall(world, cx, GROUND - 5 * size - 16, 16, 'steel');
  makeBomb(world, cx + 260, GROUND - 16);
  makeBall(world, 200, GROUND - 20, 20, 'rubber');
  makePlank(world, 235, GROUND - 90, 120, 12, 'wood', 0.5);
  return {};
}

export function buildPitScene(world) {
  world.decorations = [];
  makeStaticBox(world, 420, GROUND - 96, 16, 192, 'bin-wall');
  makeStaticBox(world, 860, GROUND - 96, 16, 192, 'bin-wall');
  const mats = ['rubber', 'ice', 'wood', 'rubber', 'steel'];
  let n = 0;
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 7; i++) {
      const r = 13 + ((n * 7) % 3) * 3;
      makeBall(world, 470 + i * 58 + (row % 2) * 20, GROUND - 210 - row * 36, r, mats[n % mats.length]);
      n++;
    }
  }
  makeBomb(world, 640, GROUND - 330);
  const car = buildCar(world, 180, GROUND);
  car.joints.forEach((j) => { j.motorSpeed = 0; j.driveSpeed = 0; });
  return { car };
}

export const SCENES = [
  { id: 'tower', name: 'Tower', build: buildTowerScene },
  { id: 'bridge', name: 'Bridge', build: buildBridgeScene },
  { id: 'car', name: 'Car Ramp', build: buildCarScene },
  { id: 'domino', name: 'Dominoes', build: buildDominoScene },
  { id: 'pyramid', name: 'Pyramid', build: buildPyramidScene },
  { id: 'pit', name: 'Ball Pit', build: buildPitScene },
];
