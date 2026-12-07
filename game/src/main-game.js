// main-game.js — THE QUIET CHOIR. Boots the canvas, steps the simulation
// (flight, scans, discoveries, the front, the market, the contract
// board), routes clicks to the console, and hands each frame to the map
// renderer and the survey console. State lives in game-state.js.

import { findSiteById, HOME_BEACON, distanceBetween } from './world-star-map.js';
import { stepShipFlight, resolveSiteCollisions, updateStrandedWatch } from './ship-flight.js';
import { plotCourseToSite, distanceToNearestLane } from './route-planner.js';
import { beginHarmonicScan, updateHarmonicScan, nearestScannableSite, siteScanPercent } from './scan-pulse.js';
import { recordHarmonic, collectTouchedCaches, HARMONICS_TO_WIN, selectedSite } from './discoveries.js';
import { advanceDissonanceFront, swallowPassedSites, applyNoiseBandDamage } from './dissonance-front.js';
import { renderMap } from './render-map.js';
import { drawSidePanel, PANEL_BUTTONS, BUY_FUEL_BUTTON } from './hud-panels.js';
import { drawTitleScreen, drawEndScreen, contractRowRect, upgradeCellRect } from './hud-board.js';
import { createInputState, bindKeyboardAndMouse, readThrustVector, pickSiteAtPoint, cycleSelectedSite, consumeOneShotInputs } from './input-controls.js';
import {
  createSoundBank, unlockAudio, playThrustHum, playScanRise, playScanLost,
  playHarmonicChord, playHullHit, playCachePickup, playNoiseWarning, playWinChoir, playLoseDrone,
} from './sound-synth.js';
import { shotModeFromUrl, stageShotScene } from './shot-staging.js';
import { createGameState, pushLog, burstParticles, showBanner, spawnFloater, selectSiteAndPlot } from './game-state.js';
import { updateMarket, cacheYield, homeFuelDeal, bumpMarket } from './market.js';
import { contractTargetSite } from './contracts.js';
import { buyUpgrade, cacheBonus, UPGRADE_DEFS } from './upgrades.js';
import { runScriptedSelfTest } from './self-test.js';
import { checkMineStrikes, chargeLaneToll, handleContractEvents, updateTrail } from './ship-systems.js';

export function tryStartScan(state, sound) {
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
  spawnFloater(state, site.x, site.y - site.radius - 30, '+◆' + state.lastSalvageGain, '#f4c56a');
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
    const lostSite = findSiteById(state.sites, state.scan.siteId);
    const kept = lostSite ? ' — progress kept (' + siteScanPercent(lostSite) + '%)' : '';
    pushLog(state, 'WARN', 'Scan contact lost' + (lostSite ? ' at ' + lostSite.name : '') + kept + '.');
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
    bumpMarket(state, site.name + ' lost: caches dearer');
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

  state.floaters = state.floaters.filter((f) => state.time <= f.until);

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

export function startQuietChoir() {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const note = document.getElementById('fallback-note');
  if (note) note.remove();

  const params = new URLSearchParams(window.location.search);
  if (params.get('test') === '1') {
    runScriptedSelfTest(stepSimulation, tryStartScan);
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
