// The material table: every spawnable part is made of one of these, and the
// material decides its density (so its mass), how hard it grips, how much it
// bounces, and how the renderer paints it. Ice slides, rubber bounces, steel
// is heavy and rings, wood is the all-round building material.

export const MATERIALS = {
  wood: {
    name: 'Wood',
    density: 0.75,
    friction: 0.62,
    restitution: 0.04,
    base: '#b57e46',
    dark: '#8a5a2e',
    light: '#d29c5f',
  },
  steel: {
    name: 'Steel',
    density: 2.3,
    friction: 0.34,
    restitution: 0.12,
    base: '#9aa7b4',
    dark: '#67727f',
    light: '#c3cedb',
  },
  stone: {
    name: 'Stone',
    density: 1.7,
    friction: 0.85,
    restitution: 0.02,
    base: '#83807a',
    dark: '#5d5a54',
    light: '#a3a099',
  },
  ice: {
    name: 'Ice',
    density: 0.92,
    friction: 0.03,
    restitution: 0.06,
    base: '#aedcf0',
    dark: '#7fb8d4',
    light: '#e2f4fc',
  },
  rubber: {
    name: 'Rubber',
    density: 0.85,
    friction: 0.95,
    restitution: 0.86,
    base: '#d6504f',
    dark: '#a33231',
    light: '#ef7d7c',
  },
};

export const MATERIAL_KEYS = Object.keys(MATERIALS);

export function materialOf(key) {
  return MATERIALS[key] ?? MATERIALS.wood;
}
