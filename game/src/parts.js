// Factories for every part a player can spawn or a scene can build. Each
// factory registers the body with the world and stamps it with a seed the
// renderer uses for wood grain and stone speckle, so every part looks
// slightly different but always the same for a given build.

import { Body } from './engine.js';
import { materialOf } from './materials.js';

let seedCounter = 7;

export function nextSeed() {
  seedCounter = (seedCounter * 16807) % 2147483647;
  return seedCounter;
}

export function makeCrate(world, x, y, size, materialKey, angle = 0) {
  return world.addBody(new Body({
    kind: 'box', x, y, hw: size / 2, hh: size / 2, angle,
    material: materialOf(materialKey), label: 'crate', seed: nextSeed(),
  }));
}

export function makePlank(world, x, y, length, thickness, materialKey, angle = 0) {
  return world.addBody(new Body({
    kind: 'box', x, y, hw: length / 2, hh: thickness / 2, angle,
    material: materialOf(materialKey), label: 'plank', seed: nextSeed(),
  }));
}

export function makeBall(world, x, y, radius, materialKey) {
  return world.addBody(new Body({
    kind: 'circle', x, y, r: radius,
    material: materialOf(materialKey), label: 'ball', seed: nextSeed(),
  }));
}

export function makeWheel(world, x, y, radius) {
  const wheel = world.addBody(new Body({
    kind: 'circle', x, y, r: radius,
    material: materialOf('rubber'), label: 'wheel', seed: nextSeed(),
  }));
  wheel.motorWheel = true;
  return wheel;
}

export function makeBomb(world, x, y) {
  return world.addBody(new Body({
    kind: 'circle', x, y, r: 16,
    material: materialOf('steel'), label: 'bomb', seed: nextSeed(), bomb: true,
  }));
}

export function makeStaticBox(world, x, y, width, height, label = 'static') {
  return world.addBody(new Body({
    kind: 'box', x, y, hw: width / 2, hh: height / 2,
    material: materialOf('stone'), label, seed: nextSeed(), isStatic: true,
  }));
}

/** The workshop itself: floor slab and two side walls that keep parts in. */
export function buildWorkshop(world) {
  makeStaticBox(world, 640, 698, 1280, 52, 'floor');
  makeStaticBox(world, -18, 360, 36, 720, 'wall');
  makeStaticBox(world, 1298, 360, 36, 720, 'wall');
}
