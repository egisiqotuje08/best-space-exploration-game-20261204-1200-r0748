// upgrades.js — the Choirworks: four permanent fittings bought with
// salvage. Each one bends a different route decision: cheaper courses,
// longer ears, a hull that shrugs off mines, or caches worth the detour.

import { SCAN } from './scan-pulse.js';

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
];

export function createUpgradeState() {
  return { 'cantus-drive': false, 'long-ear': false, 'choir-plating': false, 'cistern-scoop': false };
}

export function upgradeDef(id) {
  return UPGRADE_DEFS.find((u) => u.id === id) || null;
}

// Buy a fitting. Returns { ok, line } — the line is what the log writes.
export function buyUpgrade(state, id) {
  const def = upgradeDef(id);
  if (!def) return { ok: false, line: null };
  if (state.upgrades[id]) return { ok: false, line: null };
  if (state.salvage < def.cost) {
    return { ok: false, line: { tag: 'WARN', text: def.name + ' needs ◆' + def.cost + '; salvage ◆' + state.salvage + '.' } };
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
