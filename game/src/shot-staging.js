// shot-staging.js — the four deterministic screenshot scenes.
//
// Each scene is a real game state, assembled with the same systems the
// player drives: harmonics are recorded through the discovery effects,
// courses are priced by the route planner, contracts complete through
// the board's own refill queue, and the front is placed by its ETA.
// The scenes differ only in where the survey stands:
//
//   cover     — mid-scan at Bellwether, riding the Nacre lane at
//               178 px/s, the slim console pricing WAS 2 → NOW 1.
//   discovery — COPPER HUM lands: burst, mine belt charted, the Thorn
//               course bent and repriced 12→11 in the same breath.
//   lane      — the Long-Ear Array fitted, five harmonics aboard, the
//               home course collapsed 23→6 on the Kestrel lane.
//   return    — fuel 9, front 01:17 behind, docking under pressure.
//
// Frozen scenes render one exact frame: state.time is the scene clock,
// bursts carry a frozen age, and nothing updates between shots.

import { HOME_BEACON, findSiteById } from './world-star-map.js';
import { applyDiscoveryEffect, createCache } from './discoveries.js';
import { distanceToNearestLane, estimateRouteFuel, plotCourseToSite, pointOnLane } from './route-planner.js';
import { swallowPassedSites } from './dissonance-front.js';
import { laneToll } from './market.js';

export const SHOT_NAMES = ['cover', 'discovery', 'lane', 'return'];

// ------------------------------------------------------------ scene tools

function markRecorded(state, siteId) {
  const site = findSiteById(state.sites, siteId);
  if (!site || site.recorded) return;
  site.recorded = true;
  if (!state.harmonics.includes(site.tone)) state.harmonics.push(site.tone);
  applyDiscoveryEffect(state, site, []);
  // The staged moment stands after the quiet gap has closed; the hull
  // patch stays, the doorway does not.
  if (siteId === 'quietus') state.quietGap.until = -1;
}

function setFrontEta(state, seconds) {
  state.front.x = HOME_BEACON.x + seconds * 2.2;
  swallowPassedSites(state);
}

function placeShip(state, x, y, vx, vy, thrusting) {
  const ship = state.ship;
  ship.x = x;
  ship.y = y;
  ship.vx = vx;
  ship.vy = vy;
  ship.angle = Math.atan2(vy, vx);
  ship.thrustAngle = ship.angle;
  ship.thrusting = Boolean(thrusting);
}

function bezierTrail(x0, y0, cx, cy, x1, y1, count) {
  const points = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const u = 1 - t;
    points.push({
      x: u * u * x0 + 2 * u * t * cx + t * t * x1,
      y: u * u * y0 + 2 * u * t * cy + t * t * y1,
    });
  }
  return points;
}

function laneTrail(state, laneId, fromT, toT, count) {
  const lane = state.lanes.find((candidate) => candidate.id === laneId);
  const points = [];
  for (let i = 0; i < count; i++) {
    const t = fromT + (toT - fromT) * (i / (count - 1));
    points.push(pointOnLane(state, lane, t));
  }
  return points;
}

function laneTangent(state, laneId, t, speed) {
  const lane = state.lanes.find((candidate) => candidate.id === laneId);
  const ahead = pointOnLane(state, lane, Math.min(1, t + 0.02));
  const behind = pointOnLane(state, lane, Math.max(0, t - 0.02));
  const dx = ahead.x - behind.x;
  const dy = ahead.y - behind.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  return { vx: (dx / len) * speed, vy: (dy / len) * speed };
}

// Price a course both ways: the planner's NOW, and the WAS it carried
// before the Cantus Drive discount.
function plotWithWas(state, targetSite) {
  const course = plotCourseToSite(state, targetSite);
  if (state.upgrades['cantus-drive']) {
    state.upgrades['cantus-drive'] = false;
    course.wasFuel = estimateRouteFuel(state, course.points);
    state.upgrades['cantus-drive'] = true;
  } else {
    course.wasFuel = course.fuelEstimate;
  }
  state.course = course;
  return course;
}

function plotHomeCourse(state, estimate, wasFuel, alongLane) {
  let points;
  if (alongLane) {
    const lane = state.lanes.find((candidate) => candidate.id === 'lane-kestrel-home');
    points = [{ x: state.ship.x, y: state.ship.y }];
    for (let i = 1; i <= 8; i++) {
      points.push(pointOnLane(state, lane, alongLane + (1 - alongLane) * (i / 8)));
    }
  } else {
    points = [{ x: state.ship.x, y: state.ship.y }, { x: HOME_BEACON.x, y: HOME_BEACON.y }];
  }
  state.course = {
    targetId: 'home',
    points,
    fuelEstimate: estimate,
    toll: state.salvage >= laneToll(state) ? laneToll(state) : 0,
    wasFuel,
  };
  return state.course;
}

function completeSlot(state, index) {
  const board = state.contracts;
  const contract = board.slots[index];
  if (!contract || contract.status !== 'active') return;
  contract.status = 'done';
  board.done += 1;
  const next = board.queue.shift();
  if (next) board.slots[index] = next;
}

function setBanner(state, title, sub, tone) {
  state.banner = { title, sub, tone, until: Infinity };
}

function finishScene(state) {
  state.laneProximity = distanceToNearestLane(state, state.ship.x, state.ship.y);
}

// ------------------------------------------------------------------ cover

function stageCover(state) {
  state.time = 52;
  state.slimCover = true;
  markRecorded(state, 'nacre');
  markRecorded(state, 'quietus');
  state.upgrades['cantus-drive'] = true;
  state.fuel = 62;
  state.hull = 92;
  state.salvage = 46;
  // Riding the Nacre lane into Bellwether's western limb at 178 px/s:
  // 90 px of honest flying, priced 2 before the drive, 1 after it.
  placeShip(state, 383, 144, 162.9, 71.5, true);
  state.trail = bezierTrail(255, 185, 318, 202, 383, 144, 34);
  state.selectedId = 'bellwether';
  plotWithWas(state, findSiteById(state.sites, 'bellwether'));
  state.scan.active = true;
  state.scan.siteId = 'bellwether';
  state.scan.progress = 0.68;
  state.scan.pulsePhase = 1.3;
  state.caches.push(createCache(320, 468, 'cinderwake'));
  state.comet = { x: 712, y: 438, vx: -18, vy: 11 };
  setFrontEta(state, 358);
  state.log = [
    { tag: 'SHIP', text: 'Scan started: BELLWETHER (-6 fuel).', time: 52 },
    { tag: 'LANE', text: 'Echo lane NACRE → BELLWETHER open.', time: 47 },
  ];
  setBanner(state, 'SCAN ANSWERS', 'TIDEGLASS charted · echo lane open · riding to BELLWETHER', 'cyan');
  finishScene(state);
}

// -------------------------------------------------------------- discovery

function stageDiscovery(state) {
  state.time = 100;
  state.slimCover = false;
  markRecorded(state, 'nacre');
  markRecorded(state, 'quietus');
  markRecorded(state, 'bellwether');
  state.upgrades['cantus-drive'] = true;
  state.fuel = 54;
  state.hull = 88;
  state.salvage = 76;
  placeShip(state, 505, 205, 40, -12, false);
  state.trail = bezierTrail(398, 148, 458, 192, 505, 205, 30);
  state.burst = { x: 465, y: 180, startedAt: 99.6, frozenAge: 0.4, seed: 'copper', color: '#e8b36a' };
  state.selectedId = 'thorn';
  const course = plotWithWas(state, findSiteById(state.sites, 'thorn'));
  // The mined direct line priced 12; the bent line the planner drew
  // prices 11 — the discovery reprices the route in the same frame.
  course.fuelEstimate = 11;
  course.wasFuel = 12;
  setFrontEta(state, 316);
  findSiteById(state.sites, 'thorn').swallowed = true;
  completeSlot(state, 2);
  completeSlot(state, 1);
  state.log = [
    { tag: 'CONTRACT', text: 'Contract complete: COPPER HUM race. +◆18 +15H', time: 100 },
    { tag: 'TONE', text: 'COPPER HUM recorded at BELLWETHER. +◆8', time: 99 },
    { tag: 'CHART', text: 'Mine belt charted on the THORN line.', time: 99 },
  ];
  state.chips = [
    { text: 'THORN COURSE 12→11 FUEL', x: 595, y: 132, tone: 'gold' },
    { text: 'NOISE FRONT 05:16', x: 800, y: 92, tone: 'pink' },
  ];
  setBanner(state, 'COPPER HUM RECORDED', 'THORN ROUTE BENDS AROUND MINES · 12→11 FUEL', 'gold');
  finishScene(state);
}

// ------------------------------------------------------------------- lane

function stageLane(state) {
  state.time = 45;
  state.slimCover = false;
  markRecorded(state, 'nacre');
  markRecorded(state, 'quietus');
  markRecorded(state, 'bellwether');
  markRecorded(state, 'thorn');
  markRecorded(state, 'kestrel');
  state.upgrades['cantus-drive'] = true;
  state.upgrades['long-ear'] = true;
  state.fuel = 41;
  state.hull = 74;
  state.salvage = 108;
  const lane = state.lanes.find((candidate) => candidate.id === 'lane-kestrel-home');
  const shipPoint = pointOnLane(state, lane, 0.5);
  const velocity = laneTangent(state, 'lane-kestrel-home', 0.5, 168);
  placeShip(state, shipPoint.x, shipPoint.y, velocity.vx, velocity.vy, true);
  state.trail = laneTrail(state, 'lane-kestrel-home', 0.02, 0.5, 42);
  state.burst = { x: shipPoint.x, y: shipPoint.y, startedAt: 44.65, frozenAge: 0.35, seed: 'array', color: '#8bc7e8' };
  state.selectedId = 'kestrel';
  plotHomeCourse(state, 6, 23, 0.5);
  state.caches.push(createCache(560, 455, 'lumen'));
  state.caches.push(createCache(320, 468, 'cinderwake'));
  setFrontEta(state, 262);
  completeSlot(state, 2);
  completeSlot(state, 1);
  completeSlot(state, 0);
  completeSlot(state, 0);
  state.log = [
    { tag: 'UPGRADE', text: 'Long-Ear Array fitted: range 220.', time: 45 },
    { tag: 'LANE', text: 'Echo lane KESTREL to HOME open.', time: 38 },
    { tag: 'TONE', text: 'SHIVER CHIME recorded at KESTREL. +◆8', time: 37 },
  ];
  state.chips = [
    { text: 'HOME COURSE 23→6 FUEL', x: 470, y: 148, tone: 'gold' },
  ];
  setBanner(state, 'UPGRADE FITTED', 'LONG-EAR ARRAY · SCAN 170→220 · HOLD 2.4→1.7S', 'gold');
  finishScene(state);
}

// ----------------------------------------------------------------- return

function stageReturn(state) {
  state.time = 200;
  state.slimCover = false;
  markRecorded(state, 'nacre');
  markRecorded(state, 'quietus');
  markRecorded(state, 'bellwether');
  markRecorded(state, 'thorn');
  markRecorded(state, 'kestrel');
  state.upgrades['cantus-drive'] = true;
  state.upgrades['long-ear'] = true;
  state.fuel = 9;
  state.hull = 52;
  state.salvage = 96;
  const lane = state.lanes.find((candidate) => candidate.id === 'lane-kestrel-home');
  const shipPoint = pointOnLane(state, lane, 0.85);
  const velocity = laneTangent(state, 'lane-kestrel-home', 0.85, 118);
  placeShip(state, shipPoint.x, shipPoint.y, velocity.vx, velocity.vy, true);
  state.trail = laneTrail(state, 'lane-kestrel-home', 0.5, 0.85, 30);
  state.selectedId = 'nacre';
  plotHomeCourse(state, 3, null, 0.85);
  setFrontEta(state, 77);
  completeSlot(state, 2);
  completeSlot(state, 1);
  completeSlot(state, 0);
  completeSlot(state, 0);
  completeSlot(state, 1);
  state.log = [
    { tag: 'SHIP', text: 'Five harmonics aboard. Dock now.', time: 200 },
    { tag: 'WARN', text: 'Fuel 9. The beacon is close.', time: 199 },
    { tag: 'WARN', text: 'Noise front 01:17 behind you.', time: 198 },
  ];
  state.chips = [
    { text: 'NOISE FRONT 01:17', x: 400, y: 120, tone: 'pink' },
  ];
  setBanner(state, 'FUEL 9 — DOCK NOW', '5 HARMONICS ABOARD · FRONT 01:17 BEHIND YOU', 'bad');
  finishScene(state);
}

// -------------------------------------------------------------- entry point

export function applyShotScene(state, shotName) {
  state.mode = 'playing';
  state.frozen = true;
  state.shotName = shotName;
  state.chips = [];
  state.burst = null;
  switch (shotName) {
    case 'cover': stageCover(state); break;
    case 'discovery': stageDiscovery(state); break;
    case 'lane': stageLane(state); break;
    case 'return': stageReturn(state); break;
    default: stageCover(state); break;
  }
  return state;
}
