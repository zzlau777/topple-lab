// Mouse tools: what the toolbar does. One pointer drives everything —
// drag throws parts around, spawn tools drop a part and immediately grab it
// so it can be flung, the plank tool draws a plank between two points, the
// pin and spring tools link two clicked points, and the eraser removes
// parts and joints. Keyboard shortcuts mirror the main toggles.

import { MouseDrag, PinJoint, SpringJoint } from './engine.js';
import { makeBall, makeBomb, makeCrate, makePlank, makeWheel } from './parts.js';
import { VIEW_W, VIEW_H } from './render.js';

const MAX_DYNAMIC_BODIES = 230;

export function enforceBodyCap(world) {
  const dynamics = world.bodies.filter((b) => !b.isStatic);
  if (dynamics.length <= MAX_DYNAMIC_BODIES) return;
  const victim = dynamics.find((b) => !b.label.startsWith('car') && b.label !== 'target-ball');
  if (victim) world.removeBody(victim);
}

export function attachInput(game, canvas) {
  const state = {
    drag: null,
    dragBody: null,
    plankStart: null,
    linkFirst: null,
    lastPoints: [],
  };
  game.inputState = state;

  const toWorld = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  };

  const beginDrag = (body, x, y) => {
    body.wake();
    state.drag = new MouseDrag(body, x, y);
    state.dragBody = body;
    game.activeDrag = state.drag;
  };

  const releaseDrag = () => {
    if (state.dragBody && state.lastPoints.length >= 2) {
      const last = state.lastPoints[state.lastPoints.length - 1];
      const prev = state.lastPoints[0];
      const dt = Math.max(16, last.t - prev.t) / 1000;
      const pvx = (last.x - prev.x) / dt;
      const pvy = (last.y - prev.y) / dt;
      const b = state.dragBody;
      b.vx = b.vx * 0.35 + Math.max(-900, Math.min(900, pvx)) * 0.65;
      b.vy = b.vy * 0.35 + Math.max(-900, Math.min(900, pvy)) * 0.65;
    }
    state.drag = null;
    state.dragBody = null;
    game.activeDrag = null;
    state.lastPoints = [];
  };

  canvas.addEventListener('pointerdown', (event) => {
    game.sound.ensure();
    if (game.sound.ctx && game.sound.ctx.state === 'suspended') game.sound.ctx.resume();
    const { x, y } = toWorld(event);
    canvas.setPointerCapture(event.pointerId);
    const world = game.world;
    const tool = game.tool;
    if (tool === 'drag') {
      const body = world.pickBody(x, y);
      if (body) beginDrag(body, x, y);
    } else if (tool === 'crate') {
      enforceBodyCap(world);
      beginDrag(makeCrate(world, x, y, 46, game.materialKey), x, y);
      game.sound.place();
    } else if (tool === 'ball') {
      enforceBodyCap(world);
      beginDrag(makeBall(world, x, y, 16, game.materialKey), x, y);
      game.sound.place();
    } else if (tool === 'wheel') {
      enforceBodyCap(world);
      beginDrag(makeWheel(world, x, y, 18), x, y);
      game.sound.place();
    } else if (tool === 'bomb') {
      const picked = world.pickBody(x, y);
      if (picked && picked.bomb) {
        game.detonate(picked);
      } else {
        enforceBodyCap(world);
        beginDrag(makeBomb(world, x, y), x, y);
        game.sound.place();
      }
    } else if (tool === 'plank') {
      state.plankStart = { x, y };
      game.inputView.plankPreview = { x1: x, y1: y, x2: x, y2: y };
    } else if (tool === 'pin' || tool === 'spring') {
      handleLinkClick(game, state, x, y, tool);
    } else if (tool === 'erase') {
      const joint = world.pickJoint(x, y);
      if (joint) {
        joint.broken = true;
        world.joints = world.joints.filter((j) => j !== joint);
        game.sound.snap();
      } else {
        const body = world.pickBody(x, y);
        if (body) {
          game.fx.splinters(body.x, body.y, body.material);
          world.removeBody(body);
          game.sound.snap();
        }
      }
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = toWorld(event);
    if (state.drag) {
      state.drag.tx = x;
      state.drag.ty = y;
      state.lastPoints.push({ x, y, t: performance.now() });
      if (state.lastPoints.length > 5) state.lastPoints.shift();
    }
    if (state.plankStart) {
      game.inputView.plankPreview = { x1: state.plankStart.x, y1: state.plankStart.y, x2: x, y2: y };
    }
    game.inputView.hoverBody = game.tool === 'drag' ? game.world.pickBody(x, y) : null;
  });

  const finishPointer = (event) => {
    const { x, y } = toWorld(event);
    if (state.plankStart) {
      const start = state.plankStart;
      state.plankStart = null;
      game.inputView.plankPreview = null;
      const dx = x - start.x;
      const dy = y - start.y;
      const length = Math.hypot(dx, dy);
      if (length >= 26) {
        enforceBodyCap(game.world);
        const plank = makePlank(
          game.world, (start.x + x) / 2, (start.y + y) / 2,
          Math.min(280, length), 13, game.materialKey, Math.atan2(dy, dx),
        );
        plank.wake();
        game.sound.place();
      }
    }
    if (state.drag) releaseDrag();
  };
  canvas.addEventListener('pointerup', finishPointer);
  canvas.addEventListener('pointercancel', finishPointer);

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') {
      event.preventDefault();
      game.detonateAll();
    } else if (event.key === 'p' || event.key === 'P') game.togglePause();
    else if (event.key === 'g' || event.key === 'G') game.cycleGravity();
    else if (event.key === 'm' || event.key === 'M') game.toggleMotor();
    else if (event.key === 'c' || event.key === 'C') game.clearDynamics();
  });
}

function handleLinkClick(game, state, x, y, tool) {
  const world = game.world;
  const body = world.pickBody(x, y);
  if (!state.linkFirst) {
    if (tool === 'spring' && !body) return;
    state.linkFirst = { body, x, y };
    game.inputView.linkMarker = { x, y };
    game.setHint(tool === 'pin' ? 'Now click the second part (or empty space to pin to the world)' : 'Now click the second part to spring to');
    return;
  }
  const first = state.linkFirst;
  state.linkFirst = null;
  game.inputView.linkMarker = null;
  if (tool === 'pin') {
    const a = first.body ?? body;
    const b = first.body ? body : null;
    if (!a) return;
    if (b === a) return;
    world.addJoint(new PinJoint(a, b, first.x, first.y, { breakStretch: 64 }));
    if (a) a.wake();
    if (b) b.wake();
    game.sound.click();
    game.setHint('Pinned. Pins snap if stretched too far — or erase them.');
  } else {
    if (!first.body || !body || first.body === body) {
      game.setHint('A spring needs two different parts.');
      return;
    }
    world.addJoint(new SpringJoint(first.body, body, first.x, first.y, x, y, { stiffness: 0.1, damping: 0.12 }));
    first.body.wake();
    body.wake();
    game.sound.click();
    game.setHint('Spring fitted.');
  }
}
