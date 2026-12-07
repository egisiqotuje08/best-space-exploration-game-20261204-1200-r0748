// discoveries.js — what a recorded harmonic changes.
//
// Recording a world's tone is never just a point: each discovery
// rewires the next decision. Nacre opens the lane north, Bellwether
// charts the mine belt so courses bend, Quietus buys a doorway in the
// noise and patches the hull, Lumen and Cinderwake mark fuel caches,
// Morrow publishes the front's timetable, Vesper names every tone and
// opens its lane, and the far worlds open the lanes that make the
// ride home cheaper than the ride out. Five harmonics win the survey.

import { distanceBetween, findSiteById } from './world-star-map.js';
import { maxHull } from './upgrades.js';

export const HARMONICS_TO_WIN = 5;
const HARMONIC_PAYOUT = 8;
const QUIET_GAP_SECONDS = 30;
const QUIETUS_HULL_PATCH = 15;
const CACHE_PICKUP_REACH = 16;

export function createCache(x, y, revealedBy) {
  return { x, y, radius: 15, taken: false, revealedBy, pulse: 0 };
}

function openLane(state, laneId) {
  const lane = state.lanes.find((candidate) => candidate.id === laneId);
  if (lane) lane.open = true;
}

// Apply one world's discovery effect, appending ship-log lines for
// whatever changed. Kept separate from recordHarmonic so staging can
// replay discoveries without re-paying the harmonic itself.
export function applyDiscoveryEffect(state, site, lines) {
  for (const well of state.wells) {
    if (well.siteId === site.id) well.charted = true;
  }
  switch (site.id) {
    case 'nacre':
      openLane(state, 'lane-nacre-bellwether');
      lines.push({ tag: 'LANE', text: 'Echo lane NACRE → BELLWETHER open.' });
      break;
    case 'bellwether':
      state.minesRevealed = true;
      lines.push({ tag: 'CHART', text: 'Mine belt charted on the THORN line.' });
      break;
    case 'quietus':
      state.quietGap = { until: state.time + QUIET_GAP_SECONDS, y: site.y };
      state.hull = Math.min(maxHull(state), state.hull + QUIETUS_HULL_PATCH);
      lines.push({ tag: 'QUIET', text: 'Quiet gap opened in the front. Hull patched +15.' });
      break;
    case 'lumen':
      state.caches.push(createCache(560, 455, 'lumen'));
      lines.push({ tag: 'CACHE', text: 'Fuel cache marked south-east of LUMEN.' });
      break;
    case 'cinderwake':
      state.caches.push(createCache(320, 468, 'cinderwake'));
      lines.push({ tag: 'CACHE', text: 'Fuel cache marked north of CINDERWAKE.' });
      break;
    case 'morrow':
      state.frontTimetableKnown = true;
      lines.push({ tag: 'CHART', text: 'Front timetable charted: noise ETAs on every world.' });
      break;
    case 'vesper':
      state.allTonesNamed = true;
      openLane(state, 'lane-bellwether-vesper');
      lines.push({ tag: 'CHART', text: 'Every tone named on the chart.' });
      lines.push({ tag: 'LANE', text: 'Echo lane BELLWETHER to VESPER open.' });
      break;
    case 'asterveil':
      openLane(state, 'lane-asterveil-thorn');
      lines.push({ tag: 'LANE', text: 'Echo lane ASTER VEIL to THORN open.' });
      break;
    case 'thorn':
      openLane(state, 'lane-thorn-kestrel');
      lines.push({ tag: 'LANE', text: 'Echo lane THORN to KESTREL open.' });
      break;
    case 'kestrel':
      openLane(state, 'lane-kestrel-home');
      lines.push({ tag: 'LANE', text: 'Echo lane KESTREL to HOME open.' });
      break;
    default:
      break;
  }
}

// Record a harmonic: the tone goes aboard, the salvage pays out, and
// the world's discovery rewires the chart. Returns the log lines.
export function recordHarmonic(state, site) {
  if (!site || site.recorded) return [];
  site.recorded = true;
  if (!state.harmonics.includes(site.tone)) {
    state.harmonics.push(site.tone);
  }
  state.salvage += HARMONIC_PAYOUT;
  const lines = [
    { tag: 'TONE', text: site.tone + ' recorded at ' + site.name + '. +◆' + HARMONIC_PAYOUT },
  ];
  applyDiscoveryEffect(state, site, lines);
  return lines;
}

// Scoop up every cache the ship is touching at the given fuel yield.
// Returns the caches collected this tick.
export function collectTouchedCaches(state, fuelAmount) {
  const collected = [];
  for (const cache of state.caches) {
    if (cache.taken) continue;
    const dist = distanceBetween(state.ship.x, state.ship.y, cache.x, cache.y);
    if (dist <= cache.radius + CACHE_PICKUP_REACH) {
      cache.taken = true;
      state.fuel = Math.min(100, state.fuel + fuelAmount);
      collected.push(cache);
    }
  }
  return collected;
}

export function selectedSite(state) {
  if (!state.selectedId) return null;
  return findSiteById(state.sites, state.selectedId);
}

export function harmonicsRemaining(state) {
  return Math.max(0, HARMONICS_TO_WIN - state.harmonics.length);
}
