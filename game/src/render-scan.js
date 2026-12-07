// render-scan.js — the scan answering out loud: sonar pulse rings
// from the ship, tone-tinted rings answering off the world, one wide
// echo rolling past the disc, and the progress percent east of it.

import { PALETTE } from './render-palette.js';
import { drawMapLabel } from './render-labels.js';
import { scanRange } from './upgrades.js';

export function drawScanEffects(ctx, state) {
  const ship = state.ship;
  if (!state.scan.active) {
    // Standing scan-range ring: shows reach before the pilot commits.
    // While a scan runs the pulse rings below replace it, so the focal
    // pair is never crossed by a big idle circle.
    ctx.strokeStyle = 'rgba(101, 230, 224, 0.27)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 8]);
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, scanRange(state), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  const site = state.sites.find((s) => s.id === state.scan.siteId);
  if (!site) return;
  // The scan answers out loud: bold pulse waves expand from the ship,
  // and the world answers in its own tone colour — sonar rings with
  // gaps top and bottom so they never fight the world's name.
  for (let r = 0; r < 3; r++) {
    const phase = (state.scan.pulsePhase + r / 3) % 1;
    const radius = 20 + phase * 74;
    ctx.strokeStyle = 'rgba(101, 230, 224, ' + (0.8 - phase * 0.58) + ')';
    ctx.lineWidth = 3.6 - phase * 1.2;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Rings travelling ship -> site: the contact visibly answering back,
  // tinted toward the tone being recorded.
  for (let r = 0; r < 3; r++) {
    const phase = (state.scan.pulsePhase * 0.9 + r / 3) % 1;
    const radius = 14 + phase * (site.radius + 14);
    ctx.strokeStyle = r === 2 ? site.toneColor : 'rgba(101, 230, 224, ' + (0.92 - phase * 0.5) + ')';
    ctx.globalAlpha = r === 2 ? 0.55 : 1;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(site.x, site.y, radius, Math.PI * 0.14, Math.PI * 0.86);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(site.x, site.y, radius, Math.PI * 1.14, Math.PI * 1.86);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // One wide echo ring rolling past the disc: the answer, heard.
  const echoPhase = (state.scan.pulsePhase * 0.55) % 1;
  ctx.strokeStyle = site.toneColor;
  ctx.globalAlpha = 0.34 - echoPhase * 0.22;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius + 26 + echoPhase * 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(101,230,224,0.55)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(site.x, site.y);
  ctx.stroke();
  // Progress arc around the site; the percent stacks east of the disc,
  // clear of the banner above, the ship on the western limb, and the
  // neighbouring world's sublabel.
  ctx.strokeStyle = PALETTE.scan;
  ctx.lineWidth = 5.2;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius + 15, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
  ctx.stroke();
  drawMapLabel(ctx, Math.round(state.scan.progress * 100) + '%', site.x + site.radius + 64, site.y - 32, 26, PALETTE.scan, 'center', 1);
  drawMapLabel(ctx, 'SCANNING', site.x + site.radius + 64, site.y - 9, 12, PALETTE.scan, 'center', 0.9);
}

// The moth survey ship: amber swept wings with notched trailing
// edges, white fork prongs and antennae ahead of a glowing cyan core —
// a silhouette no rival dart shares. Halo, streaks and plumes make
// speed and thrust read in a still frame.
