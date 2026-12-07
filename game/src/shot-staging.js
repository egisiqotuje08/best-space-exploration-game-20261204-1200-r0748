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

// COVER: one focal pair, centre-frame — MOTH riding the echo lane at
// speed into the ringed giant BELLWETHER, nose over its western limb,
// scan pulses answering at 68%. The last scan's answer is bannered:
// TIDEGLASS charted, the lane opened, and the ship is surfing it. Two
// tones aboard, Cantus Drive fitted, three contracts pulling, the
// market quoting, a derelict cache priced on the map. The cover console
// is the slim one (state.slimCover): title, objective, harmonics,
// resources, front clock, the BELLWETHER card, one contract line, one
// market line and the two-line log — the full board and Choirworks
// carry their evidence in the discovery and lane shots instead.
export function stageCoverScene(state) {
  state.mode = 'play';
  state.slimCover = true;
  state.time = 54;
  setFrontForTime(state);
  markRecorded(state, 'nacre');
  markRecorded(state, 'quietus');
  openEchoLane(state, 'lane-nacre-bellwether');
  state.upgrades['cantus-drive'] = true;
  state.salvage = 35;
  state.fuel = 62;
  state.hull = 92;
  // On the lane, at lane speed, heading along its tangent into the
  // giant — nose over the western limb, plume clear of NACRE's disc.
  const lane = state.lanes.find((l) => l.id === 'lane-nacre-bellwether');
  const shipPoint = pointOnLane(state, lane, 0.71);
  const aheadPoint = pointOnLane(state, lane, 0.75);
  const tangentLen = Math.hypot(aheadPoint.x - shipPoint.x, aheadPoint.y - shipPoint.y) || 1;
  const laneSpeed = 178;
  setShip(
    state, shipPoint.x, shipPoint.y,
    ((aheadPoint.x - shipPoint.x) / tangentLen) * laneSpeed,
    ((aheadPoint.y - shipPoint.y) / tangentLen) * laneSpeed,
    true
  );
  state.laneProximity = 0;
  // The drift trail lies along the lane curve itself: a long comet
  // tail on the current the ship is riding, starting clear of NACRE.
  // Thirty-four points: the live trail keeps the last 2.9 seconds of
  // flight, and this is that flight, seeded whole.
  state.trail = [];
  for (let i = 0; i < 34; i++) {
    state.trail.push(pointOnLane(state, lane, 0.02 + (0.69 * i) / 33));
  }
  selectAndPlot(state, 'bellwether');
  if (state.route.fuelEstimate > 0) {
    state.route.wasEstimate = Math.max(state.route.fuelEstimate + 1, Math.round(state.route.fuelEstimate / 0.8));
  }
  state.scan = { active: true, siteId: 'bellwether', progress: 0.68, outTimer: 0, pulsePhase: 0.4 };
  state.banner = {
    title: 'SCAN ANSWERS',
    subtitle: 'TIDEGLASS charted · echo lane open · riding to BELLWETHER',
    color: '#65e6e0',
    until: state.time + 10,
  };
  state.log = [
    { tag: 'SHIP', text: 'Launch confirmed. Noise front advancing.', at: 2 },
    { tag: 'QUIET', text: 'THE HELD NOTE recorded. Hull +20.', at: 30 },
    { tag: 'CONTRACT', text: 'Carry THE HELD NOTE to KESTREL: ◆16 +12F.', at: 40 },
    { tag: 'TONE', text: 'TIDEGLASS recorded at NACRE. +◆8', at: 46 },
    { tag: 'LANE', text: 'Echo lane NACRE → BELLWETHER open.', at: 47 },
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
  setShip(state, 352, 172, 40, 14, true);
  seedTrail(state, 268, 130, 312, 154, 12);
  selectAndPlot(state, 'thorn');
  state.route.wasEstimate = 12;
  state.discoveryPulse = { x: bellwether.x, y: bellwether.y, radius: bellwether.radius, color: bellwether.toneColor, until: state.time + 10 };
  stageBurst(state, bellwether.x, bellwether.y, bellwether.toneColor);
  state.banner = {
    title: 'COPPER HUM RECORDED',
    subtitle: 'THORN ROUTE BENDS AROUND MINES · 12→11 FUEL',
    color: bellwether.toneColor,
    major: true,
    until: state.time + 10,
  };
  state.log = [
    { tag: 'LANE', text: 'Echo lane NACRE to BELLWETHER opened.', at: 22 },
    { tag: 'TONE', text: 'COPPER HUM recorded at BELLWETHER. +◆8', at: 94 },
    { tag: 'CHART', text: 'Mine belt charted on the THORN line.', at: 95 },
    { tag: 'CONTRACT', text: 'Done: COPPER HUM race (◆18 +15H).', at: 95 },
    { tag: 'CONTRACT', text: 'Done: Chart 3 worlds (◆22 +10F).', at: 96 },
    { tag: 'WARN', text: 'THORN course bends: 12 to 11, drive pays.', at: 96 },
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
  state.caches.push(createCache(578, 455, 'lumen'));
  state.upgrades['cantus-drive'] = true;
  state.upgrades['long-ear'] = true;
  state.salvage = 108;
  completeSlot(state, 1); // chart 3 -> deliver COPPER HUM to MORROW
  completeSlot(state, 2); // race BELLWETHER -> chart 5 worlds
  completeSlot(state, 0); // deliver HELD NOTE -> race KESTREL
  completeSlot(state, 2); // chart 5 -> chart 8 worlds
  state.fuel = 44;
  state.hull = 66;
  // Mid-curve on the home lane, nose along the tangent, the drift
  // trail lying on the current behind the ship — riding, not parked
  // on KESTREL's disc.
  const lane = state.lanes.find((l) => l.id === 'lane-kestrel-home');
  const shipPoint = pointOnLane(state, lane, 0.62);
  const aheadPoint = pointOnLane(state, lane, 0.66);
  const tangentLen = Math.hypot(aheadPoint.x - shipPoint.x, aheadPoint.y - shipPoint.y) || 1;
  const laneSpeed = 168;
  setShip(
    state, shipPoint.x, shipPoint.y,
    ((aheadPoint.x - shipPoint.x) / tangentLen) * laneSpeed,
    ((aheadPoint.y - shipPoint.y) / tangentLen) * laneSpeed,
    true
  );
  state.laneProximity = 0;
  state.trail = [];
  for (let i = 0; i < 34; i++) {
    state.trail.push(pointOnLane(state, lane, 0.02 + (0.6 * i) / 33));
  }
  state.selectedId = null;
  const lanePoints = [];
  for (const t of [0.72, 0.86]) lanePoints.push(pointOnLane(state, lane, t));
  state.route = {
    targetId: 'home',
    points: [{ x: shipPoint.x, y: shipPoint.y }, ...lanePoints, { x: HOME_BEACON.x, y: HOME_BEACON.y }],
    fuelEstimate: 6,
    wasEstimate: 23,
    toll: 5,
  };
  state.discoveryPulse = { x: kestrel.x, y: kestrel.y, radius: kestrel.radius, color: kestrel.toneColor, until: state.time + 10 };
  stageBurst(state, kestrel.x, kestrel.y, kestrel.toneColor);
  state.banner = {
    title: 'UPGRADE FITTED',
    subtitle: 'LONG-EAR ARRAY · SCAN 170→220 · HOLD 2.4→1.7S',
    color: '#75e0bb',
    major: true,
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
  // A landing you can see: sixty-four tone sparks in four shells out
  // to 168px, big enough to read when the sheet shrinks the frame.
  for (let i = 0; i < 44; i++) {
    const angle = (i / 44) * Math.PI * 2 + 0.4;
    const dist = 36 + (i % 4) * 26 + (i % 5) * 6;
    state.particles.push({
      x: x + Math.cos(angle) * dist,
      y: y + Math.sin(angle) * dist,
      vx: 0, vy: 0, life: 1.1, maxLife: 1.1, size: 2.8 + (i % 3) * 0.9, color,
    });
  }
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2 + 0.9;
    const dist = 132 + (i % 3) * 18;
    state.particles.push({
      x: x + Math.cos(angle) * dist,
      y: y + Math.sin(angle) * dist,
      vx: 0, vy: 0, life: 0.8, maxLife: 0.8, size: 2.4, color,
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
  state.caches.push(createCache(578, 455, 'lumen'));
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
  state.caches.push(createCache(578, 455, 'lumen'));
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
  // On final approach: just outside the docking ring, burning for
  // home with a long drift trail behind and the guide lights lit.
  setShip(state, 172, 346, -58, 6, true);
  seedTrail(state, 318, 318, 244, 332, 18);
  state.selectedId = null;
  state.route = {
    targetId: 'home',
    points: [{ x: 172, y: 346 }, { x: 70, y: 360 }],
    fuelEstimate: 3,
  };
  state.banner = {
    title: 'FUEL 9 — DOCK NOW',
    subtitle: '5 HARMONICS ABOARD · FRONT 01:17 BEHIND YOU',
    color: '#ff6b72',
    major: true,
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
