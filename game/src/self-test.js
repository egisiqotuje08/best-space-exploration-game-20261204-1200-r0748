// self-test.js — the scripted ?test=1 drive: flies the real simulation
// through thrust, scans, discoveries, contracts, the market, upgrades and
// docking, then writes the verdict into the page for a headless browser.

import { findSiteById, HOME_BEACON } from './world-star-map.js';
import { shipSpeed } from './ship-flight.js';
import { plotCourseToSite, estimateRouteFuel } from './route-planner.js';
import { siteInScanRange, siteScanPercent } from './scan-pulse.js';
import { cacheYield } from './market.js';
import { buyUpgrade, gainSalvage, salvageCap } from './upgrades.js';
import { createGameState, selectSiteAndPlot } from './game-state.js';
import { createInputState } from './input-controls.js';
import { createSoundBank } from './sound-synth.js';

// Scripted self-test (?test=1): drives the real simulation through thrust,
// scan, discovery, route-bending, contracts, the market, upgrades and
// docking, then writes the verdict into the page so a headless browser
// can read it back.
export function runScriptedSelfTest(stepSimulation, tryStartScan) {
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

  // Contracts: carry THE HELD NOTE to MORROW.
  const quietus = findSiteById(state.sites, 'quietus');
  quietus.recorded = true;
  state.harmonics.push(quietus.tone);
  const morrow = findSiteById(state.sites, 'morrow');
  state.ship.x = morrow.x + 50;
  state.ship.y = morrow.y;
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

  // Market shifts when a discovery charts the eddy.
  const shiftBefore = state.market.shift;
  state.ship.x = morrow.x + 90; state.ship.y = morrow.y;
  state.ship.vx = 0; state.ship.vy = 0;
  state.fuel = 60;
  selectSiteAndPlot(state, morrow);
  tryStartScan(state, sound);
  for (let i = 0; i < 300 && !morrow.recorded; i++) stepSimulation(state, input, sound, 1 / 60);
  check('market shifts on discovery', morrow.recorded && state.market.shift > shiftBefore);

  const cinder = findSiteById(state.sites, 'cinderwake');
  state.ship.x = cinder.x + 90; state.ship.y = cinder.y;
  state.ship.vx = 0; state.ship.vy = 0;
  state.fuel = 60;
  selectSiteAndPlot(state, cinder);
  check('cinder scan starts', tryStartScan(state, sound));
  for (let i = 0; i < 40; i++) stepSimulation(state, input, sound, 1 / 60);
  state.ship.x = 60; state.ship.y = 60;
  state.ship.vx = 0; state.ship.vy = 0;
  for (let i = 0; i < 240; i++) stepSimulation(state, input, sound, 1 / 60);
  check('scan progress persists per site', siteScanPercent(cinder) > 0 && !state.scan.active);
  state.ship.x = cinder.x + 90; state.ship.y = cinder.y;
  state.ship.vx = 0; state.ship.vy = 0;
  selectSiteAndPlot(state, cinder);
  check('scan resumes stored progress', tryStartScan(state, sound) && state.scan.progress > 0.1);
  for (let i = 0; i < 300 && !cinder.recorded; i++) stepSimulation(state, input, sound, 1 / 60);
  check('resumed scan completes', cinder.recorded);

  state.ship.x = 60; state.ship.y = 60;
  state.ship.vx = 0; state.ship.vy = 0;
  state.salvage = 50;
  for (const contract of state.contracts.slots) {
    if (contract.status !== 'active') continue;
    if (contract.kind === 'chart') {
      contract.goal = 99;
      contract.deadline = state.time - 1;
    }
    if (contract.kind === 'deliver') contract.deadline = state.time - 1;
    if (contract.kind === 'race') {
      const s = findSiteById(state.sites, contract.siteId);
      s.swallowed = true;
      s.recorded = false;
    }
  }
  const failing = state.contracts.slots.filter((contract) => contract.status === 'active').length;
  const before = state.salvage;
  stepSimulation(state, input, sound, 1 / 60);
  check('contract fail fine', state.salvage === before - 6 * failing);

  state.salvage = 58;
  const gained1 = gainSalvage(state, 8);
  check('cargo cap binds salvage', gained1 === 2 && state.salvage === 60 && salvageCap(state) === 60);
  buyUpgrade(state, 'hold-extension');
  const gained2 = gainSalvage(state, 8);
  check('hold extension lifts cap', gained2 === 8 && state.salvage === 44 && salvageCap(state) === 110);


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

