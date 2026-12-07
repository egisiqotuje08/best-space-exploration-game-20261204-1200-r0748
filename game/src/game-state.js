// game-state.js — the survey's state and the small helpers every system
// shares: building a fresh run, writing the ship log, bursting particles,
// raising banners and floaters, and plotting a selected course.

import {
  createSiteCatalogue, createGravityWells, createEchoLaneDefinitions,
  createMineBelt, createStarfield,
} from './world-star-map.js';
import { createSurveyShip } from './ship-flight.js';
import { plotCourseToSite } from './route-planner.js';
import { createScanState } from './scan-pulse.js';
import { createCache } from './discoveries.js';
import { createFrontState } from './dissonance-front.js';
import { createMarket } from './market.js';
import { createContractBoard } from './contracts.js';
import { createUpgradeState } from './upgrades.js';

export function createGameState() {
  return {
    mode: 'title',
    time: 0,
    ship: createSurveyShip(),
    fuel: 100,
    hull: 100,
    salvage: 12,
    market: createMarket(),
    contracts: createContractBoard(),
    upgrades: createUpgradeState(),
    sites: createSiteCatalogue(),
    wells: createGravityWells(),
    lanes: createEchoLaneDefinitions().map((lane) => ({ ...lane, open: false })),
    mines: createMineBelt(),
    minesRevealed: false,
    // One derelict cache is charted from launch; the rest are discoveries.
    caches: [createCache(300, 470, 'launch')],
    harmonics: [],
    selectedId: null,
    route: null,
    scan: createScanState(),
    front: createFrontState(),
    quietGap: { until: -1, y: 0 },
    frontTimetableKnown: false,
    allTonesNamed: false,
    laneProximity: Infinity,
    tollCooldown: 0,
    trail: [],
    trailTimer: 0,
    floaters: [],
    lastSalvageGain: 0,
    log: [{ tag: 'SHIP', text: 'MOTH awake. Five tones, then home.', at: 0 }],
    particles: [],
    banner: null,
    discoveryPulse: null,
    endReason: '',
    noiseWarnAt: 0,
    dockHintShown: false,
    stars: createStarfield(230),
  };
}

export function pushLog(state, tag, text) {
  state.log.push({ tag, text, at: state.time });
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export function burstParticles(state, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + state.time;
    const speed = 26 + (i % 5) * 11;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.9,
      maxLife: 0.9,
      size: 2.6,
      color,
    });
  }
}

export function showBanner(state, title, subtitle, color) {
  state.banner = { title, subtitle, color, until: state.time + 3.4 };
}

export function selectSiteAndPlot(state, site) {
  if (!site) return;
  state.selectedId = site.id;
  state.route = plotCourseToSite(state, site);
}


// A rising scrap of text over the map: '+◆8', a contract reward, a fine.
export function spawnFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, until: state.time + 1.6 });
  if (state.floaters.length > 12) state.floaters.splice(0, state.floaters.length - 12);
}
