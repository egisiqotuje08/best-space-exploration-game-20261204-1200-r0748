// hud-course.js — the selected course card and its resonance ring: the
// world surveyed, its tone resolving as the scan answers, and the course
// priced with its WAS and toll.

import { HOME_BEACON, distanceBetween } from './world-star-map.js';
import { PALETTE } from './palette.js';
import { selectedSite, siteToneIsNamed } from './discoveries.js';
import { siteInScanRange, scanProgressPercent, siteScanPercent, partialToneName } from './scan-pulse.js';
import { scanRange } from './upgrades.js';
import { PANEL, panelText } from './hud-panels.js';

export function drawSelectedCourseCard(ctx, state) {
  const y = 346;
  ctx.fillStyle = PANEL.inset;
  ctx.fillRect(PANEL.x, y, PANEL.width, 114);
  ctx.strokeStyle = PANEL.edge;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(PANEL.x, y, PANEL.width, 114);

  const site = selectedSite(state);
  const ringX = PANEL.x + PANEL.width - 40;
  const ringY = y + 52;

  if (!site && state.route && state.route.targetId === 'home') {
    panelText(ctx, 'HOME BEACON', PANEL.x + 12, y + 22, 20, PALETTE.good, 'left', true);
    panelText(ctx, 'DOCKING RING · SURVEY COMPLETE', PANEL.x + 12, y + 42, 13.5, PALETTE.muted, 'left', true);
    panelText(ctx, 'Five harmonics aboard. Ride home.', PANEL.x + 12, y + 62, 14.5, PALETTE.ink, 'left', false);
    const was = state.route.wasEstimate ? ' (WAS ' + state.route.wasEstimate + ')' : '';
    const toll = state.route.toll ? ' · TOLL ◆' + state.route.toll : '';
    panelText(ctx, 'COURSE ≈' + state.route.fuelEstimate + ' FUEL' + was + toll, PANEL.x + 12, y + 98, 15, PALETTE.route, 'left', true);
    drawScanRing(ctx, state, null, ringX, ringY);
    return;
  }

  if (!site) {
    panelText(ctx, 'NO COURSE PLOTTED', PANEL.x + 12, y + 22, 18, PALETTE.ink, 'left', true);
    panelText(ctx, 'Click a world — or a contract — to plot', PANEL.x + 12, y + 48, 14.5, PALETTE.muted, 'left', false);
    panelText(ctx, 'a priced course. Fly in range, then scan.', PANEL.x + 12, y + 68, 14.5, PALETTE.muted, 'left', false);
    drawScanRing(ctx, state, null, ringX, ringY);
    return;
  }

  const dist = Math.round(distanceBetween(state.ship.x, state.ship.y, site.x, site.y));
  panelText(ctx, site.name, PANEL.x + 12, y + 22, 20, PALETTE.ink, 'left', true);
  panelText(ctx, site.kindLabel + ' · ' + dist + ' PX OUT', PANEL.x + 12, y + 42, 13.5, PALETTE.muted, 'left', true);
  const toneText = site.recorded
    ? 'TONE ' + site.tone + ' — RECORDED'
    : siteToneIsNamed(state, site) ? 'TONE ' + site.tone + ' — NAMED' : 'TONE UNRECORDED';
  panelText(ctx, toneText, PANEL.x + 12, y + 60, 14, site.toneColor, 'left', true);

  const scanningThisSite = state.scan && state.scan.active &&
    (!state.scan.siteId || state.scan.siteId === site.id);
  const kept = siteScanPercent(site);
  if (scanningThisSite) {
    panelText(ctx, partialToneName(site) + ' ' + scanProgressPercent(state) + '%', PANEL.x + 12, y + 76, 15, PALETTE.scan, 'left', true);
  } else if (kept > 0) {
    panelText(ctx, 'SCAN ' + kept + '% KEPT — resume in range', PANEL.x + 12, y + 76, 13.5, PALETTE.scan, 'left', true);
  } else {
    panelText(ctx, 'GRAVITY ' + site.gravity + ' · HAZARD ' + (site.recorded ? site.hazard : 'UNSURVEYED'), PANEL.x + 12, y + 76, 13.5, PALETTE.ink, 'left', false);
  }

  const route = state.route && state.route.targetId === site.id ? state.route : null;
  const was = route && route.wasEstimate ? ' (WAS ' + route.wasEstimate + ')' : '';
  const toll = route && route.toll ? ' · TOLL ◆' + route.toll : '';
  panelText(
    ctx,
    route ? 'COURSE ≈' + route.fuelEstimate + ' FUEL' + was + toll : 'COURSE —',
    PANEL.x + 12,
    y + 98,
    15,
    PALETTE.route,
    'left',
    true,
  );
  drawScanRing(ctx, state, site, ringX, ringY);
}

export function drawScanRing(ctx, state, site, cx, cy) {
  const r = 24;
  ctx.strokeStyle = '#22384c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  const scanningThisSite = site && state.scan && state.scan.active &&
    (!state.scan.siteId || state.scan.siteId === site.id);
  if (scanningThisSite) {
    ctx.strokeStyle = PALETTE.scan;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
    ctx.stroke();
    panelText(ctx, scanProgressPercent(state) + '%', cx, cy, 17, PALETTE.scan, 'center', true);
    panelText(ctx, 'SCANNING', cx, cy + r + 12, 10.5, PALETTE.scan, 'center', true);
    return;
  }

  const kept = site ? siteScanPercent(site) : 0;
  if (kept > 0) {
    ctx.strokeStyle = PALETTE.scan;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + kept / 100 * Math.PI * 2);
    ctx.stroke();
    panelText(ctx, kept + '%', cx, cy, 16, PALETTE.scan, 'center', true);
    panelText(ctx, 'KEPT', cx, cy + r + 12, 10.5, PALETTE.scan, 'center', true);
    return;
  }

  if (site) {
    const dist = distanceBetween(state.ship.x, state.ship.y, site.x, site.y);
    const range = scanRange(state);
    const frac = Math.max(0, Math.min(1, 1 - dist / (range * 1.6)));
    const inRange = siteInScanRange(state, site);
    ctx.strokeStyle = inRange ? PALETTE.good : '#3d5a6e';
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    panelText(ctx, Math.round(dist) + 'px', cx, cy, 13, inRange ? PALETTE.good : PALETTE.muted, 'center', true);
    panelText(ctx, inRange ? 'IN RANGE' : 'RANGE ' + range, cx, cy + r + 12, 10.5, inRange ? PALETTE.good : PALETTE.muted, 'center', true);
    return;
  }

  panelText(ctx, '—', cx, cy, 14, PALETTE.muted, 'center', true);
  panelText(ctx, 'RESONANCE', cx, cy + r + 12, 10.5, PALETTE.muted, 'center', true);
}

