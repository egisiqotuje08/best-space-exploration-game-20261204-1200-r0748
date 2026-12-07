// upgrades.js — the Choirworks fittings grid.
//
// Four one-time fittings, bought with salvage, each repricing a
// different leg of the survey: the Cantus Drive cheapens every course,
// the Long-Ear Array reaches further and holds a scan faster, Choir
// Plating raises the hull cap and halves mine damage, and the Cistern
// Scoop fattens every fuel cache. Every other system asks this module
// what the ship can currently do instead of reading the flags itself,
// so a fitting lands everywhere at once.

export const UPGRADE_DEFS = [
  {
    id: 'cantus-drive',
    name: 'Cantus Drive',
    short: 'DRIVE',
    cost: 32,
    benefit: 'Course fuel −20%',
  },
  {
    id: 'long-ear',
    name: 'Long-Ear Array',
    short: 'ARRAY',
    cost: 38,
    benefit: 'Scan 220px · hold 1.7s',
  },
  {
    id: 'choir-plating',
    name: 'Choir Plating',
    short: 'PLATING',
    cost: 30,
    benefit: 'Hull +25 · mines halved',
  },
  {
    id: 'cistern-scoop',
    name: 'Cistern Scoop',
    short: 'SCOOP',
    cost: 26,
    benefit: 'Cache +15F',
  },
];

export function createUpgradeState() {
  return {
    'cantus-drive': false,
    'long-ear': false,
    'choir-plating': false,
    'cistern-scoop': false,
  };
}

export function upgradeDef(id) {
  for (const def of UPGRADE_DEFS) {
    if (def.id === id) return def;
  }
  return null;
}

// ------------------------------------------------------- derived ship numbers

export function driveFuelFactor(state) {
  return state.upgrades['cantus-drive'] ? 0.8 : 1;
}

export function scanRange(state) {
  return state.upgrades['long-ear'] ? 220 : 170;
}

export function scanDuration(state) {
  return state.upgrades['long-ear'] ? 1.7 : 2.4;
}

export function maxHull(state) {
  return state.upgrades['choir-plating'] ? 125 : 100;
}

export function mineDamage(state) {
  return state.upgrades['choir-plating'] ? 12 : 25;
}

export function cacheBonus(state) {
  return state.upgrades['cistern-scoop'] ? 15 : 0;
}

// ------------------------------------------------------------------ purchase
//
// Returns { ok, line } — the line is a ship-log entry either way, so a
// refused fitting still tells the pilot why. Plating is fitted over a
// full hull refit: the ship leaves the Choirworks at its new cap.

export function buyUpgrade(state, id) {
  const def = upgradeDef(id);
  if (!def) {
    return { ok: false, line: { tag: 'WARN', text: 'No such fitting in the Choirworks.' } };
  }
  if (state.upgrades[id]) {
    return { ok: false, line: { tag: 'UPGRADE', text: def.name + ' is already fitted.' } };
  }
  if (state.salvage < def.cost) {
    return {
      ok: false,
      line: { tag: 'WARN', text: def.name + ' needs ◆' + def.cost + '; salvage ◆' + state.salvage + '.' },
    };
  }
  state.salvage -= def.cost;
  state.upgrades[id] = true;
  if (id === 'choir-plating') {
    state.hull = maxHull(state);
  }
  return {
    ok: true,
    line: { tag: 'UPGRADE', text: def.name + ' fitted: ' + def.benefit + '.' },
  };
}
