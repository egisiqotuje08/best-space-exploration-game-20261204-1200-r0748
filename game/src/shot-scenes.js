// shot-scenes.js — the five deterministic screenshot scenes: cover,
// discovery, lane, choice, return. Each freezes a real mid-survey
// state at its most complete moment; the economy is staged honestly.

import { HOME_BEACON } from './world-star-map.js';
import { pointOnLane } from './route-planner.js';
import { openEchoLane, createCache } from './discoveries.js';
import { markRecorded, setShip, selectAndPlot, setFrontForTime, seedTrail, completeSlot, stageBurst } from './shot-helpers.js';

// COVER: one focal pair, centre-frame — MOTH riding the echo lane at
// speed into the ringed giant BELLWETHER, nose over its western limb
// with the giant's centre and rings clear east of the hull,
// scan pulses answering at 68%. The last scan's answer is bannered:
// TIDEGLASS charted, the lane opened, and the ship is surfing it. Two
// tones aboard, Cantus Drive fitted, three contracts pulling, the
// market quoting, a derelict cache priced on the map.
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
  // On the lane, at lane speed, heading along its tangent into the giant.
  const lane = state.lanes.find((l) => l.id === 'lane-nacre-bellwether');
  const shipPoint = pointOnLane(state, lane, 0.60);
  const aheadPoint = pointOnLane(state, lane, 0.64);
  const tangentLen = Math.hypot(aheadPoint.x - shipPoint.x, aheadPoint.y - shipPoint.y) || 1;
  const laneSpeed = 178;
  setShip(
    state, shipPoint.x, shipPoint.y,
    ((aheadPoint.x - shipPoint.x) / tangentLen) * laneSpeed,
    ((aheadPoint.y - shipPoint.y) / tangentLen) * laneSpeed,
    true
  );
  state.laneProximity = 0;
  // The drift trail lies along the lane curve itself: a comet tail on
  // the current the ship is riding.
  state.trail = [];
  for (let i = 0; i < 24; i++) {
    state.trail.push(pointOnLane(state, lane, 0.16 + (0.44 * i) / 23));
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
    { tag: 'LANE', text: 'Echo lane NACRE to BELLWETHER opened.', at: 47 },
    { tag: 'SHIP', text: 'Scan started: BELLWETHER (-6 fuel).', at: 52 },
  ];
}

// DISCOVERY: the scan has just answered at BELLWETHER — COPPER HUM lands,
// the mine belt appears, the THORN course bends and reprices, and two
// contracts pay out on the same breath: the race and the charting.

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
  setShip(state, 386, 164, 40, 14, true);
  seedTrail(state, 300, 112, 348, 140, 12);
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
  for (let i = 0; i < 24; i++) {
    state.trail.push(pointOnLane(state, lane, 0.06 + (0.56 * i) / 23));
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
