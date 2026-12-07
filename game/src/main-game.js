// main-game.js — THE QUIET CHOIR. Boots the canvas, owns the game state,
// steps the simulation (flight, scans, discoveries, the front, the market,
// the contract board), and hands each frame to the map renderer and the
// survey console.

import {
  createSiteCatalogue, createGravityWells, createEchoLaneDefinitions,
  createMineBelt, createStarfield, findSiteById, HOME_BEACON, distanceBetween,
} from './world-star-map.js';
import { createSurveyShip, stepShipFlight, resolveSiteCollisions, updateStrandedWatch, shipSpeed } from './ship-flight.js';
import { plotCourseToSite, distanceToNearestLane, estimateRouteFuel } from './route-planner.js';
import { createScanState, beginHarmonicScan, updateHarmonicScan, nearestScannableSite, siteInScanRange } from './scan-pulse.js';
import { recordHarmonic, collectTouchedCaches, createCache, HARMONICS_TO_WIN, selectedSite } from './discoveries.js';
import { createFrontState, advanceDissonanceFront, swallowPassedSites, applyNoiseBandDamage } from './dissonance-front.js';
import { createMarket, updateMarket, cacheYield, laneToll, homeFuelDeal } from './market.js';
import { createContractBoard, updateContracts, contractTargetSite, contractRewardText } from './contracts.js';
import { createUpgradeState, buyUpgrade, mineDamage, cacheBonus, maxHull } from './upgrades.js';
import { renderMap } from './render-map.js';
import {
  drawSidePanel, drawTitleScreen, drawEndScreen,
  PANEL_BUTTONS, BUY_FUEL_BUTTON, contractRowRect, upgradeCellRect,
} from './hud-panels.js';
import { createInputState, bindKeyboardAndMouse, readThrustVector, pickSiteAtPoint, cycleSelectedSite, consumeOneShotInputs } from './input-controls.js';
import {
  createSoundBank, unlockAudio, playThrustHum, playScanRise, playScanLost,
  playHarmonicChord, playHullHit, playCachePickup, playNoiseWarning, playWinChoir, playLoseDrone,
} from './sound-synth.js';
import { shotModeFromUrl, stageShotScene } from './shot-staging.js';
import { UPGRADE_DEFS } from './upgrades.js';

export function createGameState() {
  return {
    mode: 'title',
    time: 0,
    ship: createSurveyShip(),
    fuel: 100,
    hull: 100,
    salvage: 12,
    market: createMarket(),
    contracts: createContractBoard(),
    upgrades: createUpgradeState(),
    sites: createSiteCatalogue(),
    wells: createGravityWells(),
    lanes: createEchoLaneDefinitions().map((lane) => ({ ...lane, open: false })),
    mines: createMineBelt(),
    minesRevealed: false,
    // One derelict cache is charted from launch; the rest are discoveries.
    caches: [createCache(300, 470, 'launch')],
    harmonics: [],
    selectedId: null,
    route: null,
    scan: createScanState(),
    front: createFrontState(),
    quietGap: { until: -1, y: 0 },
    frontTimetableKnown: false,
    allTonesNamed: false,
    laneProximity: Infinity,
    tollCooldown: 0,
    trail: [],
    trailTimer: 0,
    log: [{ tag: 'SHIP', text: 'MOTH awake. Five tones, then home.', at: 0 }],
    particles: [],
    banner: null,
    discoveryPulse: null,
    endReason: '',
    noiseWarnAt: 0,
    dockHintShown: false,
    stars: createStarfield(230),
  };
}

export function pushLog(state, tag, text) {
  state.log.push({ tag, text, at: state.time });
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export function burstParticles(state, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + state.time;
    const speed = 26 + (i % 5) * 11;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.9,
      maxLife: 0.9,
      size: 2.6,
      color,
    });
  }
}

// Major events — a harmonic recorded, a contract paid — earn the giant
// banner; routine answers keep the standard one.
function showBanner(state, title, subtitle, color, major) {
  state.banner = { title, subtitle, color, major: major === true, until: state.time + 3.4 };
}

export function selectSiteAndPlot(state, site) {
  if (!site) return;
  state.selectedId = site.id;
  state.route = plotCourseToSite(state, site);
}

function tryStartScan(state, sound) {
  const target = selectedSite(state) && !selectedSite(state).recorded
    ? selectedSite(state)
    : nearestScannableSite(state);
  if (target && beginHarmonicScan(state, target)) {
    state.selectedId = target.id;
    pushLog(state, 'SHIP', 'Scan started: ' + target.name + ' (-6 fuel).');
    playScanRise(sound);
    return true;
  }
  if (target && state.fuel < 6) {
    pushLog(state, 'WARN', 'Not enough fuel to scan. Find a cache.');
  }
  return false;
}

function finishScan(state, sound) {
  const site = findSiteById(state.sites, state.scan.siteId) || selectedSite(state);
  if (!site) return;
  const lines = recordHarmonic(state, site);
  for (const line of lines) pushLog(state, line.tag, line.text);
  burstParticles(state, site.x, site.y, site.toneColor, 22);
  state.discoveryPulse = { x: site.x, y: site.y, radius: site.radius, color: site.toneColor, until: state.time + 1.8 };
  playHarmonicChord(sound);
  if (state.harmonics.length >= HARMONICS_TO_WIN) {
    showBanner(state, site.tone + ' RECORDED', 'Five harmonics aboard — dock at the Home Beacon.', site.toneColor, true);
  } else {
    showBanner(state, site.tone + ' RECORDED', site.discovery, site.toneColor, true);
  }
  state.route = plotCourseToSite(state, site);
}

function checkMineStrikes(state, sound) {
  if (!state.minesRevealed) return;
  const ship = state.ship;
  for (const mine of state.mines) {
    if (!mine.alive) continue;
    if (distanceBetween(ship.x, ship.y, mine.x, mine.y) < mine.radius + 12) {
      mine.alive = false;
      const damage = mineDamage(state);
      state.hull = Math.max(0, state.hull - damage);
      ship.vx *= -0.35;
      ship.vy *= -0.35;
      burstParticles(state, mine.x, mine.y, '#ff6b72', 16);
      pushLog(state, 'WARN', 'Mine strike! Hull -' + damage + '.');
      playHullHit(sound);
    }
  }
}

// Riding an echo lane is fast and cheap, but the Choir charges a toll in
// salvage per crossing. Broke pilots fly the long way at full burn.
function chargeLaneToll(state) {
  if (state.tollCooldown > 0) return;
  if (state.laneProximity >= 22) return;
  const toll = laneToll(state);
  if (state.salvage >= toll) {
    state.salvage -= toll;
    state.tollCooldown = 20;
    pushLog(state, 'LANE', 'Echo toll paid ◆' + toll + '. The lane sings.');
  } else {
    state.tollCooldown = 20;
    pushLog(state, 'WARN', 'Echo toll ◆' + toll + ' unpaid — full burn here.');
  }
}

function handleContractEvents(state, sound) {
  for (const event of updateContracts(state)) {
    if (event.type === 'complete') {
      pushLog(state, 'CONTRACT', 'Done: ' + event.title + ' (' + contractRewardText(event.contract) + ').');
      showBanner(state, 'CONTRACT COMPLETE', event.title + ' — ' + contractRewardText(event.contract) + ' paid.', '#f4c56a', true);
      playCachePickup(sound);
    } else {
      pushLog(state, 'WARN', 'Contract expired: ' + event.title + '.');
    }
  }
}

function updateTrail(state, dt) {
  state.trailTimer += dt;
  if (state.trailTimer < 0.07) return;
  state.trailTimer = 0;
  const ship = state.ship;
  const last = state.trail[state.trail.length - 1];
  if (!last || distanceBetween(ship.x, ship.y, last.x, last.y) > 5) {
    state.trail.push({ x: ship.x, y: ship.y });
    if (state.trail.length > 42) state.trail.splice(0, state.trail.length - 42);
  }
}

function endRun(state, mode, reason, sound) {
  state.mode = mode;
  state.endReason = reason;
  playThrustHum(sound, false);
  if (mode === 'win') playWinChoir(sound); else playLoseDrone(sound);
}

export function stepSimulation(state, input, sound, dt) {
  state.time += dt;
  state.laneProximity = distanceToNearestLane(state, state.ship.x, state.ship.y);
  if (state.tollCooldown > 0) state.tollCooldown -= dt;

  const marketLine = updateMarket(state);
  if (marketLine) pushLog(state, marketLine.tag, marketLine.text);

  const thrust = readThrustVector(input);
  stepShipFlight(state, thrust, dt);
  playThrustHum(sound, state.ship.thrusting);
  updateTrail(state, dt);
  chargeLaneToll(state);

  const bumped = resolveSiteCollisions(state);
  if (bumped) {
    state.hull = Math.max(0, state.hull - 8);
    pushLog(state, 'WARN', 'Scraped ' + bumped.name + '. Hull -8.');
    burstParticles(state, state.ship.x, state.ship.y, '#ffb86b', 8);
    playHullHit(sound);
  }
  checkMineStrikes(state, sound);

  const scanResult = updateHarmonicScan(state, dt);
  if (scanResult === 'complete') finishScan(state, sound);
  if (scanResult === 'lost') {
    pushLog(state, 'WARN', 'Scan contact lost. The tone slips away.');
    playScanLost(sound);
  }

  const cacheValue = cacheYield(state) + cacheBonus(state);
  for (const cache of collectTouchedCaches(state, cacheValue)) {
    pushLog(state, 'CACHE', 'Cache recovered: fuel +' + cacheValue + '.');
    burstParticles(state, cache.x, cache.y, '#75e0bb', 14);
    playCachePickup(sound);
  }

  const frontTookHome = advanceDissonanceFront(state, dt);
  for (const site of swallowPassedSites(state)) {
    pushLog(state, 'WARN', site.name + ' swallowed by the noise.');
  }
  const bandDamage = applyNoiseBandDamage(state, dt);
  if (bandDamage > 0 && state.time - state.noiseWarnAt > 1.6) {
    state.noiseWarnAt = state.time;
    pushLog(state, 'WARN', 'Noise band chewing the hull. Get west.');
    playNoiseWarning(sound);
  }

  handleContractEvents(state, sound);

  // Keep the plotted course live as the ship moves.
  const target = selectedSite(state);
  if (target) state.route = plotCourseToSite(state, target);

  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  // Win and lose, checked last so the frame that ends the run is honest.
  const dockDist = distanceBetween(state.ship.x, state.ship.y, HOME_BEACON.x, HOME_BEACON.y);
  if (state.harmonics.length >= HARMONICS_TO_WIN && dockDist <= HOME_BEACON.dockRadius) {
    endRun(state, 'win', 'Five tones carried home with ' + Math.round(state.fuel) + ' fuel to spare.', sound);
    return;
  }
  if (dockDist <= HOME_BEACON.dockRadius && !state.dockHintShown) {
    state.dockHintShown = true;
    pushLog(state, 'SHIP', 'Home Beacon: bring 5 harmonics to dock.');
  }
  if (state.hull <= 0) {
    endRun(state, 'lose', 'The hull gave out among the silent worlds.', sound);
    return;
  }
  if (frontTookHome) {
    endRun(state, 'lose', 'The Dissonance reached the Home Beacon first.', sound);
    return;
  }
  if (updateStrandedWatch(state, dt)) {
    endRun(state, 'lose', 'Stranded: tanks dry, no cache in reach, the noise coming.', sound);
  }
}

export function renderFrame(ctx, state) {
  renderMap(ctx, state);
  drawSidePanel(ctx, state);
  if (state.mode === 'title') drawTitleScreen(ctx, state);
  if (state.mode === 'win' || state.mode === 'lose') drawEndScreen(ctx, state);
}

// Scripted self-test (?test=1): drives the real simulation through thrust,
// scan, discovery, route-bending, contracts, the market, upgrades and
// docking, then writes the verdict into the page so a headless browser
// can read it back.
export function runScriptedSelfTest() {
  const results = [];
  const check = (name, ok) => results.push((ok ? 'PASS ' : 'FAIL ') + name);
  const sound = createSoundBank();
  const input = createInputState();
  const state = createGameState();
  state.mode = 'play';

  input.keys.add('KeyD');
  for (let i = 0; i < 120; i++) stepSimulation(state, input, sound, 1 / 60);
  input.keys.clear();
  check('thrust builds speed', shipSpeed(state.ship) > 40);
  check('thrust burns fuel', state.fuel < 100);
  check('drift trail recorded', state.trail.length > 5);

  const nacre = findSiteById(state.sites, 'nacre');
  state.ship.x = nacre.x + 90;
  state.ship.y = nacre.y;
  state.ship.vx = 0; state.ship.vy = 0;
  selectSiteAndPlot(state, nacre);
  check('course plotted with fuel estimate', state.route && state.route.fuelEstimate > 0);
  check('scan starts in range', tryStartScan(state, sound));
  for (let i = 0; i < 200 && !nacre.recorded; i++) stepSimulation(state, input, sound, 1 / 60);
  check('scan records harmonic', nacre.recorded && state.harmonics.length === 1);
  check('discovery opens echo lane', state.lanes.find((l) => l.id === 'lane-nacre-bellwether').open);
  check('harmonic pays salvage', state.salvage >= 20);

  state.minesRevealed = true;
  state.ship.x = 520; state.ship.y = 215; state.ship.vx = 0; state.ship.vy = 0;
  const thorn = findSiteById(state.sites, 'thorn');
  const route = plotCourseToSite(state, thorn);
  check('course bends around mine belt', route.points.some((p) => p.waypoint));

  // Market: the quotes turn on the half-minute cycle.
  const yieldEarly = cacheYield(state);
  state.time = 31;
  const yieldLater = cacheYield(state);
  check('market cache yield drifts', yieldEarly !== yieldLater);
  state.time = 4;

  // Contracts: carry THE HELD NOTE to KESTREL.
  const quietus = findSiteById(state.sites, 'quietus');
  quietus.recorded = true;
  state.harmonics.push(quietus.tone);
  const kestrel = findSiteById(state.sites, 'kestrel');
  state.ship.x = kestrel.x + 50;
  state.ship.y = kestrel.y;
  state.ship.vx = 0; state.ship.vy = 0;
  const salvageBefore = state.salvage;
  stepSimulation(state, input, sound, 1 / 60);
  check('deliver contract completes', state.contracts.done >= 1 && state.salvage > salvageBefore);

  // Upgrades: the Cantus Drive makes the same course cheaper.
  const bellwether = findSiteById(state.sites, 'bellwether');
  state.ship.x = 312; state.ship.y = 246; state.ship.vx = 0; state.ship.vy = 0;
  const dearRoute = plotCourseToSite(state, bellwether);
  state.salvage = 40;
  const bought = buyUpgrade(state, 'cantus-drive');
  const cheapRoute = plotCourseToSite(state, bellwether);
  check('upgrade purchase spends salvage', bought.ok && state.salvage === 8);
  check('engine discount lowers course estimate', cheapRoute.fuelEstimate < dearRoute.fuelEstimate);

  // Long-Ear Array stretches scan range.
  state.ship.x = bellwether.x + 200;
  state.ship.y = bellwether.y;
  const outOfReach = !siteInScanRange(state, bellwether);
  state.salvage = 30;
  buyUpgrade(state, 'long-ear');
  check('scanner upgrade extends range', outOfReach && siteInScanRange(state, bellwether));

  // Lane toll gates the discount: broke pilots pay full burn.
  state.salvage = 20;
  const laneRouteRich = estimateRouteFuel(state, [{ x: 220, y: 160 }, { x: 465, y: 180 }]);
  state.salvage = 0;
  const laneRouteBroke = estimateRouteFuel(state, [{ x: 220, y: 160 }, { x: 465, y: 180 }]);
  check('unpaid toll removes lane discount', laneRouteBroke > laneRouteRich);

  const frontBefore = state.front.x;
  for (let i = 0; i < 120; i++) stepSimulation(state, input, sound, 1 / 60);
  check('dissonance front advances', state.front.x < frontBefore);

  for (const id of ['bellwether', 'lumen', 'thorn', 'kestrel']) {
    const s = findSiteById(state.sites, id);
    if (!s.recorded) {
      s.recorded = true;
      state.harmonics.push(s.tone);
    }
  }
  state.ship.x = HOME_BEACON.x + 10;
  state.ship.y = HOME_BEACON.y;
  stepSimulation(state, input, sound, 1 / 60);
  check('docking with 5 harmonics wins', state.mode === 'win');

  const el = document.createElement('pre');
  el.id = 'test-results';
  el.textContent = results.join('\n');
  document.body.appendChild(el);
  document.title = results.every((r) => r.startsWith('PASS')) ? 'SELFTEST PASS' : 'SELFTEST FAIL';
  return results;
}

export function startQuietChoir() {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const note = document.getElementById('fallback-note');
  if (note) note.remove();

  const params = new URLSearchParams(window.location.search);
  if (params.get('test') === '1') {
    runScriptedSelfTest();
  }

  let state = createGameState();
  const input = createInputState();
  const sound = createSoundBank();
  bindKeyboardAndMouse(canvas, input);

  const shot = shotModeFromUrl();
  const frozen = shot ? stageShotScene(state, shot) : false;
  if (frozen) {
    // Screenshot staging: the canvas fills the frame exactly, no page trim.
    const stage = document.getElementById('stage');
    stage.style.padding = '0';
    stage.style.minHeight = '720px';
    canvas.style.border = 'none';
    canvas.style.borderRadius = '0';
    canvas.style.width = '1280px';
    document.body.style.margin = '0';
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (!frozen) {
      const shots = consumeOneShotInputs(input);
      if (shots.mutePressed) sound.muted = !sound.muted;
      if (shots.restartPressed || ((state.mode === 'win' || state.mode === 'lose') && shots.launchPressed)) {
        state = createGameState();
        state.mode = 'play';
      } else if (state.mode === 'title' && shots.launchPressed) {
        unlockAudio(sound);
        state.mode = 'play';
      } else if (state.mode === 'play') {
        if (input.keys.size > 0) unlockAudio(sound);
        if (shots.clickedPoint) {
          unlockAudio(sound);
          const point = shots.clickedPoint;
          const inRect = (b) => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h;
          if (inRect(PANEL_BUTTONS.scan)) {
            tryStartScan(state, sound);
          } else if (inRect(PANEL_BUTTONS.next)) {
            const next = cycleSelectedSite(state);
            if (next) selectSiteAndPlot(state, next);
          } else if (inRect(BUY_FUEL_BUTTON)) {
            const deal = homeFuelDeal(state);
            const nearHome = distanceBetween(state.ship.x, state.ship.y, HOME_BEACON.x, HOME_BEACON.y) <= HOME_BEACON.dockRadius;
            if (nearHome && state.salvage >= deal.cost && state.fuel < 100) {
              state.salvage -= deal.cost;
              state.fuel = Math.min(100, state.fuel + deal.fuel);
              pushLog(state, 'MARKET', 'Bought ' + deal.fuel + ' fuel at home for ◆' + deal.cost + '.');
              playCachePickup(sound);
            }
          } else {
            const contractIndex = state.contracts.slots.findIndex((c, i) => inRect(contractRowRect(i)));
            const upgradeIndex = UPGRADE_DEFS.findIndex((u, i) => inRect(upgradeCellRect(i)));
            if (contractIndex >= 0) {
              const site = contractTargetSite(state, state.contracts.slots[contractIndex]);
              if (site) selectSiteAndPlot(state, site);
            } else if (upgradeIndex >= 0) {
              const result = buyUpgrade(state, UPGRADE_DEFS[upgradeIndex].id);
              if (result.line) pushLog(state, result.line.tag, result.line.text);
              if (result.ok) {
                playHarmonicChord(sound);
                const target = selectedSite(state);
                if (target) state.route = plotCourseToSite(state, target);
              }
            } else {
              const site = pickSiteAtPoint(state, point);
              if (site) selectSiteAndPlot(state, site);
            }
          }
        }
        if (shots.cyclePressed) {
          const next = cycleSelectedSite(state);
          if (next) selectSiteAndPlot(state, next);
        }
        if (shots.scanPressed) {
          unlockAudio(sound);
          tryStartScan(state, sound);
        }
        stepSimulation(state, input, sound, dt);
      }
    }
    renderFrame(ctx, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

startQuietChoir();
