// render-map.js — the chart assembled: backdrop, lanes, worlds, ship,
// in the order a pilot reads them. Drawing lives in the render-*
// modules by job; this file only composes the frame.

import { drawMapBackdrop, drawGravityWells } from './render-backdrop.js';
import { drawWorlds } from './render-worlds.js';
import { drawEchoLanes, drawLaneLabels, drawPlottedCourse } from './render-lanes.js';
import { drawMineBelt, drawFuelCaches, drawHomeBeacon, drawDissonanceFront, drawContractMarkers } from './render-chart.js';
import { drawDerelict, drawDiscoveryPulse, drawDiscoveryBanner } from './render-scenery.js';
import { drawSurveyShip, drawShipTrail, drawParticles } from './render-ship.js';
import { drawScanEffects } from './render-scan.js';

export { PALETTE } from './render-palette.js';
export { drawPillLabel, drawMapLabel } from './render-labels.js';

export function renderMap(ctx, state) {
  drawMapBackdrop(ctx, state);
  drawGravityWells(ctx, state);
  drawEchoLanes(ctx, state);
  drawMineBelt(ctx, state);
  drawFuelCaches(ctx, state);
  drawHomeBeacon(ctx, state);
  drawDerelict(ctx, state);
  drawWorlds(ctx, state);
  // Chart annotations sit on top of the worlds they annotate.
  drawLaneLabels(ctx, state);
  drawPlottedCourse(ctx, state);
  drawContractMarkers(ctx, state);
  drawDiscoveryPulse(ctx, state);
  drawDissonanceFront(ctx, state);
  drawScanEffects(ctx, state);
  drawShipTrail(ctx, state);
  drawSurveyShip(ctx, state);
  drawParticles(ctx, state);
  drawDiscoveryBanner(ctx, state);
}
