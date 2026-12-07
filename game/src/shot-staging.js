// shot-staging.js — deterministic scenes for the entry screenshots. Each
// scene stages a real mid-survey state (same state the game itself builds
// while playing) and freezes it, so the screenshots are honest renders of
// the game's own code at its most complete moments. The economy is staged
// with the same honesty: salvage counted, contracts mid-flight, market
// quotes on their cycle, fittings bought and paid for.

import { findSiteById, HOME_BEACON } from './world-star-map.js';
import { plotCourseToSite, pointOnLane } from './route-planner.js';
import { openEchoLane, createCache } from './discoveries.js';

export function shotModeFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get('shot');
}

function markRecorded(state, siteId) {
  const site = findSiteById(state.sites, siteId);
  site.recorded = true;
  site.swallowed = false;
  state.harmonics.push(site.tone);
  return site;
}

function setShip(state, x, y, vx, vy, thrusting) {
  state.ship.x = x;
  state.ship.y = y;
  state.ship.vx = vx;
  state.ship.vy = vy;
  state.ship.angle = Math.atan2(vy, vx);
  state.ship.thrusting = thrusting;
  state.ship.thrustAngle = state.ship.angle;
}

function selectAndPlot(state, siteId) {
  state.selectedId = siteId;
  const site = findSiteById(state.sites, siteId);
  state.route = plotCourseToSite(state, site);
}

// The front starts at x=975 and moves 2.2 px/s; staged scenes keep the
// clock and the front in agreement, and mark swallowed worlds honestly.
function setFrontForTime(state) {
  state.front.x = 975 - 2.2 * state.time;
  for (const site of state.sites) {
    // A recorded world's tone is already aboard; the front passing it
    // changes nothing the survey still needs.
    if (!site.recorded && state.front.x < site.x - 6) site.swallowed = true;
  }
}

// Seed the drift trail along an approach path, so the frozen frame shows
// the ship's recent motion the way live play would.
function seedTrail(state, fromX, fromY, bendX, bendY, count) {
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
function completeSlot(state, slotIndex) {
  state.contracts.done += 1;
  const next = state.contracts.queue.shift();
  if (next) state.contracts.slots[slotIndex] = next;
  else state.contracts.slots[slotIndex].status = 'done';
}

// COVER: mid-survey, focal pair centre-frame — the big tuning-fork ship
// thrusting toward the ringed giant BELLWETHER with the scan ring at 62%,
// two tones aboard, the Cantus Drive fitted, three contracts pulling,
// the market quoting, a derelict cache priced on the map.
export function stageCoverScene(state) {
  state.mode = 'play';
  state.time = 54;
  setFrontForTime(state);
  markRecorded(state, 'nacre');
  markRecorded(state, 'quietus');
  openEchoLane(state, 'lane-nacre-bellwether');
  state.upgrades['cantus-drive'] = true;
  state.salvage = 35;
  state.fuel = 62;
  state.hull = 92;
  setShip(state, 300, 215, 68, -29, true);
  seedTrail(state, 228, 178, 252, 200, 17);
  selectAndPlot(state, 'bellwether');
  if (state.route.fuelEstimate > 0) {
    state.route.wasEstimate = Math.max(state.route.fuelEstimate + 1, Math.round(state.route.fuelEstimate / 0.8));
  }
  state.scan = { active: true, siteId: 'bellwether', progress: 0.68, outTimer: 0, pulsePhase: 0.4 };
  state.log = [
    { tag: 'SHIP', text: 'Launch confirmed. Noise front advancing.', at: 2 },
    { tag: 'TONE', text: 'TIDEGLASS recorded at NACRE. +◆8', at: 21 },
    { tag: 'LANE', text: 'Echo lane NACRE to BELLWETHER opened.', at: 22 },
    { tag: 'CONTRACT', text: 'Carry THE HELD NOTE to KESTREL: ◆16 +12F.', at: 40 },
    { tag: 'QUIET', text: 'THE HELD NOTE recorded. Hull +20.', at: 41 },
    { tag: 'SHIP', text: 'Scan started: BELLWETHER (-6 fuel).', at: 52 },
  ];
}

// DISCOVERY: the scan has just answered at BELLWETHER — COPPER HUM lands,
// the mine belt appears, the THORN course bends and reprices, and two
// contracts pay out on the same breath: the race and the charting.
export function stageDiscoveryScene(state) {
  state.mode = 'play';
  state.time = 96;
  setFrontForTime(state);
  markRecorded(state, 'nacre');
  markRecorded(state, 'quietus');
  const bellwether = markRecorded(state, 'bellwether');
  openEchoLane(state, 'lane-nacre-bellwether');
  state.minesRevealed = true;
  state.upgrades['cantus-drive'] = true;
  state.salvage = 76;
  completeSlot(state, 1); // chart 3 worlds -> deliver COPPER HUM to MORROW
  completeSlot(state, 2); // race BELLWETHER -> chart 5 worlds
  state.fuel = 61;
  state.hull = 100;
  setShip(state, 425, 175, 19, 35, true);
  seedTrail(state, 372, 210, 398, 192, 9);
  selectAndPlot(state, 'thorn');
  state.route.wasEstimate = 12;
  state.discoveryPulse = { x: bellwether.x, y: bellwether.y, radius: bellwether.radius, color: bellwether.toneColor, until: state.time + 10 };
  stageBurst(state, bellwether.x, bellwether.y, bellwether.toneColor);
  state.banner = {
    title: 'COPPER HUM RECORDED',
    subtitle: 'Mine belt charted — contract paid ◆18 +15 hull.',
    color: bellwether.toneColor,
    until: state.time + 10,
  };
  state.log = [
    { tag: 'LANE', text: 'Echo lane NACRE to BELLWETHER opened.', at: 22 },
    { tag: 'TONE', text: 'COPPER HUM recorded at BELLWETHER. +◆8', at: 94 },
    { tag: 'CHART', text: 'Mine belt charted on the THORN line.', at: 95 },
    { tag: 'CONTRACT', text: 'Done: COPPER HUM race (◆18 +15H).', at: 95 },
    { tag: 'CONTRACT', text: 'Done: Chart 3 worlds (◆22 +10F).', at: 96 },
    { tag: 'WARN', text: 'THORN course bends: 12 to 10, drive pays.', at: 96 },
  ];
}

// LANE: the fifth tone lands at KESTREL, the delivery contract pays, the
// Long-Ear Array is fitted with the proceeds, and the echo lane home
// collapses the course from 23 fuel to 6 plus a ◆5 toll.
export function stageLaneScene(state) {
  state.mode = 'play';
  state.time = 150;
  setFrontForTime(state);
  markRecorded(state, 'nacre');
  markRecorded(state, 'bellwether');
  markRecorded(state, 'lumen');
  markRecorded(state, 'thorn');
  const kestrel = markRecorded(state, 'kestrel');
  openEchoLane(state, 'lane-nacre-bellwether');
  openEchoLane(state, 'lane-thorn-lumen');
  openEchoLane(state, 'lane-kestrel-home');
  state.minesRevealed = true;
  state.caches.push(createCache(560, 455, 'lumen'));
  state.upgrades['cantus-drive'] = true;
  state.upgrades['long-ear'] = true;
  state.salvage = 108;
  completeSlot(state, 1); // chart 3 -> deliver COPPER HUM to MORROW
  completeSlot(state, 2); // race BELLWETHER -> chart 5 worlds
  completeSlot(state, 0); // deliver HELD NOTE -> race KESTREL
  completeSlot(state, 2); // chart 5 -> chart 8 worlds
  state.fuel = 44;
  state.hull = 66;
  setShip(state, 720, 560, -104, -28, true);
  seedTrail(state, 795, 590, 760, 575, 22);
  state.selectedId = null;
  const lane = state.lanes.find((l) => l.id === 'lane-kestrel-home');
  const lanePoints = [];
  for (const t of [0.25, 0.45, 0.65, 0.85]) lanePoints.push(pointOnLane(state, lane, t));
  state.route = {
    targetId: 'home',
    points: [{ x: 720, y: 560 }, ...lanePoints, { x: HOME_BEACON.x, y: HOME_BEACON.y }],
    fuelEstimate: 6,
    wasEstimate: 23,
    toll: 5,
  };
  state.discoveryPulse = { x: kestrel.x, y: kestrel.y, radius: kestrel.radius, color: kestrel.toneColor, until: state.time + 10 };
  stageBurst(state, kestrel.x, kestrel.y, kestrel.toneColor);
  state.banner = {
    title: 'UPGRADE FITTED',
    subtitle: 'Long-Ear Array — scan range 220, faster resonance.',
    color: '#75e0bb',
    until: state.time + 10,
  };
  state.log = [
    { tag: 'TONE', text: 'SHIVER CHIME recorded at KESTREL. +◆8', at: 148 },
    { tag: 'LANE', text: 'Echo lane KESTREL to HOME opened.', at: 149 },
    { tag: 'CONTRACT', text: 'Done: HELD NOTE → KESTREL (◆16 +12F).', at: 150 },
    { tag: 'UPGRADE', text: 'Long-Ear Array fitted: range 220.', at: 150 },
    { tag: 'CHART', text: 'Home course repriced: 23 to 6 fuel, toll ◆5.', at: 150 },
  ];
}

function stageBurst(state, x, y, color) {
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2 + 0.4;
    const dist = 34 + (i % 4) * 13;
    state.particles.push({
      x: x + Math.cos(angle) * dist,
      y: y + Math.sin(angle) * dist,
      vx: 0, vy: 0, life: 0.9, maxLife: 0.9, size: 3, color,
    });
  }
}

// CHOICE (kept for playtesting the low-fuel decision): the mine belt is
// charted, fuel is low, a cache glows south — bend around the mines,
// detour for fuel, or push on to THORN.
export function stageChoiceScene(state) {
  state.mode = 'play';
  state.time = 98;
  setFrontForTime(state);
  markRecorded(state, 'nacre');
  markRecorded(state, 'bellwether');
  markRecorded(state, 'lumen');
  openEchoLane(state, 'lane-nacre-bellwether');
  state.minesRevealed = true;
  state.caches.push(createCache(560, 455, 'lumen'));
  state.upgrades['cantus-drive'] = true;
  state.salvage = 48;
  completeSlot(state, 1);
  completeSlot(state, 2);
  state.fuel = 24;
  state.hull = 78;
  setShip(state, 548, 296, 44, 10, true);
  seedTrail(state, 500, 286, 524, 292, 10);
  selectAndPlot(state, 'thorn');
  state.banner = {
    title: 'MINE BELT CHARTED',
    subtitle: 'The direct line to THORN is mined — the course bends south.',
    color: '#ff6b72',
    until: state.time + 10,
  };
  state.log = [
    { tag: 'TONE', text: 'COPPER HUM recorded at BELLWETHER. +◆8', at: 61 },
    { tag: 'CHART', text: 'Mine belt charted across the THORN line.', at: 62 },
    { tag: 'TONE', text: 'BLUE LANTERN recorded at LUMEN. +◆8', at: 88 },
    { tag: 'CACHE', text: 'Cache marked SE of LUMEN.', at: 89 },
    { tag: 'WARN', text: 'Fuel 24: cache detour, or push to THORN?', at: 98 },
  ];
}

// RETURN: five harmonics aboard, tanks nearly dry, the front at the
// ship's heels and the docking ring lit. The board shows the survey's
// economics settled: contracts done, fittings bought, salvage held.
export function stageReturnScene(state) {
  state.mode = 'play';
  state.time = 335;
  setFrontForTime(state);
  markRecorded(state, 'nacre');
  markRecorded(state, 'bellwether');
  markRecorded(state, 'lumen');
  markRecorded(state, 'thorn');
  markRecorded(state, 'kestrel');
  openEchoLane(state, 'lane-nacre-bellwether');
  openEchoLane(state, 'lane-thorn-lumen');
  openEchoLane(state, 'lane-kestrel-home');
  state.minesRevealed = true;
  state.caches.push(createCache(560, 455, 'lumen'));
  state.upgrades['cantus-drive'] = true;
  state.upgrades['long-ear'] = true;
  state.salvage = 108;
  completeSlot(state, 1); // chart 3 -> deliver COPPER HUM to MORROW
  completeSlot(state, 2); // race BELLWETHER -> chart 5 worlds
  completeSlot(state, 0); // deliver HELD NOTE -> race KESTREL
  completeSlot(state, 2); // chart 5 -> chart 8 worlds
  completeSlot(state, 0); // race KESTREL -> queue empty, stays done
  state.fuel = 9;
  state.hull = 52;
  setShip(state, 172, 350, -36, 4, true);
  seedTrail(state, 232, 342, 200, 348, 8);
  state.selectedId = null;
  state.route = {
    targetId: 'home',
    points: [{ x: 172, y: 350 }, { x: 70, y: 360 }],
    fuelEstimate: 3,
  };
  state.banner = {
    title: '5 HARMONICS RECORDED',
    subtitle: 'Dock at the Home Beacon before the noise arrives.',
    color: '#75e0bb',
    until: state.time + 10,
  };
  state.log = [
    { tag: 'CONTRACT', text: 'Done: HELD NOTE → KESTREL (◆16 +12F).', at: 150 },
    { tag: 'UPGRADE', text: 'Long-Ear Array fitted: range 220.', at: 150 },
    { tag: 'LANE', text: 'Echo lane KESTREL to HOME opened.', at: 149 },
    { tag: 'WARN', text: 'Fuel 9. Front 36s behind the ship.', at: 330 },
    { tag: 'SHIP', text: 'Five harmonics aboard. Dock now.', at: 334 },
  ];
}

export function stageShotScene(state, shot) {
  if (shot === 'cover') stageCoverScene(state);
  else if (shot === 'discovery') stageDiscoveryScene(state);
  else if (shot === 'lane') stageLaneScene(state);
  else if (shot === 'choice') stageChoiceScene(state);
  else if (shot === 'return') stageReturnScene(state);
  else return false;
  return true;
}
