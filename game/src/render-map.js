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

// The derelict west of QUIETUS: a survey ship that did not make it
// home — snapped hull, bent mast, debris trailing off, one amber
// beacon still blinking. Scenery only; the place tells its own story.
function drawDerelict(ctx, state) {
  const x = 258;
  const y = 348;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.42);
  // Debris shards trailing the break.
  ctx.fillStyle = 'rgba(150, 140, 125, 0.8)';
  for (const [dx, dy, s] of [[26, 9, 3.2], [34, 3, 2.2], [22, 15, 1.8], [-24, -10, 2]]) {
    ctx.beginPath();
    ctx.moveTo(dx, dy - s);
    ctx.lineTo(dx + s * 1.4, dy + s * 0.6);
    ctx.lineTo(dx - s, dy + s);
    ctx.closePath();
    ctx.fill();
  }
  // Stern section: torn hull with a lit rim on the north-west edge.
  ctx.fillStyle = '#5d5546';
  ctx.beginPath();
  ctx.moveTo(-20, -5);
  ctx.lineTo(-4, -7);
  ctx.lineTo(2, -2);
  ctx.lineTo(-3, 1);
  ctx.lineTo(3, 4);
  ctx.lineTo(-6, 7);
  ctx.lineTo(-20, 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 224, 180, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-20, -5);
  ctx.lineTo(-4, -7);
  ctx.stroke();
  // Bow section, drifted apart across the break.
  ctx.fillStyle = '#6b6152';
  ctx.beginPath();
  ctx.moveTo(9, -4);
  ctx.lineTo(22, -1);
  ctx.lineTo(24, 2);
  ctx.lineTo(10, 5);
  ctx.lineTo(13, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 224, 180, 0.5)';
  ctx.beginPath();
  ctx.moveTo(9, -4);
  ctx.lineTo(22, -1);
  ctx.stroke();
  // Bent mast and a snapped antenna.
  ctx.strokeStyle = '#8a7d68';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-8, -6);
  ctx.lineTo(-13, -17);
  ctx.lineTo(-9, -20);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(14, -3);
  ctx.lineTo(20, -11);
  ctx.stroke();
  // Dark portholes.
  ctx.fillStyle = '#141a20';
  for (const px of [-14, -8, 14]) {
    ctx.beginPath();
    ctx.arc(px, 0, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // The beacon that outlived the crew.
  const blink = Math.sin(state.time * 2.2) > 0.35;
  if (blink) {
    const glow = ctx.createRadialGradient(x - 12, y - 16, 0.5, x - 12, y - 16, 9);
    glow.addColorStop(0, 'rgba(255, 190, 90, 0.9)');
    glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 21, y - 25, 18, 18);
    ctx.fillStyle = '#ffcf87';
    ctx.beginPath();
    ctx.arc(x - 12, y - 16, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  drawMapLabel(ctx, 'DERELICT', x, y + 24, 10, PALETTE.muted, 'center', 0.5);
}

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
