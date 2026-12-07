// shot-staging.js — deterministic scenes for the entry screenshots. Each
// scene stages a real mid-survey state (same state the game itself builds
// while playing) and freezes it, so the screenshots are honest renders of
// the game's own code at its most complete moments.

import { findSiteById } from './world-star-map.js';
import { plotCourseToSite } from './route-planner.js';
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

// COVER: mid-survey. Two tones aboard, an echo lane open, a priced course
// to BELLWETHER, the scan ring out, the front on the horizon, log full.
export function stageCoverScene(state) {
  state.mode = 'play';
  state.time = 54;
  setFrontForTime(state);
  markRecorded(state, 'nacre');
  markRecorded(state, 'quietus');
  openEchoLane(state, 'lane-nacre-bellwether');
  state.fuel = 68;
  state.hull = 92;
  setShip(state, 340, 262, 59, -39, true);
  selectAndPlot(state, 'bellwether');
  state.log = [
    { tag: 'SHIP', text: 'Launch confirmed. Noise front advancing.' },
    { tag: 'TONE', text: 'TIDEGLASS recorded at NACRE.' },
    { tag: 'LANE', text: 'Echo lane NACRE to BELLWETHER opened.' },
    { tag: 'QUIET', text: 'THE HELD NOTE recorded. Hull patched +20.' },
    { tag: 'CHART', text: 'Course plotted: BELLWETHER, about 5 fuel.' },
  ];
}

// SCAN: the scan answering — rings closing on BELLWETHER, arc at 78%.
export function stageScanScene(state) {
  stageCoverScene(state);
  state.time = 71;
  setFrontForTime(state);
  state.fuel = 62;
  setShip(state, 405, 250, 18, 5, false);
  state.scan.active = true;
  state.scan.siteId = 'bellwether';
  state.scan.progress = 0.78;
  state.scan.pulsePhase = 1.35;
  selectAndPlot(state, 'bellwether');
  state.log.push({ tag: 'SHIP', text: 'Scan started: BELLWETHER (-6 fuel).' });
}

// CHOICE: the mine belt is charted, fuel is low, a cache glows south —
// bend around the mines, detour for fuel, or push on to THORN.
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
    { tag: 'TONE', text: 'COPPER HUM recorded at BELLWETHER.' },
    { tag: 'CHART', text: 'Mine belt charted across the THORN line.' },
    { tag: 'TONE', text: 'BLUE LANTERN recorded at LUMEN.' },
    { tag: 'CACHE', text: 'Cache marked SE of LUMEN (+30).' },
    { tag: 'WARN', text: 'Fuel 24: cache detour, or push to THORN?' },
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
  setShip(state, 158, 352, -54, 3, true);
  state.selectedId = null;
  state.route = {
    targetId: 'home',
    points: [{ x: 158, y: 352 }, { x: 70, y: 360 }],
    fuelEstimate: 3,
  };
  state.banner = {
    title: '5 HARMONICS RECORDED',
    subtitle: 'Dock at the Home Beacon before the noise arrives.',
    color: '#75e0bb',
    until: state.time + 10,
  };
  state.log = [
    { tag: 'TONE', text: 'GLASS PRICK recorded at THORN.' },
    { tag: 'TONE', text: 'SHIVER CHIME recorded at KESTREL.' },
    { tag: 'LANE', text: 'Echo lane KESTREL to HOME opened.' },
    { tag: 'WARN', text: 'Fuel 9. Front 36s behind the ship.' },
    { tag: 'SHIP', text: 'Five harmonics aboard. Dock now.' },
  ];
}

export function stageShotScene(state, shot) {
  if (shot === 'cover') stageCoverScene(state);
  else if (shot === 'scan') stageScanScene(state);
  else if (shot === 'choice') stageChoiceScene(state);
  else if (shot === 'return') stageReturnScene(state);
  else return false;
  return true;
}
