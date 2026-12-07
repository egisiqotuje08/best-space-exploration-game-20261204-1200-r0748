// dissonance-front.js — the wall of noise eating the system.
//
// The Dissonance advances west at a constant 2.2 px/s behind a jagged
// edge. Worlds east of the edge are swallowed; the Home Beacon's ETA
// is the run's master clock, and losing the beacon ends the survey.
// Quietus can buy a doorway in the wall (the quiet gap) where the
// noise does not burn the hull. Everything here is deterministic: the
// edge profile is a fixed wave, so swallow moments never reshuffle.

import { HOME_BEACON } from './world-star-map.js';

export const FRONT_SPEED = 2.2;
const FRONT_START_X = HOME_BEACON.x + 360 * FRONT_SPEED;
const NOISE_DAMAGE_PER_SECOND = 7;
const QUIET_GAP_HALF_HEIGHT = 38;

export function createFrontState() {
  const jagged = [];
  for (let i = 0; i <= 18; i++) {
    const offset = Math.round(Math.sin(i * 2.7) * 9 + Math.cos(i * 1.3) * 5);
    jagged.push({ y: i * 40, offset: Math.max(-13, Math.min(13, offset)) });
  }
  return { x: FRONT_START_X, jagged };
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return String(minutes).padStart(2, '0') + ':' + String(rest).padStart(2, '0');
}

export function frontEtaSeconds(state) {
  return Math.max(0, (state.front.x - HOME_BEACON.x) / FRONT_SPEED);
}

export function siteSwallowEta(state, site) {
  return Math.max(0, (site.x - state.front.x) / FRONT_SPEED);
}

function edgeOffsetAt(state, y) {
  let best = state.front.jagged[0];
  for (const point of state.front.jagged) {
    if (Math.abs(point.y - y) < Math.abs(best.y - y)) best = point;
  }
  return best.offset;
}

// Advance the wall one tick. Returns true on the tick the front
// reaches the Home Beacon — the survey's hard deadline.
export function advanceDissonanceFront(state, dt) {
  state.front.x -= FRONT_SPEED * dt;
  return state.front.x <= HOME_BEACON.x;
}

// Mark every world the edge has passed. Returns the newly swallowed
// sites so the caller can log and banner them.
export function swallowPassedSites(state) {
  const swallowed = [];
  for (const site of state.sites) {
    if (site.swallowed) continue;
    if (site.x > state.front.x + edgeOffsetAt(state, site.y)) {
      site.swallowed = true;
      swallowed.push(site);
    }
  }
  return swallowed;
}

// The noise band burns hull east of the edge. The quiet gap — a
// doorway Quietus opens for half a minute — is the one safe crossing.
// Returns the damage dealt this tick (0 when the ship is safe).
export function applyNoiseBandDamage(state, dt) {
  const ship = state.ship;
  if (ship.x <= state.front.x + edgeOffsetAt(state, ship.y)) return 0;
  const gap = state.quietGap;
  if (gap && state.time <= gap.until && Math.abs(ship.y - gap.y) <= QUIET_GAP_HALF_HEIGHT) {
    return 0;
  }
  const damage = NOISE_DAMAGE_PER_SECOND * dt;
  state.hull = Math.max(0, state.hull - damage);
  return damage;
}
