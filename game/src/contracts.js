// contracts.js — the contract board: three standing offers that pull the
// route off the greedy line. Carry a tone somewhere it is wanted, chart
// the outer dark, or beat the noise to a world — each pays in salvage
// and supplies, and each expires if the survey dawdles.

import { findSiteById, distanceBetween } from './world-star-map.js';
import { formatClock } from './dissonance-front.js';

const DELIVER_RADIUS = 64;

function deliverContract(tone, targetId, deadline, salvage, fuel) {
  return {
    kind: 'deliver', tone, targetId, deadline,
    reward: { salvage, fuel, hull: 0 }, status: 'active',
  };
}

function chartContract(goal, salvage, fuel) {
  return {
    kind: 'chart', goal, deadline: Infinity,
    reward: { salvage, fuel, hull: 0 }, status: 'active',
  };
}

function raceContract(siteId, salvage, hull) {
  return {
    kind: 'race', siteId, deadline: Infinity,
    reward: { salvage, fuel: 0, hull }, status: 'active',
  };
}

// The board opens with three offers tuned to this system; finished slots
// refill from the queue so the pull never quite lets up.
export function createContractBoard() {
  return {
    slots: [
      deliverContract('THE HELD NOTE', 'kestrel', 150, 16, 12),
      chartContract(3, 22, 10),
      raceContract('bellwether', 18, 15),
    ],
    queue: [
      deliverContract('COPPER HUM', 'morrow', 420, 20, 14),
      chartContract(5, 26, 12),
      raceContract('kestrel', 22, 18),
      chartContract(8, 34, 16),
    ],
    done: 0,
  };
}

export function contractTitle(state, contract) {
  if (contract.kind === 'deliver') {
    const target = findSiteById(state.sites, contract.targetId);
    return 'Carry ' + contract.tone + ' → ' + (target ? target.name : '?');
  }
  if (contract.kind === 'chart') return 'Chart ' + contract.goal + ' worlds';
  const site = findSiteById(state.sites, contract.siteId);
  return 'Record ' + (site ? site.tone : '?') + ' before noise';
}

export function contractProgress(state, contract) {
  if (contract.kind === 'chart') {
    return { now: state.sites.filter((s) => s.recorded).length, goal: contract.goal };
  }
  if (contract.kind === 'deliver') {
    const aboard = state.harmonics.includes(contract.tone);
    return { now: aboard ? 1 : 0, goal: 2, label: aboard ? 'tone aboard — fly it there' : 'record the tone first' };
  }
  const site = findSiteById(state.sites, contract.siteId);
  return { now: site && site.recorded ? 1 : 0, goal: 1 };
}

export function contractRewardText(contract) {
  const parts = ['◆' + contract.reward.salvage];
  if (contract.reward.fuel) parts.push('+' + contract.reward.fuel + 'F');
  if (contract.reward.hull) parts.push('+' + contract.reward.hull + 'H');
  return parts.join(' ');
}

export function contractDeadlineText(state, contract) {
  if (contract.kind === 'deliver') return 'by ' + formatClock(contract.deadline);
  if (contract.kind === 'race') {
    const site = findSiteById(state.sites, contract.siteId);
    if (site && site.swallowed) return 'lost to noise';
    return 'before noise';
  }
  return 'open';
}

// Where a click on this contract plots the course.
export function contractTargetSite(state, contract) {
  if (contract.kind === 'deliver') return findSiteById(state.sites, contract.targetId);
  if (contract.kind === 'race') return findSiteById(state.sites, contract.siteId);
  return state.sites.find((s) => !s.recorded && !s.swallowed) || null;
}

function isComplete(state, contract) {
  if (contract.kind === 'chart') return contractProgress(state, contract).now >= contract.goal;
  if (contract.kind === 'race') {
    const site = findSiteById(state.sites, contract.siteId);
    return Boolean(site && site.recorded);
  }
  const target = findSiteById(state.sites, contract.targetId);
  if (!target || !state.harmonics.includes(contract.tone)) return false;
  return distanceBetween(state.ship.x, state.ship.y, target.x, target.y) <= DELIVER_RADIUS;
}

function isFailed(state, contract) {
  if (contract.kind === 'deliver') return state.time > contract.deadline;
  if (contract.kind === 'race') {
    const site = findSiteById(state.sites, contract.siteId);
    return Boolean(site && site.swallowed && !site.recorded);
  }
  return false;
}

// Step the board. Returns events for the log and banner:
// [{ type: 'complete'|'failed', contract, title }]. Rewards are paid here.
export function updateContracts(state) {
  const events = [];
  const board = state.contracts;
  board.slots.forEach((contract, slot) => {
    if (contract.status !== 'active') return;
    if (isComplete(state, contract)) {
      contract.status = 'done';
      board.done += 1;
      state.salvage += contract.reward.salvage;
      if (contract.reward.fuel) state.fuel = Math.min(100, state.fuel + contract.reward.fuel);
      if (contract.reward.hull) state.hull = Math.min(125, state.hull + contract.reward.hull);
      events.push({ type: 'complete', contract, title: contractTitle(state, contract) });
      refillSlot(state, slot);
    } else if (isFailed(state, contract)) {
      contract.status = 'failed';
      events.push({ type: 'failed', contract, title: contractTitle(state, contract) });
      refillSlot(state, slot);
    }
  });
  return events;
}

function refillSlot(state, slot) {
  const next = state.contracts.queue.shift();
  if (next) state.contracts.slots[slot] = next;
}
