// ship-systems.js — the ship's standing systems between flight steps:
// mine strikes, the echo-lane toll, contract completions and fines, and
// the drift trail the map draws astern.

import { distanceBetween } from './world-star-map.js';
import { pushLog, burstParticles, showBanner, spawnFloater } from './game-state.js';
import { laneToll } from './market.js';
import { updateContracts, contractTargetSite, contractRewardText } from './contracts.js';
import { mineDamage } from './upgrades.js';
import { playHullHit, playCachePickup } from './sound-synth.js';

export function checkMineStrikes(state, sound) {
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
export function chargeLaneToll(state) {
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

export function handleContractEvents(state, sound) {
  for (const event of updateContracts(state)) {
    if (event.type === 'complete') {
      pushLog(state, 'CONTRACT', 'Done: ' + event.title + ' (' + contractRewardText(event.contract) + ').');
      showBanner(state, 'CONTRACT COMPLETE', event.title + ' — ' + contractRewardText(event.contract) + ' paid.', '#f4c56a');
      const target = contractTargetSite(state, event.contract);
      if (target) spawnFloater(state, target.x, target.y - target.radius - 30, contractRewardText(event.contract), '#f4c56a');
      playCachePickup(sound);
    } else {
      const fine = event.penalty && event.penalty.salvage ? event.penalty.salvage : 6;
      pushLog(state, 'WARN', 'Contract failed: ' + event.title + '. Fine −◆' + fine + '.');
      spawnFloater(state, state.ship.x, state.ship.y - 26, '−◆' + fine, '#ff6b72');
    }
  }
}

export function updateTrail(state, dt) {
  state.trailTimer += dt;
  if (state.trailTimer < 0.07) return;
  state.trailTimer = 0;
  const ship = state.ship;
  const last = state.trail[state.trail.length - 1];
  if (!last || distanceBetween(ship.x, ship.y, last.x, last.y) > 5) {
    state.trail.push({ x: ship.x, y: ship.y });
    if (state.trail.length > 30) state.trail.splice(0, state.trail.length - 30);
  }
}

