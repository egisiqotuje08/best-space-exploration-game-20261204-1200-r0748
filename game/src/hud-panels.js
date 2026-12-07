// The survey console beside the map: resources big enough to read at a
// glance, the Choir Market quoting its moving prices, and the ship log
// where every find lands in words.

import { PANEL_X, CANVAS_HEIGHT, HOME_BEACON, distanceBetween } from './world-star-map.js';
import { PALETTE } from './palette.js';
import { frontEtaSeconds, formatClock } from './dissonance-front.js';
import { HARMONICS_TO_WIN, selectedSite, siteToneIsNamed } from './discoveries.js';
import {
  siteInScanRange,
  scanProgressPercent,
  siteScanPercent,
  partialToneName,
} from './scan-pulse.js';
import { shipSpeed } from './ship-flight.js';
import { marketQuotes, arrowGlyph, homeFuelDeal } from './market.js';
import { salvageCap, scanRange, maxHull } from './upgrades.js';
import { drawContractBoard, drawChoirworks, drawShipLog } from './hud-board.js';
import { drawSelectedCourseCard } from './hud-course.js';

export const PANEL = {
  bg: '#101d2b',
  inset: '#17283a',
  edge: '#2a4a5e',
  x: PANEL_X + 18,
  width: 344,
};

export const PANEL_BUTTONS = {
  scan: { x: PANEL_X + 18, y: 464, w: 200, h: 24 },
  next: { x: PANEL_X + 226, y: 464, w: 136, h: 24 },
};

export const BUY_FUEL_BUTTON = { x: PANEL_X + 250, y: 306, w: 112, h: 20 };

export function panelText(ctx, text, x, y, size, color, align, bold) {
  ctx.font = (bold ? 'bold ' : '') + size + 'px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function sectionHeader(ctx, text, y, rightText, rightColor) {
  panelText(ctx, text, PANEL.x, y, 15, PALETTE.ink, 'left', true);
  if (rightText) {
    panelText(ctx, rightText, PANEL.x + PANEL.width, y, 15, rightColor || PALETTE.muted, 'right', true);
  }
  ctx.fillStyle = PANEL.edge;
  ctx.fillRect(PANEL.x, y + 10, PANEL.width, 1.4);
}

export function drawSidePanel(ctx, state) {
  ctx.fillStyle = PANEL.bg;
  ctx.fillRect(PANEL_X, 0, 1280 - PANEL_X, CANVAS_HEIGHT);
  ctx.fillStyle = '#2dd4c4';
  ctx.fillRect(PANEL_X, 0, 3, CANVAS_HEIGHT);

  drawPanelTitle(ctx);
  drawObjectiveBanner(ctx, state);
  drawHarmonicsRow(ctx, state);
  drawResourceBars(ctx, state);
  drawFrontClock(ctx, state);
  drawChoirMarket(ctx, state);
  drawSelectedCourseCard(ctx, state);
  drawConsoleButtons(ctx, state);
  drawContractBoard(ctx, state);
  drawChoirworks(ctx, state);
  drawShipLog(ctx, state);
}

export function drawPanelTitle(ctx) {
  panelText(ctx, 'THE QUIET CHOIR', PANEL.x, 24, 30, PALETTE.ink, 'left', true);
  panelText(ctx, 'SURVEY VESSEL MOTH // SYSTEM 04', PANEL.x, 46, 12.5, PALETTE.muted, 'left', false);
}

export function drawObjectiveBanner(ctx, state) {
  const y = 56;
  ctx.fillStyle = PANEL.inset;
  ctx.fillRect(PANEL.x, y, PANEL.width, 36);
  ctx.strokeStyle = PALETTE.route;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(PANEL.x, y, PANEL.width, 36);
  const complete = state.harmonics.length >= HARMONICS_TO_WIN;
  panelText(
    ctx,
    complete ? '5 HARMONICS — DOCK AT HOME NOW' : 'RECORD 5 HARMONICS — DOCK HOME',
    PANEL.x + PANEL.width / 2,
    y + 18,
    16.5,
    complete ? PALETTE.good : '#ffe9b8',
    'center',
    true,
  );
}

export function drawHarmonicsRow(ctx, state) {
  const y = 108;
  panelText(ctx, 'HARMONICS', PANEL.x, y, 15, PALETTE.muted, 'left', true);
  panelText(ctx, state.harmonics.length + ' / ' + HARMONICS_TO_WIN, PANEL.x + PANEL.width, y, 26, PALETTE.ink, 'right', true);

  for (let i = 0; i < HARMONICS_TO_WIN; i++) {
    const cx = PANEL.x + 14 + i * 36;
    const site = state.harmonics[i]
      ? state.sites.find((s) => s.tone === state.harmonics[i])
      : null;
    ctx.strokeStyle = site ? site.toneColor : '#3d5a6e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, 128, 11, 0, Math.PI * 2);
    ctx.stroke();
    if (site) {
      ctx.fillStyle = site.toneColor;
      ctx.beginPath();
      ctx.arc(cx, 128, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const names = state.harmonics.length ? state.harmonics.slice(-3).join(' · ') : 'none recorded yet';
  panelText(ctx, names, PANEL.x, 146, 12, PALETTE.muted, 'left', false);
}

export function drawResourceBars(ctx, state) {
  drawOneBar(ctx, 'FUEL', state.fuel, 100, 170, state.fuel <= 22 ? PALETTE.danger : PALETTE.route);
  drawOneBar(ctx, 'HULL', state.hull, maxHull(state), 204, state.hull <= 30 ? PALETTE.danger : PALETTE.good);
}

function drawOneBar(ctx, label, value, max, y, color) {
  panelText(ctx, label, PANEL.x, y, 15, PALETTE.muted, 'left', true);
  panelText(ctx, String(Math.round(value)), PANEL.x + PANEL.width, y, 26, color, 'right', true);
  ctx.fillStyle = '#0a1622';
  ctx.fillRect(PANEL.x, y + 10, PANEL.width, 12);
  ctx.fillStyle = color;
  ctx.fillRect(PANEL.x, y + 10, PANEL.width * Math.max(0, Math.min(max, value)) / max, 12);
  ctx.strokeStyle = PANEL.edge;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(PANEL.x, y + 10, PANEL.width, 12);
}

export function drawFrontClock(ctx, state) {
  const y = 240;
  const eta = frontEtaSeconds(state);
  panelText(ctx, 'NOISE FRONT REACHES HOME IN', PANEL.x, y, 13.5, PALETTE.muted, 'left', true);
  panelText(ctx, formatClock(eta), PANEL.x + PANEL.width, y, 30, eta < 60 ? PALETTE.danger : '#ffb3b8', 'right', true);
  const charted = state.sites.filter((s) => s.recorded).length;
  const lanesOpen = state.lanes.filter((l) => l.open).length;
  panelText(
    ctx,
    'TIME ' + formatClock(state.time) + ' · SPEED ' + Math.round(shipSpeed(state.ship)) +
      ' · WORLDS ' + charted + '/10 · LANES ' + lanesOpen + '/3',
    PANEL.x,
    260,
    13,
    PALETTE.muted,
    'left',
    false,
  );
}

export function drawChoirMarket(ctx, state) {
  const quotes = marketQuotes(state);
  sectionHeader(ctx, 'CHOIR MARKET', 280, '◆ ' + state.salvage + '/' + salvageCap(state), PALETTE.route);
  panelText(ctx, 'CACHE +' + quotes.cache.now + 'F ' + arrowGlyph(quotes.cache), PANEL.x, 298, 15, PALETTE.good, 'left', true);
  panelText(ctx, '(WAS +' + quotes.cache.was + ')', PANEL.x + 118, 298, 12.5, PALETTE.muted, 'left', false);
  panelText(ctx, 'TOLL ◆' + quotes.toll.now + ' ' + arrowGlyph(quotes.toll), PANEL.x + 196, 298, 15, PALETTE.lane, 'left', true);
  panelText(ctx, '(WAS ◆' + quotes.toll.was + ')', PANEL.x + 278, 298, 12.5, PALETTE.muted, 'left', false);

  panelText(ctx, 'FUEL @HOME ' + quotes.fuel.now + 'F/◆ ' + arrowGlyph(quotes.fuel), PANEL.x, 316, 15, PALETTE.route, 'left', true);
  panelText(ctx, '(WAS ' + quotes.fuel.was + ')', PANEL.x + 150, 316, 12.5, PALETTE.muted, 'left', false);
  drawBuyFuelButton(ctx, state);

  panelText(ctx, quotes.cause || quotes.ticker, PANEL.x, 334, 12, quotes.cause ? '#f4c56a' : PALETTE.muted, 'left', false);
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
  panelText(ctx, 'BUY ' + deal.fuel + 'F · ◆' + deal.cost, b.x + b.w / 2, b.y + b.h / 2, 12.5, ready ? '#241a04' : PALETTE.muted, 'center', true);
}

export function drawConsoleButtons(ctx, state) {
  const site = selectedSite(state);
  const scan = PANEL_BUTTONS.scan;
  const next = PANEL_BUTTONS.next;
  const inRange = !!site && siteInScanRange(state, site);
  const scanning = !!(state.scan && state.scan.active);
  let label = 'SCAN · SPACE';
  if (scanning) label = 'SCANNING…';
  else if (site && site.recorded) label = 'RECORDED';
  else if (site && site.swallowed) label = 'SWALLOWED';
  else if (!site && state.route && state.route.targetId === 'home') label = 'DOCK — FLY IN';

  ctx.fillStyle = inRange || scanning ? PALETTE.good : '#22384c';
  ctx.fillRect(scan.x, scan.y, scan.w, scan.h);
  ctx.strokeStyle = inRange || scanning ? '#b6ffe5' : PANEL.edge;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(scan.x, scan.y, scan.w, scan.h);
  panelText(ctx, label, scan.x + scan.w / 2, scan.y + scan.h / 2, 13, inRange || scanning ? '#10251f' : PALETTE.muted, 'center', true);

  ctx.fillStyle = PANEL.inset;
  ctx.fillRect(next.x, next.y, next.w, next.h);
  ctx.strokeStyle = PANEL.edge;
  ctx.strokeRect(next.x, next.y, next.w, next.h);
  panelText(ctx, 'NEXT · TAB', next.x + next.w / 2, next.y + next.h / 2, 13, PALETTE.ink, 'center', true);
}
