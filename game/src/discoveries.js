// discoveries.js — what a recorded harmonic does to the map. Every tone
// changes the next decision: a lane opens, a danger is charted, a cache
// appears, the timetable resolves, or a quiet gap opens in the noise.
// Every tone also pays the Choir's tithe: salvage to spend in the
// Choirworks or on the market's moving prices.

import { findSiteById } from './world-star-map.js';

export const HARMONICS_TO_WIN = 5;
export const CACHE_FUEL = 30;
export const HARMONIC_SALVAGE = 8;

export function createCache(x, y, revealedBy) {
  return { x, y, radius: 15, taken: false, revealedBy, pulse: 0 };
}

// Record a site's harmonic and fire its discovery. Returns the log lines
// the ship computer writes, so the find lands in words as well as light.
export function recordHarmonic(state, site) {
  site.recorded = true;
  state.harmonics.push(site.tone);
  state.salvage += HARMONIC_SALVAGE;
  const lines = [
    { tag: 'TONE', text: site.tone + ' recorded at ' + site.name + '. +◆' + HARMONIC_SALVAGE },
  ];
  applyDiscoveryEffect(state, site, lines);
  return lines;
}

export function applyDiscoveryEffect(state, site, lines) {
  switch (site.id) {
    case 'nacre':
      openEchoLane(state, 'lane-nacre-bellwether');
      lines.push({ tag: 'LANE', text: 'Lane NACRE to BELLWETHER: half burn.' });
      break;
    case 'bellwether':
      state.minesRevealed = true;
      lines.push({ tag: 'CHART', text: 'Mine belt charted on the THORN line.' });
      break;
    case 'quietus':
      state.quietGap.until = state.time + 26;
      state.quietGap.y = state.ship.y;
      state.hull = Math.min(125, state.hull + 20);
      lines.push({ tag: 'QUIET', text: 'Quiet gap open 26s. Hull +20.' });
      break;
    case 'lumen':
      state.caches.push(createCache(560, 455, 'lumen'));
      lines.push({ tag: 'CACHE', text: 'Cache marked SE of LUMEN.' });
      break;
    case 'cinderwake':
      state.caches.push(createCache(320, 468, 'cinderwake'));
      lines.push({ tag: 'CACHE', text: 'Cache marked N of CINDERWAKE.' });
      break;
    case 'morrow': {
      const eddy = state.wells.find((w) => w.id === 'morrow-eddy');
      if (eddy) eddy.charted = true;
      lines.push({ tag: 'CHART', text: 'Cold eddy charted: ride its bend.' });
      break;
    }
    case 'vesper':
      state.frontTimetableKnown = true;
      lines.push({ tag: 'CHART', text: 'Front timetable known per site.' });
      break;
    case 'asterveil':
      state.allTonesNamed = true;
      lines.push({ tag: 'CHART', text: 'All tones named. Choose the fifth.' });
      break;
    case 'thorn':
      openEchoLane(state, 'lane-thorn-lumen');
      lines.push({ tag: 'LANE', text: 'Lane THORN to LUMEN open.' });
      break;
    case 'kestrel':
      openEchoLane(state, 'lane-kestrel-home');
      lines.push({ tag: 'LANE', text: 'Lane KESTREL to HOME open.' });
      break;
    default:
      break;
  }
}

export function openEchoLane(state, laneId) {
  const lane = state.lanes.find((l) => l.id === laneId);
  if (lane) lane.open = true;
}

// A cache is collected by flying through it: fuel now, at the market's
// current yield, so the same cache is worth more on a rising market.
export function collectTouchedCaches(state, fuelValue) {
  const ship = state.ship;
  const value = fuelValue === undefined ? CACHE_FUEL : fuelValue;
  const collected = [];
  for (const cache of state.caches) {
    if (cache.taken) continue;
    const dx = ship.x - cache.x;
    const dy = ship.y - cache.y;
    if (dx * dx + dy * dy < (cache.radius + 14) * (cache.radius + 14)) {
      cache.taken = true;
      state.fuel = Math.min(100, state.fuel + value);
      collected.push(cache);
    }
  }
  return collected;
}

export function harmonicsRemaining(state) {
  return Math.max(0, HARMONICS_TO_WIN - state.harmonics.length);
}

export function siteToneIsNamed(state, site) {
  return site.recorded || state.allTonesNamed;
}

export function selectedSite(state) {
  return state.selectedId ? findSiteById(state.sites, state.selectedId) : null;
}
