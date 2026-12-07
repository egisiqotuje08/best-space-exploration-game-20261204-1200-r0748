// upgrades.js — the Choirworks: five permanent fittings bought with
// salvage. Each bends a route decision: cheaper courses, longer ears,
// tougher hull, richer caches, or a larger cargo hold.

import { SCAN } from './scan-pulse.js';

export const BASE_HOLD = 60;

export const UPGRADE_DEFS = [
  {
    id: 'cantus-drive', name: 'Cantus Drive', short: 'DRIVE', cost: 32,
    benefit: 'Course fuel −20%',
    fittedLine: 'Cantus Drive fitted: courses −20%.',
  },
  {
    id: 'long-ear', name: 'Long-Ear Array', short: 'ARRAY', cost: 30,
    benefit: 'Scan 220px · faster',
    fittedLine: 'Long-Ear Array fitted: range 220.',
  },
  {
    id: 'choir-plating', name: 'Choir Plating', short: 'PLATING', cost: 38,
    benefit: 'Hull +25 · mines halved',
    fittedLine: 'Choir Plating fitted: hull +25.',
  },
  {
    id: 'cistern-scoop', name: 'Cistern Scoop', short: 'SCOOP', cost: 26,
    benefit: 'Caches +15 fuel',
    fittedLine: 'Cistern Scoop fitted: caches +15.',
  },
  {
    id: 'hold-extension', name: 'Hold Extension', short: 'HOLD', cost: 24,
    benefit: 'Cargo hold 60 → 110',
    fittedLine: 'Hold Extension fitted: hold 110.',
  },
];

export function createUpgradeState() {
  return {
    'cantus-drive': false,
    'long-ear': false,
    'choir-plating': false,
    'cistern-scoop': false,
    'hold-extension': false,
  };
}

export function upgradeDef(id) {
  return UPGRADE_DEFS.find((u) => u.id === id) || null;
}

// Cargo salvage stays within the hold's capacity.
export function salvageCap(state) {
  return state.upgrades['hold-extension'] ? 110 : BASE_HOLD;
}

export function gainSalvage(state, amount) {
  const before = state.salvage;
  state.salvage = Math.min(salvageCap(state), before + amount);
  return state.salvage - before;
}

// Buy a fitting. Returns { ok, line } — the line is what the log writes.
export function buyUpgrade(state, id) {
  const def = upgradeDef(id);
  if (!def) return { ok: false, line: null };
  if (state.upgrades[id]) return { ok: false, line: null };
  if (state.salvage < def.cost) {
    return {
      ok: false,
      line: { tag: 'WARN', text: def.name + ' needs ◆' + def.cost + '; salvage ◆' + state.salvage + '.' },
    };
  }
  state.salvage -= def.cost;
  state.upgrades[id] = true;
  if (id === 'choir-plating') state.hull = Math.min(maxHull(state), state.hull + 25);
  return { ok: true, line: { tag: 'UPGRADE', text: def.fittedLine } };
}

export function courseFuelFactor(state) {
  return state.upgrades['cantus-drive'] ? 0.8 : 1;
}

export function scanRange(state) {
  return state.upgrades['long-ear'] ? 220 : SCAN.range;
}

export function scanDuration(state) {
  return state.upgrades['long-ear'] ? 1.7 : SCAN.duration;
}

export function mineDamage(state) {
  return state.upgrades['choir-plating'] ? 12 : 25;
}

export function cacheBonus(state) {
  return state.upgrades['cistern-scoop'] ? 15 : 0;
}

export function maxHull(state) {
  return state.upgrades['choir-plating'] ? 125 : 100;
}
