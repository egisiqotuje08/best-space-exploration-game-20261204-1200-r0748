// dissonance-front.js — the deadline with a face: a wall of noise eating
// the system from the east. It swallows sites, chews hull in its warning
// band, and ends the survey if it reaches the Home Beacon.

import { HOME_BEACON } from './world-star-map.js';

export const FRONT = {
  startX: 975,
  speed: 2.2,          // px per second, westward
  bandWidth: 46,       // warning band ahead of the edge
  bandDamage: 12,      // hull per second inside the band
  quietGapHalf: 38,    // half-height of the QUIETUS safe gap
};

export function createFrontState() {
  return { x: FRONT.startX, jagged: buildJaggedEdge() };
}

// A fixed jagged profile so the front looks like static, not a ruler line.
export function buildJaggedEdge() {
  let seed = 977;
  const next = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const points = [];
  for (let y = 0; y <= 720; y += 24) {
    points.push({ y, offset: (next() - 0.5) * 18 });
  }
  return points;
}

export function advanceDissonanceFront(state, dt) {
  state.front.x -= FRONT.speed * dt;
  return state.front.x <= HOME_BEACON.x;
}

export function frontEtaSeconds(state) {
  return Math.max(0, (state.front.x - HOME_BEACON.x) / FRONT.speed);
}

export function siteSwallowEta(state, site) {
  return Math.max(0, (state.front.x - site.x) / FRONT.speed);
}

// Sites the noise has passed are gone: unscannable, drawn as ghosts, and
// any lane anchored to them stops being a promise.
export function swallowPassedSites(state) {
  const swallowed = [];
  for (const site of state.sites) {
    if (!site.swallowed && state.front.x < site.x - 6) {
      site.swallowed = true;
      swallowed.push(site);
      if (state.scan.active && state.scan.siteId === site.id) {
        state.scan.active = false;
        state.scan.progress = 0;
      }
    }
  }
  return swallowed;
}

export function shipInNoiseBand(state) {
  const ship = state.ship;
  if (ship.x < state.front.x - FRONT.bandWidth) return false;
  if (inQuietGap(state, ship.y)) return false;
  return true;
}

export function inQuietGap(state, y) {
  if (state.time > state.quietGap.until) return false;
  return Math.abs(y - state.quietGap.y) <= FRONT.quietGapHalf;
}

// Hull damage from the band, returned so the caller can log and sound it.
export function applyNoiseBandDamage(state, dt) {
  if (!shipInNoiseBand(state)) return 0;
  const damage = FRONT.bandDamage * dt;
  state.hull = Math.max(0, state.hull - damage);
  return damage;
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return String(minutes).padStart(2, '0') + ':' + String(rest).padStart(2, '0');
}
