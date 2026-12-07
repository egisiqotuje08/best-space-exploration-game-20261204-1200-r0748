// What a recorded harmonic does to the map: a discovery, a market shift,
// and salvage to spend in the Choirworks or on the moving market.

import { findSiteById } from './world-star-map.js';
import { gainSalvage } from './upgrades.js';
import { bumpMarket } from './market.js';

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

  const gained = gainSalvage(state, HARMONIC_SALVAGE);
  state.lastSalvageGain = gained;
  const holdFull = gained < HARMONIC_SALVAGE ? ' (hold full)' : '';
  const lines = [
    {
      tag: 'TONE',
      text: site.tone + ' recorded at ' + site.name + '. +◆' + gained + holdFull,
    },
  ];

  const laneOpened = applyDiscoveryEffect(state, site, lines);
  bumpMarket(state, laneOpened ? 'lane open: tolls ease' : site.tone + ' repriced the Choir');
  return lines;
}

export function applyDiscoveryEffect(state, site, lines) {
  let laneOpened = false;

  switch (site.id) {
    case 'nacre':
      laneOpened = openEchoLane(state, 'lane-nacre-bellwether');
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
      laneOpened = openEchoLane(state, 'lane-thorn-lumen');
      lines.push({ tag: 'LANE', text: 'Lane THORN to LUMEN open.' });
      break;
    case 'kestrel':
      laneOpened = openEchoLane(state, 'lane-kestrel-home');
      lines.push({ tag: 'LANE', text: 'Lane KESTREL to HOME open.' });
      break;
    default:
      break;
  }

  return laneOpened;
}

// Returns true only when this call actually changes a closed lane to open.
export function openEchoLane(state, laneId) {
  const lane = state.lanes.find((item) => item.id === laneId);
  if (!lane || lane.open) return false;
  lane.open = true;
  return true;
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
