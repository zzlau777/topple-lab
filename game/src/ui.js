// DOM wiring: toolbar tools, material swatches, scene and challenge
// buttons, and the toggle bar. index.html holds the buttons; this file
// connects them to the game object and keeps the HUD (part count, challenge
// progress, banner) in step with the world.

import { MATERIALS, MATERIAL_KEYS } from './materials.js';
import { SCENES } from './scenes.js';
import { CHALLENGES } from './challenges.js';

export const TOOL_HINTS = {
  drag: 'Drag parts to move them — flick and let go to throw.',
  crate: 'Click to drop a crate. Pick a material first!',
  ball: 'Click to drop a ball. Rubber bounces, ice slides, steel thuds.',
  plank: 'Drag to draw a plank, release to build it.',
  wheel: 'Click to drop a wheel. Pin it to a plank to make a vehicle.',
  bomb: 'Click to place a bomb. Click a bomb — or press Space — to blow it.',
  pin: 'Click a part, then a second part, to pin them together.',
  spring: 'Click two parts to stretch a spring between them.',
  erase: 'Click a part or a joint to remove it.',
};

export function buildUI(game) {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => [...document.querySelectorAll(sel)];

  for (const btn of $$('[data-tool]')) {
    btn.addEventListener('click', () => {
      game.tool = btn.dataset.tool;
      game.inputView.linkMarker = null;
      if (game.inputState) game.inputState.linkFirst = null;
      $$('[data-tool]').forEach((b) => b.classList.toggle('active', b === btn));
      game.setHint(TOOL_HINTS[game.tool] ?? '');
      game.sound.click();
    });
  }

  const swatches = $('#materials');
  for (const key of MATERIAL_KEYS) {
    const m = MATERIALS[key];
    const btn = document.createElement('button');
    btn.className = 'swatch' + (key === game.materialKey ? ' active' : '');
    btn.title = m.name;
    btn.style.background = `linear-gradient(135deg, ${m.light}, ${m.base} 55%, ${m.dark})`;
    btn.addEventListener('click', () => {
      game.materialKey = key;
      swatches.querySelectorAll('.swatch').forEach((b) => b.classList.toggle('active', b === btn));
      game.sound.click();
    });
    swatches.appendChild(btn);
  }

  const sceneBar = $('#scenes');
  for (const scene of SCENES) {
    const btn = document.createElement('button');
    btn.textContent = scene.name;
    btn.className = 'bar-btn';
    btn.addEventListener('click', () => {
      game.loadScene(scene.id);
      sceneBar.querySelectorAll('.bar-btn').forEach((b) => b.classList.toggle('active', b === btn));
      $('#challenges').querySelectorAll('.bar-btn').forEach((b) => b.classList.remove('active'));
      game.sound.click();
    });
    sceneBar.appendChild(btn);
  }

  const challengeBar = $('#challenges');
  for (const challenge of CHALLENGES) {
    const btn = document.createElement('button');
    btn.textContent = '★ ' + challenge.name;
    btn.className = 'bar-btn challenge';
    btn.addEventListener('click', () => {
      game.loadChallenge(challenge.id);
      challengeBar.querySelectorAll('.bar-btn').forEach((b) => b.classList.toggle('active', b === btn));
      sceneBar.querySelectorAll('.bar-btn').forEach((b) => b.classList.remove('active'));
      game.sound.click();
    });
    challengeBar.appendChild(btn);
  }

  $('#btn-pause').addEventListener('click', (e) => {
    game.togglePause();
    e.currentTarget.textContent = game.paused ? '▶ Resume' : '⏸ Pause';
  });
  $('#btn-gravity').addEventListener('click', (e) => {
    const label = game.cycleGravity();
    e.currentTarget.textContent = 'Grav: ' + label;
  });
  $('#btn-motor').addEventListener('click', (e) => {
    game.toggleMotor();
    e.currentTarget.textContent = game.motorOn ? '🚗 Drive: On' : '🚗 Drive: Off';
    e.currentTarget.classList.toggle('off', !game.motorOn);
  });
  $('#btn-boom').addEventListener('click', () => game.detonateAll());
  $('#btn-clear').addEventListener('click', () => game.clearDynamics());
  $('#btn-slowmo').addEventListener('click', (e) => {
    game.slowmo = !game.slowmo;
    e.currentTarget.classList.toggle('off', !game.slowmo);
    e.currentTarget.textContent = game.slowmo ? '🐌 Slow: On' : '🐌 Slow';
  });
  $('#btn-sound').addEventListener('click', (e) => {
    game.sound.enabled = !game.sound.enabled;
    e.currentTarget.textContent = game.sound.enabled ? '🔊 Sound' : '🔇 Muted';
  });

  game.hud = {
    count: $('#hud-count'),
    challenge: $('#hud-challenge'),
    banner: $('#banner'),
    hint: $('#hint'),
  };
  game.setHint(TOOL_HINTS[game.tool]);
}
