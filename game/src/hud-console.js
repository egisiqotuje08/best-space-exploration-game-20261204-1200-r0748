// hud-console.js — the survey console's upper half: title, objective,
// harmonics with their sonar echoes, resources, the front clock, the
// Choir Market quote line + ticker with WAS prices, the compact
// selected-course card, and the SCAN/NEXT buttons.

import { HOME_BEACON, distanceBetween } from './world-star-map.js';
import { PALETTE } from './render-palette.js';
import { PANEL, PANEL_BUTTONS, BUY_FUEL_BUTTON, panelText, sectionHeader } from './hud-shared.js';
import { frontEtaSeconds, formatClock } from './dissonance-front.js';
import { HARMONICS_TO_WIN, selectedSite, siteToneIsNamed } from './discoveries.js';
import { siteInScanRange, scanProgressPercent } from './scan-pulse.js';
import { shipSpeed } from './ship-flight.js';
import { marketQuotes, arrowGlyph, homeFuelDeal } from './market.js';
import { scanRange } from './upgrades.js';

export function drawPanelTitle(ctx) {
  panelText(ctx, 'THE QUIET CHOIR', PANEL.x, 20, 27, PALETTE.ink, 'left', true);
  panelText(ctx, 'SURVEY VESSEL MOTH // SYSTEM 04', PANEL.x, 39, 11.5, PALETTE.muted, 'left', false);
}

export function drawObjectiveBanner(ctx, state) {
  const y = 48;
  ctx.fillStyle = PANEL.inset;
  ctx.fillRect(PANEL.x, y, PANEL.width, 29);
  ctx.strokeStyle = PALETTE.route;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(PANEL.x, y, PANEL.width, 29);
  const remaining = HARMONICS_TO_WIN - state.harmonics.length;
  if (remaining > 0) {
    panelText(ctx, 'RECORD 5 HARMONICS — DOCK HOME', PANEL.x + PANEL.width / 2, y + 15, 15, '#ffe9b8', 'center', true);
  } else {
    panelText(ctx, '5 HARMONICS — DOCK AT HOME NOW', PANEL.x + PANEL.width / 2, y + 15, 15, PALETTE.good, 'center', true);
  }
}

export function drawHarmonicsRow(ctx, state) {
  const y = 94;
  panelText(ctx, 'HARMONICS', PANEL.x, y, 14, PALETTE.muted, 'left', true);
  panelText(ctx, state.harmonics.length + ' / ' + HARMONICS_TO_WIN, PANEL.x + PANEL.width, y, 23, PALETTE.ink, 'right', true);
  for (let i = 0; i < HARMONICS_TO_WIN; i++) {
    const cx = PANEL.x + 13 + i * 34;
    const cy = y + 18;
    const tone = state.harmonics[i];
    const site = tone ? state.sites.find((s) => s.tone === tone) : null;
    ctx.strokeStyle = site ? site.toneColor : '#3d5a6e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.stroke();
    if (site) {
      // A recorded tone echoes: dashed ring outside the solid one,
      // the same sonar motif the map rings carry.
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, 13.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ctx.fillStyle = site.toneColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const names = state.harmonics.length ? state.harmonics.slice(-3).join(' · ') : 'none recorded yet';
  panelText(ctx, names, PANEL.x, y + 35, 11.5, PALETTE.muted, 'left', false);
}

export function drawResourceBars(ctx, state) {
  drawOneBar(ctx, 'FUEL', state.fuel, 100, 146, state.fuel <= 22 ? PALETTE.danger : PALETTE.route);
  drawOneBar(ctx, 'HULL', state.hull, state.upgrades['choir-plating'] ? 125 : 100, 178, state.hull <= 30 ? PALETTE.danger : PALETTE.good);
}

function drawOneBar(ctx, label, value, max, y, color) {
  panelText(ctx, label, PANEL.x, y, 14, PALETTE.muted, 'left', true);
  panelText(ctx, String(Math.round(value)), PANEL.x + PANEL.width, y, 23, color, 'right', true);
  const barY = y + 9;
  ctx.fillStyle = '#0a1622';
  ctx.fillRect(PANEL.x, barY, PANEL.width, 11);
  ctx.fillStyle = color;
  ctx.fillRect(PANEL.x, barY, (PANEL.width * Math.max(0, Math.min(max, value))) / max, 11);
  ctx.strokeStyle = PANEL.edge;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(PANEL.x, barY, PANEL.width, 11);
}

export function drawFrontClock(ctx, state) {
  const y = 212;
  const eta = frontEtaSeconds(state);
  const urgent = eta < 60;
  panelText(ctx, 'NOISE FRONT REACHES HOME IN', PANEL.x, y, 12.5, PALETTE.muted, 'left', true);
  panelText(ctx, formatClock(eta), PANEL.x + PANEL.width, y, 25, urgent ? PALETTE.danger : '#ffb3b8', 'right', true);
  const charted = state.sites.filter((s) => s.recorded).length;
  const lanesOpen = state.lanes.filter((l) => l.open).length;
  panelText(ctx, 'TIME ' + formatClock(state.time) + ' · SPEED ' + Math.round(shipSpeed(state.ship)) + ' · WORLDS ' + charted + '/10 · LANES ' + lanesOpen + '/3', PANEL.x, y + 18, 12, PALETTE.muted, 'left', false);
}

// The Choir Market in one quote line plus a ticker: cache and toll
// with their WAS on the quote line, home fuel and the buy deal on the
// ticker beneath. Prices turn every half minute; the WAS is the
// decision, so it stays bold enough to read at a glance.

// The Choir Market in one quote line plus a ticker: cache and toll
// with their WAS on the quote line, home fuel and the buy deal on the
// ticker beneath. Prices turn every half minute; the WAS is the
// decision, so it stays bold enough to read at a glance.
export function drawChoirMarket(ctx, state) {
  const quotes = marketQuotes(state);
  sectionHeader(ctx, 'CHOIR MARKET', 246, '◆ ' + state.salvage, PALETTE.route);
  const cacheText = 'CACHE +' + quotes.cache.now + 'F ' + arrowGlyph(quotes.cache);
  panelText(ctx, cacheText, PANEL.x, 262, 13.5, PALETTE.good, 'left', true);
  panelText(ctx, '(WAS +' + quotes.cache.was + ')', PANEL.x + 112, 262, 11.5, PALETTE.muted, 'left', false);
  const tollText = 'TOLL ◆' + quotes.toll.now + ' ' + arrowGlyph(quotes.toll);
  panelText(ctx, tollText, PANEL.x + 196, 262, 13.5, PALETTE.lane, 'left', true);
  panelText(ctx, '(WAS ◆' + quotes.toll.was + ')', PANEL.x + 272, 262, 11.5, PALETTE.muted, 'left', false);
  const fuelText = 'FUEL @HOME ' + quotes.fuel.now + 'F/◆ ' + arrowGlyph(quotes.fuel);
  panelText(ctx, fuelText, PANEL.x, 278, 12.5, PALETTE.route, 'left', true);
  panelText(ctx, '(WAS ' + quotes.fuel.was + ')', PANEL.x + 140, 278, 11, PALETTE.muted, 'left', false);
  drawBuyFuelButton(ctx, state);
}

function drawBuyFuelButton(ctx, state) {
  const b = BUY_FUEL_BUTTON;
  const deal = homeFuelDeal(state);
  const nearHome = distanceBetween(state.ship.x, state.ship.y, HOME_BEACON.x, HOME_BEACON.y) <= HOME_BEACON.dockRadius;
  const ready = nearHome && state.salvage >= deal.cost && state.fuel < 100;
  ctx.fillStyle = ready ? PALETTE.route : '#22384c';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = ready ? '#ffe9b8' : PANEL.edge;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  panelText(ctx, 'BUY ' + deal.fuel + 'F · ◆' + deal.cost, b.x + b.w / 2, b.y + b.h / 2, 11.5, ready ? '#241a04' : PALETTE.muted, 'center', true);
}

export function drawSelectedCourseCard(ctx, state) {
  const y = 294;
  ctx.fillStyle = PANEL.inset;
  ctx.fillRect(PANEL.x, y, PANEL.width, 86);
  ctx.strokeStyle = PANEL.edge;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(PANEL.x, y, PANEL.width, 86);
  const site = selectedSite(state);
  const ringX = PANEL.x + PANEL.width - 36;
  const ringY = y + 40;
  if (!site && state.route && state.route.targetId === 'home') {
    panelText(ctx, 'HOME BEACON', PANEL.x + 12, y + 17, 19, PALETTE.good, 'left', true);
    panelText(ctx, 'DOCKING RING · SURVEY COMPLETE', PANEL.x + 12, y + 33, 12, PALETTE.muted, 'left', true);
    panelText(ctx, 'Five harmonics aboard. Ride home.', PANEL.x + 12, y + 49, 13.5, PALETTE.ink, 'left', false);
    const was = state.route.wasEstimate ? ' (WAS ' + state.route.wasEstimate + ')' : '';
    const toll = state.route.toll ? 'TOLL ◆' + state.route.toll + ' · ' : '';
    panelText(ctx, 'COURSE ≈' + state.route.fuelEstimate + ' FUEL' + was, PANEL.x + 12, y + 66, 15, PALETTE.route, 'left', true);
    panelText(ctx, toll + 'TANKS ' + Math.round(state.fuel) + ' · DRIFT FREE', PANEL.x + 12, y + 79, 11, PALETTE.muted, 'left', false);
    drawScanRing(ctx, state, null, ringX, ringY);
    return;
  }
  if (!site) {
    panelText(ctx, 'NO COURSE PLOTTED', PANEL.x + 12, y + 19, 17, PALETTE.ink, 'left', true);
    panelText(ctx, 'Click a world — or a contract — to plot', PANEL.x + 12, y + 42, 13.5, PALETTE.muted, 'left', false);
    panelText(ctx, 'a priced course. Fly in range, then scan.', PANEL.x + 12, y + 59, 13.5, PALETTE.muted, 'left', false);
    drawScanRing(ctx, state, null, ringX, ringY);
    return;
  }
  const dist = Math.round(distanceBetween(state.ship.x, state.ship.y, site.x, site.y));
  panelText(ctx, site.name, PANEL.x + 12, y + 17, 19, PALETTE.ink, 'left', true);
  panelText(ctx, site.kindLabel + ' · ' + dist + ' PX OUT', PANEL.x + 12, y + 33, 12, PALETTE.muted, 'left', true);
  const toneText = site.recorded ? 'TONE ' + site.tone + ' — RECORDED'
    : siteToneIsNamed(state, site) ? 'TONE ' + site.tone + ' — UNRECORDED'
    : 'TONE UNRECORDED';
  const hazardText = site.recorded ? site.hazard : 'UNSURVEYED';
  panelText(ctx, toneText + ' · ' + site.gravity + ' · ' + hazardText, PANEL.x + 12, y + 49, 12.5, site.toneColor, 'left', true);
  const estimate = state.route && state.route.targetId === site.id ? state.route.fuelEstimate : null;
  const was = state.route && state.route.wasEstimate ? ' (WAS ' + state.route.wasEstimate + ')' : '';
  const toll = state.route && state.route.toll ? ' · TOLL ◆' + state.route.toll : '';
  panelText(ctx, estimate !== null ? 'COURSE ≈' + estimate + ' FUEL' + was + toll : 'COURSE —', PANEL.x + 12, y + 66, 15, PALETTE.route, 'left', true);
  // Fuel beside the price: the route is a decision against the tanks.
  panelText(ctx, 'TANKS ' + Math.round(state.fuel) + ' · DRIFT FREE · SCAN −6F', PANEL.x + 12, y + 79, 10.5, PALETTE.muted, 'left', false);
  drawScanRing(ctx, state, site, ringX, ringY);
}

// The resonance ring: while scanning it fills with the held contact and
// counts the percent; at rest it shows how close the ship is to range.

// The resonance ring: while scanning it fills with the held contact and
// counts the percent; at rest it shows how close the ship is to range.
export function drawScanRing(ctx, state, site, cx, cy) {
  const r = 21;
  // Sonar dial ticks: twelve bearings around the resonance ring, the
  // console echoing the map's listening motif.
  ctx.strokeStyle = 'rgba(101, 230, 224, 0.4)';
  ctx.lineWidth = 1.4;
  for (let t = 0; t < 12; t++) {
    const a = (t / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4));
    ctx.lineTo(cx + Math.cos(a) * (r + 8), cy + Math.sin(a) * (r + 8));
    ctx.stroke();
  }
  ctx.strokeStyle = '#22384c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  if (state.scan.active) {
    ctx.strokeStyle = PALETTE.scan;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
    ctx.stroke();
    panelText(ctx, scanProgressPercent(state) + '%', cx, cy, 15, PALETTE.scan, 'center', true);
    panelText(ctx, 'SCANNING', cx, cy + r + 11, 10, PALETTE.scan, 'center', true);
    return;
  }
  if (site && !site.recorded && !site.swallowed) {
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

// Two console buttons under the site card: SCAN (lit in range) and NEXT.

// Two console buttons under the site card: SCAN (lit in range) and NEXT.
export function drawConsoleButtons(ctx, state) {
  const scan = PANEL_BUTTONS.scan;
  const next = PANEL_BUTTONS.next;
  const site = selectedSite(state);
  const mode = state.scan.active ? 'scanning'
    : site && site.swallowed ? 'swallowed'
    : site && site.recorded ? 'recorded'
    : site && siteInScanRange(state, site) ? 'inrange'
    : state.route && state.route.targetId === 'home' ? 'home'
    : 'far';
  const scanReady = mode === 'inrange';
  ctx.fillStyle = scanReady ? PALETTE.good : '#22384c';
  ctx.fillRect(scan.x, scan.y, scan.w, scan.h);
  ctx.strokeStyle = scanReady ? '#c9ffe4' : PANEL.edge;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(scan.x, scan.y, scan.w, scan.h);
  const scanLabel = mode === 'scanning' ? 'SCANNING…'
    : mode === 'recorded' ? 'RECORDED'
    : mode === 'swallowed' ? 'SWALLOWED'
    : mode === 'home' ? 'DOCK — FLY IN'
    : 'SCAN · SPACE';
  panelText(ctx, scanLabel, scan.x + scan.w / 2, scan.y + scan.h / 2, 15, scanReady ? '#0a2018' : PALETTE.muted, 'center', true);
  ctx.fillStyle = '#22384c';
  ctx.fillRect(next.x, next.y, next.w, next.h);
  ctx.strokeStyle = PANEL.edge;
  ctx.strokeRect(next.x, next.y, next.w, next.h);
  panelText(ctx, 'NEXT · TAB', next.x + next.w / 2, next.y + next.h / 2, 14, PALETTE.ink, 'center', true);
}

// The contract board: three cards, each a reason to fly somewhere the
// greedy line would not. Two lines per card — the offer and its reward,
// then progress against its deadline. Click a card to plot its course.
