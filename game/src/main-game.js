// main-game.js — THE QUIET CHOIR. Boots the canvas, wires input to the
// simulation, and hands each frame to the map renderer and the survey
// console. State lives in game-state.js, ticks in game-simulation.js.

import { HOME_BEACON, distanceBetween } from './world-star-map.js';
import { plotCourseToSite } from './route-planner.js';
import { selectedSite } from './discoveries.js';
import { homeFuelDeal } from './market.js';
import { contractTargetSite } from './contracts.js';
import { buyUpgrade, UPGRADE_DEFS } from './upgrades.js';
import { renderMap } from './render-map.js';
import { drawSidePanel, drawTitleScreen, drawEndScreen, PANEL_BUTTONS, BUY_FUEL_BUTTON, contractRowRect, upgradeCellRect } from './hud-panels.js';
import { createInputState, bindKeyboardAndMouse, pickSiteAtPoint, cycleSelectedSite, consumeOneShotInputs } from './input-controls.js';
import { createSoundBank, unlockAudio, playHarmonicChord, playCachePickup } from './sound-synth.js';
import { shotModeFromUrl, stageShotScene } from './shot-staging.js';
import { createGameState, pushLog, selectSiteAndPlot } from './game-state.js';
import { stepSimulation, tryStartScan } from './game-simulation.js';
import { runScriptedSelfTest } from './self-test.js';

export { createGameState, selectSiteAndPlot } from './game-state.js';
export { stepSimulation } from './game-simulation.js';
export { runScriptedSelfTest } from './self-test.js';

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
