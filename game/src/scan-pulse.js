// scan-pulse.js — the held contact that records a harmonic.
//
// A scan costs 6 fuel up front and 2.4 seconds of held contact inside
// the scanner's reach (220 px and 1.7 s with the Long-Ear Array).
// Drifting out of range starts a 1.6 s grace clock: get back inside
// the ring and the contact holds; let it run out and the scan is lost
// with the fuel already spent. The pulse phase drives the rings the
// chart draws expanding from the ship, so the ear's work is visible.

import { distanceBetween, findSiteById } from './world-star-map.js';
import { scanDuration, scanRange } from './upgrades.js';

export const SCAN = {
  fuelCost: 6,
  graceSeconds: 1.6,
};

export function createScanState() {
  return {
    active: false,
    siteId: null,
    progress: 0,
    pulsePhase: 0,
    grace: 0,
  };
}

export function scanProgressPercent(state) {
  return Math.round(state.scan.progress * 100);
}

export function siteInScanRange(state, site) {
  if (!site) return false;
  return distanceBetween(state.ship.x, state.ship.y, site.x, site.y) <= scanRange(state);
}

export function nearestScannableSite(state) {
  let best = null;
  let bestDist = Infinity;
  for (const site of state.sites) {
    if (site.recorded || site.swallowed) continue;
    const dist = distanceBetween(state.ship.x, state.ship.y, site.x, site.y);
    if (dist <= scanRange(state) && dist < bestDist) {
      best = site;
      bestDist = dist;
    }
  }
  return best;
}

// Start a scan. Returns false — spending nothing — when the world is
// out of reach, already recorded, swallowed, or the tanks cannot pay.
export function beginHarmonicScan(state, site) {
  if (!site || site.recorded || site.swallowed) return false;
  if (!siteInScanRange(state, site)) return false;
  if (state.fuel < SCAN.fuelCost) return false;
  state.fuel -= SCAN.fuelCost;
  state.scan.active = true;
  state.scan.siteId = site.id;
  state.scan.progress = 0;
  state.scan.pulsePhase = 0;
  state.scan.grace = SCAN.graceSeconds;
  return true;
}

// Advance the contact one tick. Returns 'complete' when the harmonic
// is recorded-ready, 'lost' when the grace clock runs out or the
// world is swallowed mid-scan, and null while the ear still holds.
export function updateHarmonicScan(state, dt) {
  const scan = state.scan;
  if (!scan.active) return null;
  scan.pulsePhase += dt;
  const site = findSiteById(state.sites, scan.siteId);
  if (!site || site.swallowed) {
    scan.active = false;
    scan.progress = 0;
    return 'lost';
  }
  if (siteInScanRange(state, site)) {
    scan.progress += dt / scanDuration(state);
    scan.grace = SCAN.graceSeconds;
    if (scan.progress >= 1) {
      scan.progress = 1;
      scan.active = false;
      return 'complete';
    }
    return null;
  }
  scan.grace -= dt;
  if (scan.grace <= 0) {
    scan.active = false;
    scan.progress = 0;
    return 'lost';
  }
  return null;
}
