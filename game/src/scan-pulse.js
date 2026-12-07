// The scan that answers. Progress belongs to the site, so a lost contact
// can be resumed later instead of making the pilot start over.

import { distanceBetween, findSiteById } from './world-star-map.js';
import { scanRange, scanDuration } from './upgrades.js';

export const SCAN = {
  range: 170,
  duration: 2.4,
  fuelCost: 6,
  graceOutOfRange: 1.6,
};

function storedProgress(site) {
  if (site.scanProgress === undefined) site.scanProgress = 0;
  site.scanProgress = Math.max(0, Math.min(1, site.scanProgress));
  return site.scanProgress;
}

export function createScanState() {
  return { active: false, siteId: null, progress: 0, outTimer: 0, pulsePhase: 0 };
}

export function siteInScanRange(state, site) {
  return distanceBetween(state.ship.x, state.ship.y, site.x, site.y) <= scanRange(state);
}

export function canStartScan(state, site) {
  if (!site || site.recorded || site.swallowed) return false;
  if (state.scan.active || state.fuel < SCAN.fuelCost) return false;
  return siteInScanRange(state, site);
}

// Fuel is spent up front; resuming a site still requires a new scan attempt.
export function beginHarmonicScan(state, site) {
  if (!canStartScan(state, site)) return false;
  state.fuel = Math.max(0, state.fuel - SCAN.fuelCost);
  state.scan.active = true;
  state.scan.siteId = site.id;
  state.scan.progress = storedProgress(site);
  state.scan.outTimer = 0;
  return true;
}

// Returns 'complete', 'lost', or null. Contact loss resets only the active
// scan; the site's saved progress remains available for the next attempt.
export function updateHarmonicScan(state, dt) {
  const scan = state.scan;
  scan.pulsePhase += dt;
  if (!scan.active) return null;

  const site = findSiteById(state.sites, scan.siteId);
  if (!site || site.swallowed) {
    scan.active = false;
    scan.progress = 0;
    return 'lost';
  }

  storedProgress(site);
  if (siteInScanRange(state, site)) {
    scan.outTimer = 0;
    scan.progress = Math.min(1, scan.progress + dt / scanDuration(state));
    site.scanProgress = scan.progress;

    if (scan.progress >= 1) {
      site.scanProgress = 1;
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
  return Math.round(Math.max(0, Math.min(1, state.scan.progress)) * 100);
}

export function siteScanPercent(site) {
  if (!site || site.scanProgress === undefined) return 0;
  return Math.round(Math.max(0, Math.min(1, site.scanProgress)) * 100);
}

export function partialToneName(site) {
  const tone = site && typeof site.tone === 'string' ? site.tone : '';
  const progress = site && site.scanProgress !== undefined
    ? Math.max(0, Math.min(1, site.scanProgress))
    : 0;
  const revealed = Math.floor(progress * tone.length);
  return Array.from(tone, (character, index) => {
    if (character === ' ') return ' ';
    return index < revealed ? character : '·';
  }).join('');
}

export function scanAnswerText(state, site) {
  return partialToneName(site) + ' resolving ' + siteScanPercent(site) + '%';
}

// Nearest unscanned site inside range, for the HUD hint and quick scan input.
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
