// shot-staging.js — deterministic scenes for the entry screenshots. Each
// scene stages a real mid-survey state (same state the game itself builds
// while playing) and freezes it, so the screenshots are honest renders of
// the game's own code at its most complete moments.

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
    if (state.front.x < site.x - 6) site.swallowed = true;
  }
}

// COVER: mid-survey, focal pair centre-frame — the big tuning-fork ship
// thrusting toward the ringed giant BELLWETHER, its SCAN button lit, two
// tones aboard, an echo lane open, the front on the horizon, log full.
export function stageCoverScene(state) {
  state.mode = 'play';
  state.time = 54;
  setFrontForTime(state);
  markRecorded(state, 'nacre');
  markRecorded(state, 'quietus');
  openEchoLane(state, 'lane-nacre-bellwether');
  state.fuel = 68;
  state.hull = 92;
  setShip(state, 312, 246, 68, -29, true);
  selectAndPlot(state, 'bellwether');
  state.log = [
    { tag: 'SHIP', text: 'Launch confirmed. Noise front advancing.', at: 2 },
    { tag: 'TONE', text: 'TIDEGLASS recorded at NACRE.', at: 21 },
    { tag: 'LANE', text: 'Echo lane NACRE to BELLWETHER opened.', at: 22 },
    { tag: 'QUIET', text: 'THE HELD NOTE recorded. Hull +20.', at: 41 },
    { tag: 'CHART', text: 'Course plotted: BELLWETHER, about 6 fuel.', at: 52 },
  ];
}

// DISCOVERY: the scan has just answered at BELLWETHER — COPPER HUM lands,
// the mine belt appears, and the THORN course is repriced and bent south.
// The route change is the story: new danger, new price, new line.
export function stageDiscoveryScene(state) {
  state.mode = 'play';
  state.time = 96;
  setFrontForTime(state);
  markRecorded(state, 'nacre');
  markRecorded(state, 'quietus');
  const bellwether = markRecorded(state, 'bellwether');
  openEchoLane(state, 'lane-nacre-bellwether');
  state.minesRevealed = true;
  state.fuel = 57;
  state.hull = 92;
  setShip(state, 425, 175, 19, 35, true);
  selectAndPlot(state, 'thorn');
  state.route.wasEstimate = 10;
  state.discoveryPulse = { x: bellwether.x, y: bellwether.y, radius: bellwether.radius, color: bellwether.toneColor, until: state.time + 10 };
  stageBurst(state, bellwether.x, bellwether.y, bellwether.toneColor);
  state.banner = {
    title: 'COPPER HUM RECORDED',
    subtitle: 'Mine belt charted — the THORN course bends south.',
    color: bellwether.toneColor,
    until: state.time + 10,
  };
  state.log = [
    { tag: 'LANE', text: 'Echo lane NACRE to BELLWETHER opened.', at: 22 },
    { tag: 'TONE', text: 'COPPER HUM recorded at BELLWETHER.', at: 94 },
    { tag: 'CHART', text: 'Mine belt charted on the THORN line.', at: 95 },
    { tag: 'WARN', text: 'THORN course repriced: 10 to 12 fuel.', at: 96 },
  ];
}

// LANE: the fifth tone lands at KESTREL and the echo lane home opens —
// the home course collapses from 23 fuel to 7. A different world, a
// different route, the survey suddenly winnable.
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
  state.fuel = 31;
  state.hull = 66;
  setShip(state, 698, 518, -52, -14, true);
  state.selectedId = null;
  const lane = state.lanes.find((l) => l.id === 'lane-kestrel-home');
  const lanePoints = [];
  for (const t of [0.25, 0.45, 0.65, 0.85]) lanePoints.push(pointOnLane(state, lane, t));
  state.route = {
    targetId: 'home',
    points: [{ x: 698, y: 518 }, ...lanePoints, { x: HOME_BEACON.x, y: HOME_BEACON.y }],
    fuelEstimate: 7,
    wasEstimate: 23,
  };
  state.discoveryPulse = { x: kestrel.x, y: kestrel.y, radius: kestrel.radius, color: kestrel.toneColor, until: state.time + 10 };
  stageBurst(state, kestrel.x, kestrel.y, kestrel.toneColor);
  state.banner = {
    title: 'SHIVER CHIME RECORDED',
    subtitle: 'Echo lane to HOME open — course 23 to 7 fuel.',
    color: kestrel.toneColor,
    until: state.time + 10,
  };
  state.log = [
    { tag: 'TONE', text: 'GLASS PRICK recorded at THORN.', at: 121 },
    { tag: 'TONE', text: 'SHIVER CHIME recorded at KESTREL.', at: 148 },
    { tag: 'LANE', text: 'Echo lane KESTREL to HOME opened.', at: 149 },
    { tag: 'CHART', text: 'Home course repriced: 23 to 7 fuel.', at: 150 },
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
  state.fuel = 24;
  state.hull = 78;
  setShip(state, 548, 296, 44, 10, true);
  selectAndPlot(state, 'thorn');
  state.banner = {
    title: 'MINE BELT CHARTED',
    subtitle: 'The direct line to THORN is mined — the course bends south.',
    color: '#ff6b72',
    until: state.time + 10,
  };
  state.log = [
    { tag: 'TONE', text: 'COPPER HUM recorded at BELLWETHER.', at: 61 },
    { tag: 'CHART', text: 'Mine belt charted across the THORN line.', at: 62 },
    { tag: 'TONE', text: 'BLUE LANTERN recorded at LUMEN.', at: 88 },
    { tag: 'CACHE', text: 'Cache marked SE of LUMEN (+30).', at: 89 },
    { tag: 'WARN', text: 'Fuel 24: cache detour, or push to THORN?', at: 98 },
  ];
}

// RETURN: five harmonics aboard, tanks nearly dry, the front at the
// ship's heels and the docking ring lit.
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
  state.fuel = 9;
  state.hull = 47;
  setShip(state, 172, 350, -54, 2, true);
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
    { tag: 'TONE', text: 'GLASS PRICK recorded at THORN.', at: 121 },
    { tag: 'TONE', text: 'SHIVER CHIME recorded at KESTREL.', at: 148 },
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
