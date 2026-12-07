// shot-helpers.js — staging verbs for the entry screenshots: marking
// tones recorded, placing the ship, seeding trails, settling contracts
// — the same state the game itself builds while playing.

import { findSiteById } from './world-star-map.js';
import { plotCourseToSite } from './route-planner.js';

export function shotModeFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get('shot');
}

export function markRecorded(state, siteId) {
  const site = findSiteById(state.sites, siteId);
  site.recorded = true;
  site.swallowed = false;
  state.harmonics.push(site.tone);
  return site;
}

export function setShip(state, x, y, vx, vy, thrusting) {
  state.ship.x = x;
  state.ship.y = y;
  state.ship.vx = vx;
  state.ship.vy = vy;
  state.ship.angle = Math.atan2(vy, vx);
  state.ship.thrusting = thrusting;
  state.ship.thrustAngle = state.ship.angle;
}

export function selectAndPlot(state, siteId) {
  state.selectedId = siteId;
  const site = findSiteById(state.sites, siteId);
  state.route = plotCourseToSite(state, site);
}

// The front starts at x=975 and moves 2.2 px/s; staged scenes keep the
// clock and the front in agreement, and mark swallowed worlds honestly.

// The front starts at x=975 and moves 2.2 px/s; staged scenes keep the
// clock and the front in agreement, and mark swallowed worlds honestly.
export function setFrontForTime(state) {
  state.front.x = 975 - 2.2 * state.time;
  for (const site of state.sites) {
    // A recorded world's tone is already aboard; the front passing it
    // changes nothing the survey still needs.
    if (!site.recorded && state.front.x < site.x - 6) site.swallowed = true;
  }
}

// Seed the drift trail along an approach path, so the frozen frame shows
// the ship's recent motion the way live play would.

// Seed the drift trail along an approach path, so the frozen frame shows
// the ship's recent motion the way live play would.
export function seedTrail(state, fromX, fromY, bendX, bendY, count) {
  state.trail = [];
  const ship = state.ship;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const u = 1 - t;
    state.trail.push({
      x: u * u * fromX + 2 * u * t * bendX + t * t * ship.x,
      y: u * u * fromY + 2 * u * t * bendY + t * t * ship.y,
    });
  }
}

// Complete a board slot the way updateContracts would: pay nothing here
// (salvage is staged directly), count it done, refill from the queue.

// Complete a board slot the way updateContracts would: pay nothing here
// (salvage is staged directly), count it done, refill from the queue.
export function completeSlot(state, slotIndex) {
  state.contracts.done += 1;
  const next = state.contracts.queue.shift();
  if (next) state.contracts.slots[slotIndex] = next;
  else state.contracts.slots[slotIndex].status = 'done';
}

// COVER: one focal pair, centre-frame — MOTH riding the echo lane at
// speed into the ringed giant BELLWETHER, nose over its western limb,
// scan pulses answering at 68%. The last scan's answer is bannered:
// TIDEGLASS charted, the lane opened, and the ship is surfing it. Two
// tones aboard, Cantus Drive fitted, three contracts pulling, the
// market quoting, a derelict cache priced on the map.

export function stageBurst(state, x, y, color) {
  // A landing you can see: thirty tone sparks in three shells, big
  // enough to read when the sheet shrinks the frame.
  for (let i = 0; i < 30; i++) {
    const angle = (i / 30) * Math.PI * 2 + 0.4;
    const dist = 36 + (i % 3) * 26 + (i % 5) * 6;
    state.particles.push({
      x: x + Math.cos(angle) * dist,
      y: y + Math.sin(angle) * dist,
      vx: 0, vy: 0, life: 1.1, maxLife: 1.1, size: 2.8 + (i % 3) * 0.9, color,
    });
  }
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + 0.9;
    const dist = 96 + (i % 3) * 18;
    state.particles.push({
      x: x + Math.cos(angle) * dist,
      y: y + Math.sin(angle) * dist,
      vx: 0, vy: 0, life: 0.8, maxLife: 0.8, size: 2.2, color,
    });
  }
}

// CHOICE (kept for playtesting the low-fuel decision): the mine belt is
// charted, fuel is low, a cache glows south — bend around the mines,
// detour for fuel, or push on to THORN.

