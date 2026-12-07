// contracts.js — the contract board.
//
// Three contracts ride the board at a time, refilled from a queue as
// they complete or fail. Deliveries carry a recorded tone to a named
// world before a deadline; races pay for recording a world before the
// noise swallows it; chart contracts pay for surveying a count of
// worlds. Rewards mix salvage with fuel and hull, so a contract is
// never just money — it is the next leg's budget, priced in advance.
// Far worlds pay more: the Kestrel run is worth the noise it crosses.

import { distanceBetween, findSiteById } from './world-star-map.js';
import { formatClock } from './dissonance-front.js';
import { maxHull } from './upgrades.js';

const DELIVERY_REACH = 52;

function deliver(tone, targetId, salvage, fuel, deadline) {
  return { kind: 'deliver', tone, targetId, reward: { salvage, fuel }, deadline, status: 'active' };
}

function race(siteId, salvage, hull) {
  return { kind: 'race', siteId, reward: { salvage, hull }, status: 'active' };
}

function chart(goal, salvage, fuel) {
  return { kind: 'chart', goal, reward: { salvage, fuel }, status: 'active' };
}

export function createContractBoard() {
  return {
    slots: [
      deliver('THE HELD NOTE', 'kestrel', 16, 12, 150),
      race('bellwether', 18, 15),
      chart(3, 22, 10),
    ],
    queue: [
      deliver('COPPER HUM', 'morrow', 20, 14, 420),
      chart(5, 26, 12),
      deliver('TIDEGLASS', 'lumen', 14, 8, 300),
      chart(8, 34, 16),
      chart(5, 26, 12),
      chart(8, 34, 16),
      deliver('BLUE LANTERN', 'vesper', 24, 10, 480),
      chart(10, 40, 20),
    ],
    done: 0,
    failed: 0,
  };
}

// ------------------------------------------------------------ board language

export function contractTitle(state, contract) {
  if (contract.kind === 'deliver') {
    const target = findSiteById(state.sites, contract.targetId);
    return 'Carry ' + contract.tone + ' → ' + (target ? target.name : '?');
  }
  if (contract.kind === 'race') {
    const site = findSiteById(state.sites, contract.siteId);
    return (site ? site.tone : '?') + ' race';
  }
  return 'Chart ' + contract.goal + ' worlds';
}

export function contractRewardText(contract) {
  const reward = contract.reward;
  return '◆' + reward.salvage +
    (reward.fuel ? ' +' + reward.fuel + 'F' : '') +
    (reward.hull ? ' +' + reward.hull + 'H' : '');
}

export function contractDeadlineText(state, contract) {
  if (contract.kind === 'deliver') return 'by ' + formatClock(contract.deadline);
  if (contract.kind === 'race') return 'before noise';
  return 'open';
}

function recordedCount(state) {
  return state.sites.filter((site) => site.recorded).length;
}

export function contractProgress(state, contract) {
  if (contract.kind === 'chart') {
    return { now: recordedCount(state), goal: contract.goal, label: '' };
  }
  if (contract.kind === 'deliver') {
    const aboard = state.harmonics.includes(contract.tone);
    return {
      now: aboard ? 1 : 0,
      goal: 1,
      label: aboard ? 'tone aboard — fly it there' : 'record the tone first',
    };
  }
  const site = findSiteById(state.sites, contract.siteId);
  return { now: site && site.recorded ? 1 : 0, goal: 1, label: '' };
}

// Where a click on the contract row should plot the course.
export function contractTargetSite(state, contract) {
  if (contract.kind === 'deliver') {
    return findSiteById(state.sites, contract.targetId);
  }
  if (contract.kind === 'race') {
    return findSiteById(state.sites, contract.siteId);
  }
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

// ------------------------------------------------------------------ lifecycle

function judgeContract(state, contract) {
  if (contract.kind === 'deliver') {
    const target = findSiteById(state.sites, contract.targetId);
    if (!target || target.swallowed) return 'fail';
    const dist = distanceBetween(state.ship.x, state.ship.y, target.x, target.y);
    if (state.harmonics.includes(contract.tone) && dist <= DELIVERY_REACH) return 'complete';
    if (state.time > contract.deadline) return 'fail';
    return null;
  }
  if (contract.kind === 'race') {
    const site = findSiteById(state.sites, contract.siteId);
    if (!site) return 'fail';
    if (site.recorded) return 'complete';
    if (site.swallowed) return 'fail';
    return null;
  }
  if (recordedCount(state) >= contract.goal) return 'complete';
  return null;
}

function payReward(state, contract) {
  const reward = contract.reward;
  state.salvage += reward.salvage;
  if (reward.fuel) state.fuel = Math.min(100, state.fuel + reward.fuel);
  if (reward.hull) state.hull = Math.min(maxHull(state), state.hull + reward.hull);
}

function refillSlot(state, index) {
  const board = state.contracts;
  const next = board.queue.shift();
  if (next) {
    board.slots[index] = next;
    return;
  }
  const goal = Math.min(10, recordedCount(state) + 3);
  board.slots[index] = chart(goal, 26 + goal, 12);
}

// Judge every active contract once. Completions pay immediately and
// the slot refills from the queue in the same breath; failures refill
// too, but pay nothing and count against the board's record.
export function updateContracts(state) {
  const events = [];
  const board = state.contracts;
  board.slots.forEach((contract, index) => {
    if (!contract || contract.status !== 'active') return;
    const verdict = judgeContract(state, contract);
    if (verdict === 'complete') {
      payReward(state, contract);
      board.done += 1;
      events.push({ type: 'complete', contract, title: contractTitle(state, contract) });
      refillSlot(state, index);
    } else if (verdict === 'fail') {
      board.failed += 1;
      events.push({ type: 'fail', contract, title: contractTitle(state, contract) });
      refillSlot(state, index);
    }
  });
  return events;
}
