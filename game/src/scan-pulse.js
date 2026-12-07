// scan-pulse.js — the scan that answers. A scan takes time, costs fuel,
// and only holds while the pilot stays in range, so recording a harmonic
// is a small act of commitment, not a button tap. The Long-Ear Array
// stretches the range and quickens the resonance.

import { distanceBetween, findSiteById } from './world-star-map.js';
import { scanRange, scanDuration } from './upgrades.js';

export const SCAN = {
  range: 170,
  duration: 2.4,      // seconds of held contact
  fuelCost: 6,
  graceOutOfRange: 1.6,
};

export function createScanState() {
  return { active: false, siteId: null, progress: 0, outTimer: 0, pulsePhase: 0 };
}

export function siteInScanRange(state, site) {
  return distanceBetween(state.ship.x, state.ship.y, site.x, site.y) <= scanRange(state);
}

export function canStartScan(state, site) {
  if (!site || site.recorded || site.swallowed) return false;
  if (state.scan.active) return false;
  if (state.fuel < SCAN.fuelCost) return false;
  return siteInScanRange(state, site);
}

// Begin a scan: fuel is spent up front, so abandoning one still stings.
export function beginHarmonicScan(state, site) {
  if (!canStartScan(state, site)) return false;
  state.fuel = Math.max(0, state.fuel - SCAN.fuelCost);
  state.scan.active = true;
  state.scan.siteId = site.id;
  state.scan.progress = 0;
  state.scan.outTimer = 0;
  return true;
}

// Advance the held scan. Returns 'complete', 'lost', or null. Drifting out
// of range pauses progress; staying out too long loses the contact.
export function updateHarmonicScan(state, dt) {
  const scan = state.scan;
  scan.pulsePhase += dt;
  if (!scan.active) return null;
  const site = findSiteById(state.sites, scan.siteId);
  if (!site || site.swallowed) {
    scan.active = false;
    return 'lost';
  }
  if (siteInScanRange(state, site)) {
    scan.outTimer = 0;
    scan.progress += dt / scanDuration(state);
    if (scan.progress >= 1) {
      scan.active = false;
      scan.progress = 0;
      return 'complete';
    }
  } else {
    scan.outTimer += dt;
    if (scan.outTimer > SCAN.graceOutOfRange) {
      scan.active = false;
      scan.progress = 0;
      return 'lost';
    }
  }
  return null;
}

export function scanProgressPercent(state) {
  return Math.round(state.scan.progress * 100);
}

// The nearest unscanned site inside scan range, for the HUD hint and for
// pilots who press SPACE without plotting first.
export function nearestScannableSite(state) {
  let best = null;
  let bestDist = Infinity;
  for (const site of state.sites) {
    if (site.recorded || site.swallowed) continue;
    const d = distanceBetween(state.ship.x, state.ship.y, site.x, site.y);
    if (d <= scanRange(state) && d < bestDist) {
      best = site;
      bestDist = d;
    }
  }
  return best;
}
