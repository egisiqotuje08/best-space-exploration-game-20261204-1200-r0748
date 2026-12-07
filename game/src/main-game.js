// main-game.js — THE QUIET CHOIR. Boots the canvas, owns the game state,
// steps the simulation (flight, scans, discoveries, the front), and hands
// each frame to the map renderer and the survey console.

import {
  createSiteCatalogue, createGravityWells, createEchoLaneDefinitions,
  createMineBelt, createStarfield, findSiteById, HOME_BEACON, distanceBetween,
} from './world-star-map.js';
import { createSurveyShip, stepShipFlight, resolveSiteCollisions, updateStrandedWatch, shipSpeed } from './ship-flight.js';
import { plotCourseToSite, distanceToNearestLane } from './route-planner.js';
import { createScanState, beginHarmonicScan, updateHarmonicScan, nearestScannableSite } from './scan-pulse.js';
import { recordHarmonic, collectTouchedCaches, HARMONICS_TO_WIN, selectedSite } from './discoveries.js';
import { createFrontState, advanceDissonanceFront, swallowPassedSites, applyNoiseBandDamage } from './dissonance-front.js';
import { renderMap } from './render-map.js';
import { drawSidePanel, drawTitleScreen, drawEndScreen, PANEL_BUTTONS } from './hud-panels.js';
import { createInputState, bindKeyboardAndMouse, readThrustVector, pickSiteAtPoint, cycleSelectedSite, consumeOneShotInputs } from './input-controls.js';
import {
  createSoundBank, unlockAudio, playThrustHum, playScanRise, playScanLost,
  playHarmonicChord, playHullHit, playCachePickup, playNoiseWarning, playWinChoir, playLoseDrone,
} from './sound-synth.js';
import { shotModeFromUrl, stageShotScene } from './shot-staging.js';

export function createGameState() {
  return {
    mode: 'title',
    time: 0,
    ship: createSurveyShip(),
    fuel: 100,
    hull: 100,
    sites: createSiteCatalogue(),
    wells: createGravityWells(),
    lanes: createEchoLaneDefinitions().map((lane) => ({ ...lane, open: false })),
    mines: createMineBelt(),
    minesRevealed: false,
    caches: [],
    harmonics: [],
    selectedId: null,
    route: null,
    scan: createScanState(),
    front: createFrontState(),
    quietGap: { until: -1, y: 0 },
    frontTimetableKnown: false,
    allTonesNamed: false,
    laneProximity: Infinity,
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

function showBanner(state, title, subtitle, color) {
  state.banner = { title, subtitle, color, until: state.time + 3.4 };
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
    showBanner(state, site.tone + ' RECORDED', 'Five harmonics aboard — dock at the Home Beacon.', site.toneColor);
  } else {
    showBanner(state, site.tone + ' RECORDED', site.discovery, site.toneColor);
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
      state.hull = Math.max(0, state.hull - 25);
      ship.vx *= -0.35;
      ship.vy *= -0.35;
      burstParticles(state, mine.x, mine.y, '#ff6b72', 16);
      pushLog(state, 'WARN', 'Mine strike! Hull -25.');
      playHullHit(sound);
    }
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

  const thrust = readThrustVector(input);
  stepShipFlight(state, thrust, dt);
  playThrustHum(sound, state.ship.thrusting);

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

  for (const cache of collectTouchedCaches(state)) {
    pushLog(state, 'CACHE', 'Cache recovered: fuel +30.');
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
// scan, discovery, route-bending and docking, then writes the verdict into
// the page so a headless browser can read it back.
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

  state.minesRevealed = true;
  state.ship.x = 520; state.ship.y = 215; state.ship.vx = 0; state.ship.vy = 0;
  const thorn = findSiteById(state.sites, 'thorn');
  const route = plotCourseToSite(state, thorn);
  check('course bends around mine belt', route.points.some((p) => p.waypoint));

  const frontBefore = state.front.x;
  for (let i = 0; i < 120; i++) stepSimulation(state, input, sound, 1 / 60);
  check('dissonance front advances', state.front.x < frontBefore);

  for (const id of ['bellwether', 'lumen', 'thorn', 'kestrel']) {
    const s = findSiteById(state.sites, id);
    s.recorded = true;
    state.harmonics.push(s.tone);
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
          const inButton = (b) => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h;
          if (inButton(PANEL_BUTTONS.scan)) {
            tryStartScan(state, sound);
          } else if (inButton(PANEL_BUTTONS.next)) {
            const next = cycleSelectedSite(state);
            if (next) selectSiteAndPlot(state, next);
          } else {
            const site = pickSiteAtPoint(state, point);
            if (site) selectSiteAndPlot(state, site);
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
