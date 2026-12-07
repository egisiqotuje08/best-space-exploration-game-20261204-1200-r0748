// game-simulation.js — one tick of the survey: flight, lane tolls,
// scans and discoveries, caches, the front, contracts, and the win/
// lose verdicts checked last so the ending frame is honest.

import { findSiteById, HOME_BEACON, distanceBetween } from './world-star-map.js';
import { stepShipFlight, resolveSiteCollisions, updateStrandedWatch } from './ship-flight.js';
import { plotCourseToSite, distanceToNearestLane } from './route-planner.js';
import { beginHarmonicScan, updateHarmonicScan, nearestScannableSite } from './scan-pulse.js';
import { recordHarmonic, collectTouchedCaches, HARMONICS_TO_WIN, selectedSite } from './discoveries.js';
import { advanceDissonanceFront, swallowPassedSites, applyNoiseBandDamage } from './dissonance-front.js';
import { updateMarket, cacheYield, laneToll } from './market.js';
import { updateContracts, contractRewardText } from './contracts.js';
import { mineDamage, cacheBonus } from './upgrades.js';
import { readThrustVector } from './input-controls.js';
import { pushLog, burstParticles, showBanner } from './game-state.js';
import { playThrustHum, playScanRise, playScanLost, playHarmonicChord, playHullHit, playCachePickup, playNoiseWarning, playWinChoir, playLoseDrone } from './sound-synth.js';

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
      showBanner(state, 'CONTRACT COMPLETE', event.title + ' — ' + contractRewardText(event.contract) + ' paid.', '#f4c56a');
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
