// main-game.js — the survey itself: state, loop, and wiring.
//
// This module owns the run. It builds the game state from the system
// catalogue, steps the simulation (flight, scan, discoveries, contracts,
// market, front), resolves clicks against worlds and console buttons,
// charges lane tolls as the ship enters a current, and decides the win
// and the losses. Rendering is delegated: render-map.js draws the chart,
// hud-panels.js the full console, hud-cover.js the slim cover console.
//
// Two headless doors ride along for the entry's own verification:
// ?shot=<name> renders one frozen staging scene, and ?test=1 drives
// the real simulation through seventeen scripted checks and writes the
// verdict into #test-results and the document title.

import {
  HOME_BEACON,
  createEchoLaneDefinitions,
  createGravityWells,
  createMineBelt,
  createSiteCatalogue,
  createStarfield,
  distanceBetween,
  findSiteById,
} from './world-star-map.js';
import {
  SHIP,
  createSurveyShip,
  resolveSiteCollisions,
  shipSpeed,
  stepShipFlight,
  updateStrandedWatch,
} from './ship-flight.js';
import {
  beginHarmonicScan,
  createScanState,
  nearestScannableSite,
  updateHarmonicScan,
} from './scan-pulse.js';
import { HARMONICS_TO_WIN, collectTouchedCaches, recordHarmonic } from './discoveries.js';
import { distanceToNearestLane, estimateRouteFuel, plotCourseToSite, pointOnLane } from './route-planner.js';
import { cacheYield, createMarket, homeFuelDeal, laneToll, marketQuotes, updateMarket } from './market.js';
import {
  contractRewardText,
  contractTargetSite,
  createContractBoard,
  updateContracts,
} from './contracts.js';
import {
  buyUpgrade,
  cacheBonus,
  createUpgradeState,
  maxHull,
  mineDamage,
  scanRange,
  upgradeDef,
} from './upgrades.js';
import {
  advanceDissonanceFront,
  applyNoiseBandDamage,
  createFrontState,
  swallowPassedSites,
} from './dissonance-front.js';
import {
  bindKeyboardAndMouse,
  consumeOneShotInputs,
  createInputState,
  cycleSelectedSite,
  pickSiteAtPoint,
  readThrustVector,
} from './input-controls.js';
import {
  createSoundBank,
  playCachePickup,
  playHarmonicChord,
  playHullHit,
  playLoseDrone,
  playNoiseWarning,
  playScanLost,
  playScanRise,
  playThrustHum,
  playWinChoir,
  unlockAudio,
} from './sound-synth.js';
import { drawEndOverlay, drawStarMap, drawTitleOverlay } from './render-map.js';
import { drawFullHud } from './hud-panels.js';
import { drawSlimHud } from './hud-cover.js';
import { applyShotScene } from './shot-staging.js';

// Where the survey points next after each discovery lands: the find
// itself suggests the following move, so the course never goes stale.
const NEXT_AFTER_DISCOVERY = {
  nacre: 'bellwether',
  bellwether: 'thorn',
  quietus: 'lumen',
  lumen: 'cinderwake',
  cinderwake: 'morrow',
  morrow: 'vesper',
  vesper: 'asterveil',
  asterviel: 'thorn',
  thorn: 'kestrel',
  kestrel: 'home',
};

// ------------------------------------------------------------------- state

export function createGameState() {
  const state = {
    time: 0,
    mode: 'title',
    frozen: false,
    slimCover: false,
    shotName: null,
    sites: createSiteCatalogue().map((site) => ({ ...site, recorded: false, swallowed: false })),
    wells: createGravityWells(),
    lanes: createEchoLaneDefinitions().map((lane) => ({ ...lane, open: false })),
    mines: createMineBelt(),
    minesRevealed: false,
    caches: [],
    stars: createStarfield(240),
    ship: createSurveyShip(),
    trail: [],
    fuel: SHIP.fuel,
    hull: SHIP.hull,
    salvage: 20,
    harmonics: [],
    upgrades: createUpgradeState(),
    scan: createScanState(),
    course: null,
    selectedId: 'nacre',
    front: createFrontState(),
    quietGap: { until: -1, y: 0 },
    frontTimetableKnown: false,
    allTonesNamed: false,
    market: createMarket(),
    contracts: createContractBoard(),
    log: [],
    banner: null,
    chips: [],
    burst: null,
    laneProximity: Infinity,
    laneCharge: { laneId: null, inside: false },
    derelict: { x: 258, y: 348 },
    comet: { x: 830, y: 470, vx: -17, vy: 10 },
    hudHits: [],
    loseReason: '',
    refuelTimer: 0,
    dockLogDone: false,
    noiseWarnTimer: 0,
    swallowBannerAt: -10,
  };
  replotCourse(state);
  return state;
}

function addLog(state, tag, text) {
  state.log.unshift({ tag, text, time: state.time });
  if (state.log.length > 14) state.log.length = 14;
}

function showBanner(state, title, sub, tone, seconds) {
  state.banner = { title, sub, tone, until: state.time + (seconds || 4) };
}

// ------------------------------------------------------------------ course

function priceWas(state, points, nowEstimate) {
  if (!state.upgrades['cantus-drive']) return nowEstimate;
  state.upgrades['cantus-drive'] = false;
  const was = estimateRouteFuel(state, points);
  state.upgrades['cantus-drive'] = true;
  return was;
}

function plotHomeCourse(state) {
  const points = [
    { x: state.ship.x, y: state.ship.y },
    { x: HOME_BEACON.x, y: HOME_BEACON.y },
  ];
  const estimate = estimateRouteFuel(state, points);
  const toll = state.salvage >= laneToll(state) && distanceToNearestLane(state, (points[0].x + points[1].x) / 2, (points[0].y + points[1].y) / 2) < 30
    ? laneToll(state)
    : 0;
  state.course = {
    targetId: 'home',
    points,
    fuelEstimate: estimate,
    toll,
    wasFuel: priceWas(state, points, estimate),
  };
}

function replotCourse(state) {
  if (state.course && state.course.targetId === 'home' && state.harmonics.length >= HARMONICS_TO_WIN) {
    plotHomeCourse(state);
    return;
  }
  const site = state.selectedId ? findSiteById(state.sites, state.selectedId) : null;
  if (!site) {
    if (state.harmonics.length >= HARMONICS_TO_WIN) plotHomeCourse(state);
    return;
  }
  const course = plotCourseToSite(state, site);
  course.wasFuel = priceWas(state, course.points, course.fuelEstimate);
  state.course = course;
}

function selectSite(state, site) {
  if (!site) return;
  state.selectedId = site.id;
  replotCourse(state);
}

function nearestUnrecordedSite(state) {
  let best = null;
  let bestDist = Infinity;
  for (const site of state.sites) {
    if (site.recorded || site.swallowed) continue;
    const dist = distanceBetween(state.ship.x, state.ship.y, site.x, site.y);
    if (dist < bestDist) {
      best = site;
      bestDist = dist;
    }
  }
  return best;
}

function chooseNextTarget(state, fromSite) {
  if (state.harmonics.length >= HARMONICS_TO_WIN) {
    plotHomeCourse(state);
    return;
  }
  const suggestedId = NEXT_AFTER_DISCOVERY[fromSite.id];
  const suggested = suggestedId && suggestedId !== 'home' ? findSiteById(state.sites, suggestedId) : null;
  if (suggested && !suggested.recorded && !suggested.swallowed) {
    selectSite(state, suggested);
    return;
  }
  const nearest = nearestUnrecordedSite(state);
  if (nearest) selectSite(state, nearest);
}

// -------------------------------------------------------------------- scan

function tryStartScan(state, sound) {
  const selected = state.selectedId ? findSiteById(state.sites, state.selectedId) : null;
  let site = selected && !selected.recorded && !selected.swallowed ? selected : null;
  if (!site || distanceBetween(state.ship.x, state.ship.y, site.x, site.y) > scanRange(state)) {
    site = nearestScannableSite(state) || site;
  }
  if (!site) {
    addLog(state, 'WARN', 'No world in scan range. Fly closer.');
    return false;
  }
  if (state.fuel < 6) {
    addLog(state, 'WARN', 'Scan needs 6 fuel; tanks hold ' + Math.floor(state.fuel) + '.');
    return false;
  }
  selectSite(state, site);
  if (!beginHarmonicScan(state, site)) {
    addLog(state, 'WARN', site.name + ' is out of scan range (' + scanRange(state) + 'px).');
    return false;
  }
  addLog(state, 'SHIP', 'Scan started: ' + site.name + ' (-6 fuel).');
  playScanRise(sound);
  return true;
}

function completeScan(state, site, sound) {
  const lines = recordHarmonic(state, site);
  for (const line of lines) addLog(state, line.tag, line.text);
  state.burst = { x: site.x, y: site.y, startedAt: state.time, seed: site.id + '-' + Math.round(state.time), color: site.toneColor };
  playHarmonicChord(sound);
  if (state.harmonics.length >= HARMONICS_TO_WIN) {
    showBanner(state, 'FIVE HARMONICS ABOARD', 'DOCK AT THE HOME BEACON — BEFORE THE NOISE', 'gold', 5);
    addLog(state, 'SHIP', 'Five harmonics aboard. Dock now.');
  } else {
    showBanner(state, site.tone + ' RECORDED', site.discovery.toUpperCase(), 'gold', 4);
  }
  chooseNextTarget(state, site);
}

// ------------------------------------------------------------------- lanes

function nearestOpenLane(state) {
  let best = null;
  let bestDist = Infinity;
  for (const lane of state.lanes) {
    if (!lane.open) continue;
    for (let i = 0; i <= 24; i++) {
      const point = pointOnLane(state, lane, i / 24);
      const dist = distanceBetween(state.ship.x, state.ship.y, point.x, point.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = lane;
      }
    }
  }
  return { lane: best, dist: bestDist };
}

// The toll is charged once per lane entry, when the purse can cover it.
// Broke pilots ride free and burn full — the planner prices both ways.
function chargeLaneToll(state, sound) {
  const { lane, dist } = nearestOpenLane(state);
  state.laneProximity = dist;
  if (lane && dist < 22) {
    if (!state.laneCharge.inside || state.laneCharge.laneId !== lane.id) {
      state.laneCharge = { laneId: lane.id, inside: true };
      const toll = laneToll(state);
      if (state.salvage >= toll) {
        state.salvage -= toll;
        addLog(state, 'LANE', 'Echo lane toll ◆' + toll + ' paid. Half burn.');
        playCachePickup(sound);
        replotCourse(state);
      } else {
        addLog(state, 'WARN', 'Toll ◆' + toll + ' unpaid: full burn in the lane.');
      }
    }
  } else if (dist > 34) {
    state.laneCharge.inside = false;
    state.laneCharge.laneId = null;
  }
}

// ------------------------------------------------------------------- mines

function checkMineStrikes(state, sound) {
  if (!state.minesRevealed) return;
  const ship = state.ship;
  for (const mine of state.mines) {
    if (!mine.alive) continue;
    const dist = distanceBetween(ship.x, ship.y, mine.x, mine.y);
    if (dist < mine.radius + SHIP.radius + 2) {
      mine.alive = false;
      const damage = mineDamage(state);
      state.hull = Math.max(0, state.hull - damage);
      const nx = dist > 0.01 ? (ship.x - mine.x) / dist : 1;
      const ny = dist > 0.01 ? (ship.y - mine.y) / dist : 0;
      ship.vx = nx * 60;
      ship.vy = ny * 60;
      state.burst = { x: mine.x, y: mine.y, startedAt: state.time, seed: mine.id, color: '#ff6b6b' };
      addLog(state, 'WARN', 'Mine strike! Hull -' + damage + '.');
      playHullHit(sound);
    }
  }
}

// ----------------------------------------------------------------- docking

export function updateDocking(state) {
  const dist = distanceBetween(state.ship.x, state.ship.y, HOME_BEACON.x, HOME_BEACON.y);
  if (dist <= HOME_BEACON.dockRadius && state.harmonics.length >= HARMONICS_TO_WIN) {
    state.mode = 'won';
    return 'won';
  }
  return null;
}

function updateHomeRefuel(state, dt, sound) {
  const dist = distanceBetween(state.ship.x, state.ship.y, HOME_BEACON.x, HOME_BEACON.y);
  if (dist > HOME_BEACON.dockRadius + 16) {
    state.dockLogDone = false;
    state.refuelTimer = 0;
    return;
  }
  if (state.harmonics.length >= HARMONICS_TO_WIN) return;
  state.refuelTimer += dt;
  if (state.refuelTimer < 0.4) return;
  state.refuelTimer = 0;
  if (state.fuel >= 100) return;
  const deal = homeFuelDeal(state);
  if (state.salvage < deal.cost) {
    if (!state.dockLogDone) {
      addLog(state, 'WARN', 'Home fuel needs ◆' + deal.cost + ' per ' + deal.fuel + 'F; salvage ◆' + state.salvage + '.');
      state.dockLogDone = true;
    }
    return;
  }
  state.salvage -= deal.cost;
  state.fuel = Math.min(100, state.fuel + deal.fuel);
  playCachePickup(sound);
  if (!state.dockLogDone) {
    addLog(state, 'MARKET', 'Home fuel: +' + deal.fuel + 'F for ◆' + deal.cost + ' (' + deal.rate + 'F/◆).');
    state.dockLogDone = true;
  }
}

function buyFuelAtHome(state, sound) {
  const dist = distanceBetween(state.ship.x, state.ship.y, HOME_BEACON.x, HOME_BEACON.y);
  if (dist > 60) {
    addLog(state, 'WARN', 'Fuel is sold at the Home Beacon. Fly home first.');
    return;
  }
  const deal = homeFuelDeal(state);
  if (state.salvage < deal.cost) {
    addLog(state, 'WARN', 'Home fuel needs ◆' + deal.cost + '; salvage ◆' + state.salvage + '.');
    return;
  }
  if (state.fuel >= 100) {
    addLog(state, 'SHIP', 'Tanks already full.');
    return;
  }
  state.salvage -= deal.cost;
  state.fuel = Math.min(100, state.fuel + deal.fuel);
  addLog(state, 'MARKET', 'Home fuel: +' + deal.fuel + 'F for ◆' + deal.cost + '.');
  playCachePickup(sound);
}

// ------------------------------------------------------------------ update

function recordTrail(state) {
  const ship = state.ship;
  const last = state.trail[state.trail.length - 1];
  if (!last || distanceBetween(ship.x, ship.y, last.x, last.y) > 3) {
    state.trail.push({ x: ship.x, y: ship.y, t: state.time });
  }
  state.trail = state.trail.filter((point) => state.time - point.t <= 2.9);
  if (state.trail.length > 140) state.trail.splice(0, state.trail.length - 140);
}

function loseRun(state, reason, sound) {
  state.mode = 'lost';
  state.loseReason = reason;
  addLog(state, 'WARN', reason);
  playLoseDrone(sound);
}

function updateSimulation(state, thrust, dt, sound) {
  state.time += dt;
  stepShipFlight(state, thrust, dt);
  playThrustHum(sound, state.ship.thrusting);
  recordTrail(state);

  const bumped = resolveSiteCollisions(state);
  if (bumped) {
    state.hull = Math.max(0, state.hull - 5);
    addLog(state, 'WARN', 'Hull scrape at ' + bumped.name + '. -5H');
    playHullHit(sound);
  }

  chargeLaneToll(state, sound);

  const scanningId = state.scan.active ? state.scan.siteId : null;
  const scanResult = updateHarmonicScan(state, dt);
  if (scanResult === 'complete' && scanningId) {
    const site = findSiteById(state.sites, scanningId);
    if (site) completeScan(state, site, sound);
  } else if (scanResult === 'lost') {
    addLog(state, 'WARN', 'Scan lost: drifted out of range.');
    playScanLost(sound);
  }

  const collected = collectTouchedCaches(state, cacheYield(state) + cacheBonus(state));
  for (const cache of collected) {
    addLog(state, 'CACHE', 'Cache collected: +' + (cacheYield(state) + cacheBonus(state)) + ' fuel.');
    playCachePickup(sound);
  }

  checkMineStrikes(state, sound);

  const frontReachedHome = advanceDissonanceFront(state, dt);
  const swallowed = swallowPassedSites(state);
  for (const site of swallowed) {
    addLog(state, 'WARN', site.name + ' swallowed by the noise.');
    if (state.time - state.swallowBannerAt > 3) {
      showBanner(state, 'WORLD SWALLOWED', site.name + ' IS GONE — THE FRONT DOES NOT WAIT', 'bad', 2.6);
      state.swallowBannerAt = state.time;
    }
    if (state.selectedId === site.id) {
      const next = nearestUnrecordedSite(state);
      if (next) selectSite(state, next);
    }
  }

  const bandDamage = applyNoiseBandDamage(state, dt);
  if (bandDamage > 0) {
    state.noiseWarnTimer -= dt;
    if (state.noiseWarnTimer <= 0) {
      addLog(state, 'WARN', 'Noise band! Hull burning. Get west.');
      playNoiseWarning(sound);
      state.noiseWarnTimer = 2.2;
    }
  }

  const marketLine = updateMarket(state);
  if (marketLine) addLog(state, marketLine.tag, marketLine.text);

  const contractEvents = updateContracts(state);
  for (const event of contractEvents) {
    if (event.type === 'complete') {
      const reward = contractRewardText(event.contract);
      addLog(state, 'CONTRACT', 'Contract complete: ' + event.title + '. ' + reward);
      showBanner(state, 'CONTRACT COMPLETE', event.title.toUpperCase() + ' · ' + reward, 'gold', 3.2);
      playHarmonicChord(sound);
    } else {
      addLog(state, 'WARN', 'Contract failed: ' + event.title + '.');
    }
  }

  updateHomeRefuel(state, dt, sound);
  replotCourse(state);

  state.comet.x += state.comet.vx * dt;
  state.comet.y += state.comet.vy * dt;
  if (state.comet.x < -120 || state.comet.y > 840) {
    state.comet = { x: 860, y: 430, vx: -17, vy: 10 };
  }

  if (updateDocking(state) === 'won') {
    addLog(state, 'SHIP', 'Docked. The choir is whole.');
    playWinChoir(sound);
    playThrustHum(sound, false);
    return;
  }
  if (frontReachedHome) {
    loseRun(state, 'The Dissonance swallowed the Home Beacon.', sound);
  } else if (state.hull <= 0) {
    loseRun(state, 'The hull gave out under the noise.', sound);
  } else if (updateStrandedWatch(state, dt)) {
    loseRun(state, 'Stranded: tanks dry and nothing left to scan.', sound);
  }
}

// ------------------------------------------------------------------- input

function launchRun(state, sound) {
  state.mode = 'playing';
  addLog(state, 'SHIP', 'Survey launched. Record 5 harmonics.');
  showBanner(state, 'THE QUIET CHOIR', 'RECORD 5 HARMONICS — DOCK HOME BEFORE THE NOISE', 'cyan', 3.4);
  playScanRise(sound);
}

function handleHudHit(state, hit, sound) {
  if (hit.kind === 'scan') {
    tryStartScan(state, sound);
  } else if (hit.kind === 'next') {
    const next = cycleSelectedSite(state);
    if (next) selectSite(state, next);
  } else if (hit.kind === 'fuel') {
    buyFuelAtHome(state, sound);
  } else if (hit.kind === 'contract') {
    const contract = state.contracts.slots[hit.index];
    if (contract) {
      const target = contractTargetSite(state, contract);
      if (target) {
        selectSite(state, target);
        addLog(state, 'CONTRACT', 'Course plotted: ' + target.name + '.');
      }
    }
  } else if (hit.kind === 'upgrade') {
    const result = buyUpgrade(state, hit.id);
    const def = upgradeDef(hit.id);
    if (result.ok) {
      if (result.line) addLog(state, result.line.tag, result.line.text);
      state.burst = { x: state.ship.x, y: state.ship.y, startedAt: state.time, seed: hit.id, color: '#8bc7e8' };
      showBanner(state, 'UPGRADE FITTED', def.name.toUpperCase() + ' · ' + def.benefit.toUpperCase(), 'gold', 3.4);
      playHarmonicChord(sound);
      replotCourse(state);
    } else if (result.line) {
      addLog(state, result.line.tag, result.line.text);
    }
  }
}

function handleClick(state, point, sound) {
  if (state.mode === 'title') {
    launchRun(state, sound);
    return 'launch';
  }
  if (state.mode === 'won' || state.mode === 'lost') {
    return 'restart';
  }
  if (state.mode !== 'playing') return null;
  if (point.x >= 900) {
    for (const hit of state.hudHits) {
      if (point.x >= hit.x && point.x <= hit.x + hit.w && point.y >= hit.y && point.y <= hit.y + hit.h) {
        handleHudHit(state, hit, sound);
        return null;
      }
    }
    return null;
  }
  if (distanceBetween(point.x, point.y, HOME_BEACON.x, HOME_BEACON.y) < 62) {
    plotHomeCourse(state);
    addLog(state, 'SHIP', 'Course plotted: HOME BEACON.');
    return null;
  }
  const site = pickSiteAtPoint(state, point);
  if (site) selectSite(state, site);
  return null;
}

// ------------------------------------------------------------------ render

function renderFrame(ctx, state) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  drawStarMap(ctx, state);
  if (state.slimCover) drawSlimHud(ctx, state);
  else drawFullHud(ctx, state);
  if (state.mode === 'title') drawTitleOverlay(ctx, state);
  if (state.mode === 'won' || state.mode === 'lost') drawEndOverlay(ctx, state);
}

// ---------------------------------------------------------------- self-test
//
// Seventeen checks against the real simulation: flight, pricing, scan,
// discovery, bending, contracts, market, upgrades, tolls, docking, the
// front, caches, plating and gravity. Each runs on a fresh state.

function runSelfTest() {
  const results = [];
  const check = (name, fn) => {
    try {
      results.push({ name, ok: Boolean(fn()) });
    } catch (error) {
      results.push({ name, ok: false, error: String(error && error.message ? error.message : error) });
    }
  };
  const fresh = () => {
    const state = createGameState();
    state.mode = 'playing';
    return state;
  };

  check('thrust burns fuel and accelerates', () => {
    const s = fresh();
    s.ship.x = 200; s.ship.y = 200;
    stepShipFlight(s, { x: 1, y: 0 }, 0.5);
    return s.ship.vx > 10 && s.fuel < 100;
  });

  check('drift keeps momentum with slow damping', () => {
    const s = fresh();
    s.ship.x = 200; s.ship.y = 200; s.ship.vx = 100; s.ship.vy = 0;
    stepShipFlight(s, { x: 0, y: 0 }, 1);
    return s.ship.vx > 80 && s.ship.vx < 100 && s.ship.x > 200;
  });

  check('course fuel estimate is priced', () => {
    const s = fresh();
    const course = plotCourseToSite(s, findSiteById(s.sites, 'bellwether'));
    return course.fuelEstimate >= 1 && course.points.length === 2;
  });

  check('scan records a harmonic', () => {
    const s = fresh();
    s.ship.x = 400; s.ship.y = 180;
    const site = findSiteById(s.sites, 'bellwether');
    if (!beginHarmonicScan(s, site)) return false;
    let result = null;
    for (let i = 0; i < 40 && result !== 'complete'; i++) result = updateHarmonicScan(s, 0.1);
    if (result !== 'complete') return false;
    recordHarmonic(s, site);
    return s.harmonics.includes('COPPER HUM') && site.recorded;
  });

  check('discovery opens an echo lane', () => {
    const s = fresh();
    recordHarmonic(s, findSiteById(s.sites, 'nacre'));
    const lane = s.lanes.find((candidate) => candidate.id === 'lane-nacre-bellwether');
    return lane.open === true;
  });

  check('course bends around charted mines', () => {
    const s = fresh();
    recordHarmonic(s, findSiteById(s.sites, 'bellwether'));
    s.ship.x = 465; s.ship.y = 180;
    const course = plotCourseToSite(s, findSiteById(s.sites, 'thorn'));
    return course.points.length === 3 && course.points[1].waypoint === true;
  });

  check('contract delivery pays salvage and fuel', () => {
    const s = fresh();
    recordHarmonic(s, findSiteById(s.sites, 'quietus'));
    s.ship.x = 790; s.ship.y = 560;
    s.fuel = 50;
    const salvageBefore = s.salvage;
    const events = updateContracts(s);
    return events.length >= 1 && s.salvage > salvageBefore && s.contracts.done >= 1 && s.fuel > 50;
  });

  check('market prices drift on the cycle', () => {
    const s = fresh();
    const early = marketQuotes(s);
    s.time = 30;
    const later = marketQuotes(s);
    return early.cache.now === 24 && later.cache.now === 30 && later.toll.now === 5;
  });

  check('upgrade purchase spends salvage', () => {
    const s = fresh();
    s.salvage = 50;
    const result = buyUpgrade(s, 'cantus-drive');
    return result.ok && s.salvage === 18 && s.upgrades['cantus-drive'] === true;
  });

  check('engine discount lowers the estimate', () => {
    const s = fresh();
    const points = [{ x: 70, y: 360 }, { x: 790, y: 560 }];
    const stock = estimateRouteFuel(s, points);
    s.salvage = 100;
    buyUpgrade(s, 'cantus-drive');
    const fitted = estimateRouteFuel(s, points);
    return fitted < stock;
  });

  check('scanner upgrade extends range', () => {
    const s = fresh();
    const before = scanRange(s);
    s.salvage = 100;
    buyUpgrade(s, 'long-ear');
    return before === 170 && scanRange(s) === 220;
  });

  check('unpaid toll removes the lane discount', () => {
    const s = fresh();
    recordHarmonic(s, findSiteById(s.sites, 'nacre'));
    const points = [{ x: 220, y: 160 }, { x: 465, y: 180 }];
    s.salvage = 0;
    const broke = estimateRouteFuel(s, points);
    s.salvage = 50;
    const paying = estimateRouteFuel(s, points);
    return broke > paying;
  });

  check('docking with five harmonics wins', () => {
    const s = fresh();
    s.harmonics = ['TIDEGLASS', 'COPPER HUM', 'THE HELD NOTE', 'BLUE LANTERN', 'SHIVER CHIME'];
    s.ship.x = HOME_BEACON.x; s.ship.y = HOME_BEACON.y;
    return updateDocking(s) === 'won' && s.mode === 'won';
  });

  check('front swallows passed worlds', () => {
    const s = fresh();
    s.front.x = 780;
    const swallowed = swallowPassedSites(s);
    return swallowed.length >= 1 && findSiteById(s.sites, 'asterveil').swallowed === true;
  });

  check('cache collection adds fuel at market yield', () => {
    const s = fresh();
    s.fuel = 50;
    s.caches.push({ x: s.ship.x, y: s.ship.y, radius: 15, taken: false, revealedBy: 'test', pulse: 0 });
    const collected = collectTouchedCaches(s, cacheYield(s));
    return collected.length === 1 && s.fuel === 74;
  });

  check('plating halves mine damage and raises hull cap', () => {
    const s = fresh();
    const before = mineDamage(s);
    s.salvage = 100;
    buyUpgrade(s, 'choir-plating');
    return before === 25 && mineDamage(s) === 12 && maxHull(s) === 125 && s.hull === 125;
  });

  check('gravity well bends the trajectory', () => {
    const s = fresh();
    s.ship.x = 470; s.ship.y = 300; s.ship.vx = 0; s.ship.vy = 0;
    stepShipFlight(s, { x: 0, y: 0 }, 0.5);
    return s.ship.vy > 0;
  });

  const passed = results.filter((result) => result.ok).length;
  return { results, passed, failed: results.length - passed, total: results.length };
}

function presentSelfTest(ctx, report) {
  const lines = report.results.map((result) => (result.ok ? 'PASS ' : 'FAIL ') + result.name + (result.error ? ' — ' + result.error : ''));
  const summary = report.failed === 0
    ? 'SELFTEST PASS ' + report.passed + '/' + report.total
    : 'SELFTEST FAIL ' + report.passed + '/' + report.total;
  const element = document.createElement('pre');
  element.id = 'test-results';
  element.textContent = lines.concat([summary]).join('\n');
  element.style.display = 'none';
  document.body.appendChild(element);
  document.title = summary;
  window.__SELFTEST__ = report;
  ctx.fillStyle = '#050d18';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.fillStyle = report.failed === 0 ? '#7fe8b0' : '#ff6b6b';
  ctx.font = '800 34px "Segoe UI", Arial, sans-serif';
  ctx.fillText(summary, 60, 70);
  ctx.font = '600 16px "Segoe UI", Arial, sans-serif';
  lines.forEach((line, index) => {
    ctx.fillStyle = line.startsWith('PASS') ? '#e9f2f3' : '#ff6b6b';
    ctx.fillText(line, 60, 116 + index * 26);
  });
  console.log(summary);
}

// --------------------------------------------------------------------- boot

function boot() {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  let state = createGameState();

  if (params.has('test')) {
    const report = runSelfTest();
    presentSelfTest(ctx, report);
    return;
  }

  const shot = params.get('shot');
  if (shot) {
    applyShotScene(state, shot);
    renderFrame(ctx, state);
    const renderLoop = () => {
      renderFrame(ctx, state);
      window.requestAnimationFrame(renderLoop);
    };
    window.requestAnimationFrame(renderLoop);
    return;
  }

  const input = createInputState();
  const sound = createSoundBank();
  bindKeyboardAndMouse(canvas, input);
  let lastTimestamp = performance.now();

  const frame = (timestamp) => {
    const dt = Math.min(0.05, Math.max(0, (timestamp - lastTimestamp) / 1000));
    lastTimestamp = timestamp;
    const shots = consumeOneShotInputs(input);
    if (shots.launchPressed || shots.clickedPoint || shots.scanPressed || input.keys.size > 0) {
      unlockAudio(sound);
    }
    if (shots.mutePressed) sound.muted = !sound.muted;
    if (shots.restartPressed) {
      state = createGameState();
      launchRun(state, sound);
    }
    if (shots.clickedPoint) {
      const action = handleClick(state, shots.clickedPoint, sound);
      if (action === 'restart') {
        state = createGameState();
        launchRun(state, sound);
      }
    } else if (shots.launchPressed && state.mode === 'title') {
      launchRun(state, sound);
    }
    if (state.mode === 'playing') {
      if (shots.scanPressed) tryStartScan(state, sound);
      if (shots.cyclePressed) {
        const next = cycleSelectedSite(state);
        if (next) selectSite(state, next);
      }
      updateSimulation(state, readThrustVector(input), dt, sound);
    } else {
      state.time += dt;
      playThrustHum(sound, false);
    }
    renderFrame(ctx, state);
    window.requestAnimationFrame(frame);
  };
  window.requestAnimationFrame(frame);
}

boot();
