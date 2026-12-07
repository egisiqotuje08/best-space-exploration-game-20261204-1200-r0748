// hud-panels.js — the survey console beside the map: resources big enough
// to read at a glance, the Choir Market quoting its moving prices, the
// contract board pulling the route off the greedy line, the Choirworks
// selling fittings, and the ship log where every find lands in words.

import { PANEL_X, CANVAS_HEIGHT, HOME_BEACON, distanceBetween } from './world-star-map.js';
import { PALETTE } from './render-map.js';
import { frontEtaSeconds, formatClock } from './dissonance-front.js';
import { HARMONICS_TO_WIN, selectedSite, siteToneIsNamed } from './discoveries.js';
import { siteInScanRange, scanProgressPercent } from './scan-pulse.js';
import { shipSpeed } from './ship-flight.js';
import { marketQuotes, arrowGlyph, homeFuelDeal } from './market.js';
import { contractTitle, contractProgress, contractRewardText, contractDeadlineText } from './contracts.js';
import { UPGRADE_DEFS, scanRange } from './upgrades.js';

const PANEL = {
  bg: '#101d2b',
  inset: '#17283a',
  edge: '#2a4a5e',
  x: PANEL_X + 18,
  width: 344,
};

// Clickable console controls. Exported so the input layer can hit-test.
export const PANEL_BUTTONS = {
  scan: { x: PANEL_X + 18, y: 464, w: 200, h: 24 },
  next: { x: PANEL_X + 226, y: 464, w: 136, h: 24 },
};

export const BUY_FUEL_BUTTON = { x: PANEL_X + 250, y: 306, w: 112, h: 20 };

export function contractRowRect(i) {
  return { x: PANEL.x, y: 514 + i * 22, w: PANEL.width, h: 22 };
}

export function upgradeCellRect(i) {
  const col = i % 2;
  const row = Math.floor(i / 2);
  return { x: PANEL.x + col * 176, y: 596 + row * 28, w: 168, h: 28 };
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

function panelText(ctx, text, x, y, size, color, align, bold) {
  ctx.font = (bold ? 'bold ' : '') + size + 'px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function sectionHeader(ctx, text, y, rightText, rightColor) {
  panelText(ctx, text, PANEL.x, y, 15, PALETTE.ink, 'left', true);
  if (rightText) panelText(ctx, rightText, PANEL.x + PANEL.width, y, 15, rightColor || PALETTE.muted, 'right', true);
  ctx.fillStyle = PANEL.edge;
  ctx.fillRect(PANEL.x, y + 10, PANEL.width, 1.4);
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
  const remaining = HARMONICS_TO_WIN - state.harmonics.length;
  if (remaining > 0) {
    panelText(ctx, 'RECORD 5 HARMONICS — DOCK HOME', PANEL.x + PANEL.width / 2, y + 18, 16.5, '#ffe9b8', 'center', true);
  } else {
    panelText(ctx, '5 HARMONICS — DOCK AT HOME NOW', PANEL.x + PANEL.width / 2, y + 18, 16.5, PALETTE.good, 'center', true);
  }
}

export function drawHarmonicsRow(ctx, state) {
  const y = 108;
  panelText(ctx, 'HARMONICS', PANEL.x, y, 15, PALETTE.muted, 'left', true);
  panelText(ctx, state.harmonics.length + ' / ' + HARMONICS_TO_WIN, PANEL.x + PANEL.width, y, 26, PALETTE.ink, 'right', true);
  for (let i = 0; i < HARMONICS_TO_WIN; i++) {
    const cx = PANEL.x + 14 + i * 36;
    const cy = y + 20;
    const tone = state.harmonics[i];
    const site = tone ? state.sites.find((s) => s.tone === tone) : null;
    ctx.strokeStyle = site ? site.toneColor : '#3d5a6e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.stroke();
    if (site) {
      ctx.fillStyle = site.toneColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const names = state.harmonics.length ? state.harmonics.slice(-3).join(' · ') : 'none recorded yet';
  panelText(ctx, names, PANEL.x, y + 38, 12, PALETTE.muted, 'left', false);
}

export function drawResourceBars(ctx, state) {
  drawOneBar(ctx, 'FUEL', state.fuel, 100, 170, state.fuel <= 22 ? PALETTE.danger : PALETTE.route);
  drawOneBar(ctx, 'HULL', state.hull, state.upgrades['choir-plating'] ? 125 : 100, 204, state.hull <= 30 ? PALETTE.danger : PALETTE.good);
}

function drawOneBar(ctx, label, value, max, y, color) {
  panelText(ctx, label, PANEL.x, y, 15, PALETTE.muted, 'left', true);
  panelText(ctx, String(Math.round(value)), PANEL.x + PANEL.width, y, 26, color, 'right', true);
  const barY = y + 10;
  ctx.fillStyle = '#0a1622';
  ctx.fillRect(PANEL.x, barY, PANEL.width, 12);
  ctx.fillStyle = color;
  ctx.fillRect(PANEL.x, barY, (PANEL.width * Math.max(0, Math.min(max, value))) / max, 12);
  ctx.strokeStyle = PANEL.edge;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(PANEL.x, barY, PANEL.width, 12);
}

export function drawFrontClock(ctx, state) {
  const y = 240;
  const eta = frontEtaSeconds(state);
  const urgent = eta < 60;
  panelText(ctx, 'NOISE FRONT REACHES HOME IN', PANEL.x, y, 13.5, PALETTE.muted, 'left', true);
  panelText(ctx, formatClock(eta), PANEL.x + PANEL.width, y, 30, urgent ? PALETTE.danger : '#ffb3b8', 'right', true);
  const charted = state.sites.filter((s) => s.recorded).length;
  const lanesOpen = state.lanes.filter((l) => l.open).length;
  panelText(ctx, 'TIME ' + formatClock(state.time) + ' · SPEED ' + Math.round(shipSpeed(state.ship)) + ' · WORLDS ' + charted + '/10 · LANES ' + lanesOpen + '/3', PANEL.x, y + 20, 13, PALETTE.muted, 'left', false);
}

// The Choir Market: three moving quotes, each with its WAS, the salvage
// purse, and the home fuel deal. Prices turn every half minute.
export function drawChoirMarket(ctx, state) {
  const quotes = marketQuotes(state);
  sectionHeader(ctx, 'CHOIR MARKET', 280, '◆ ' + state.salvage, PALETTE.route);
  const cacheText = 'CACHE +' + quotes.cache.now + 'F ' + arrowGlyph(quotes.cache);
  panelText(ctx, cacheText, PANEL.x, 298, 15, PALETTE.good, 'left', true);
  panelText(ctx, '(WAS +' + quotes.cache.was + ')', PANEL.x + 118, 298, 12.5, PALETTE.muted, 'left', false);
  const tollText = 'TOLL ◆' + quotes.toll.now + ' ' + arrowGlyph(quotes.toll);
  panelText(ctx, tollText, PANEL.x + 196, 298, 15, PALETTE.lane, 'left', true);
  panelText(ctx, '(WAS ◆' + quotes.toll.was + ')', PANEL.x + 278, 298, 12.5, PALETTE.muted, 'left', false);
  const fuelText = 'FUEL @HOME ' + quotes.fuel.now + 'F/◆ ' + arrowGlyph(quotes.fuel);
  panelText(ctx, fuelText, PANEL.x, 316, 15, PALETTE.route, 'left', true);
  panelText(ctx, '(WAS ' + quotes.fuel.was + ')', PANEL.x + 150, 316, 12.5, PALETTE.muted, 'left', false);
  drawBuyFuelButton(ctx, state);
  panelText(ctx, quotes.ticker, PANEL.x, 334, 12, PALETTE.muted, 'left', false);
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
    const toll = state.route.toll ? 'TOLL ◆' + state.route.toll + ' · ' : '';
    panelText(ctx, 'COURSE ≈' + state.route.fuelEstimate + ' FUEL' + was, PANEL.x + 12, y + 84, 16, PALETTE.route, 'left', true);
    panelText(ctx, toll + 'TANKS ' + Math.round(state.fuel), PANEL.x + 12, y + 102, 13.5, PALETTE.muted, 'left', false);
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
  const toneText = site.recorded ? 'TONE ' + site.tone + ' — RECORDED'
    : siteToneIsNamed(state, site) ? 'TONE ' + site.tone + ' — UNRECORDED'
    : 'TONE UNRECORDED';
  panelText(ctx, toneText, PANEL.x + 12, y + 60, 15, site.toneColor, 'left', true);
  const hazardText = site.recorded ? site.hazard : 'UNSURVEYED';
  panelText(ctx, 'GRAVITY ' + site.gravity + ' · HAZARD ' + hazardText, PANEL.x + 12, y + 78, 14, PALETTE.ink, 'left', false);
  const estimate = state.route && state.route.targetId === site.id ? state.route.fuelEstimate : null;
  const was = state.route && state.route.wasEstimate ? ' (WAS ' + state.route.wasEstimate + ')' : '';
  const toll = state.route && state.route.toll ? ' · TOLL ◆' + state.route.toll : '';
  panelText(ctx, estimate !== null ? 'COURSE ≈' + estimate + ' FUEL' + was + toll : 'COURSE —', PANEL.x + 12, y + 98, 16, PALETTE.route, 'left', true);
  drawScanRing(ctx, state, site, ringX, ringY);
}

// The resonance ring: while scanning it fills with the held contact and
// counts the percent; at rest it shows how close the ship is to range.
export function drawScanRing(ctx, state, site, cx, cy) {
  const r = 24;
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
    panelText(ctx, scanProgressPercent(state) + '%', cx, cy, 17, PALETTE.scan, 'center', true);
    panelText(ctx, 'SCANNING', cx, cy + r + 12, 10.5, PALETTE.scan, 'center', true);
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

// The contract board: three offers, each a reason to fly somewhere the
// greedy line would not. Click a row to plot its course.
export function drawContractBoard(ctx, state) {
  sectionHeader(ctx, 'CONTRACTS', 502, state.contracts.done + ' DONE', PALETTE.good);
  state.contracts.slots.forEach((contract, i) => {
    const rect = contractRowRect(i);
    const done = contract.status === 'done';
    const failed = contract.status === 'failed';
    drawContractGlyph(ctx, rect.x + 8, rect.y + 11, done, failed);
    const titleColor = done ? PALETTE.good : failed ? PALETTE.danger : PALETTE.ink;
    panelText(ctx, contractTitle(state, contract), rect.x + 22, rect.y + 8, 13.5, titleColor, 'left', true);
    panelText(ctx, contractRewardText(contract), rect.x + rect.w, rect.y + 8, 15, PALETTE.route, 'right', true);
    const progress = contractProgress(state, contract);
    const sub = done ? 'complete — reward paid'
      : failed ? 'expired'
      : contract.kind === 'chart' ? progress.now + '/' + progress.goal + ' charted · ' + contractDeadlineText(state, contract)
      : contract.kind === 'deliver' ? progress.label + ' · ' + contractDeadlineText(state, contract)
      : contractDeadlineText(state, contract);
    panelText(ctx, sub, rect.x + 22, rect.y + 19, 11, PALETTE.muted, 'left', false);
    if (contract.kind === 'chart' && !done && !failed) {
      const barW = 54;
      ctx.fillStyle = '#0a1622';
      ctx.fillRect(rect.x + rect.w - barW, rect.y + 16, barW, 4);
      ctx.fillStyle = PALETTE.route;
      ctx.fillRect(rect.x + rect.w - barW, rect.y + 16, (barW * Math.min(progress.goal, progress.now)) / progress.goal, 4);
    }
  });
}

function drawContractGlyph(ctx, cx, cy, done, failed) {
  ctx.lineWidth = 2;
  if (done) {
    ctx.strokeStyle = PALETTE.good;
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy);
    ctx.lineTo(cx - 1, cy + 4);
    ctx.lineTo(cx + 6, cy - 5);
    ctx.stroke();
  } else if (failed) {
    ctx.strokeStyle = PALETTE.danger;
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy - 4);
    ctx.lineTo(cx + 4, cy + 4);
    ctx.moveTo(cx + 4, cy - 4);
    ctx.lineTo(cx - 4, cy + 4);
    ctx.stroke();
  } else {
    ctx.strokeStyle = PALETTE.route;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx + 6, cy);
    ctx.lineTo(cx, cy + 6);
    ctx.lineTo(cx - 6, cy);
    ctx.closePath();
    ctx.stroke();
  }
}

// The Choirworks: four fittings for salvage. Click a cell to fit it.
export function drawChoirworks(ctx, state) {
  sectionHeader(ctx, 'CHOIRWORKS · UPGRADES', 586, '◆ ' + state.salvage, PALETTE.route);
  UPGRADE_DEFS.forEach((def, i) => {
    const rect = upgradeCellRect(i);
    const fitted = state.upgrades[def.id];
    const afford = state.salvage >= def.cost;
    ctx.fillStyle = fitted ? '#173d2c' : PANEL.inset;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = fitted ? PALETTE.good : afford ? PALETTE.route : PANEL.edge;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    drawUpgradeIcon(ctx, def.id, rect.x + 13, rect.y + rect.h / 2, fitted ? PALETTE.good : afford ? PALETTE.route : PALETTE.muted);
    panelText(ctx, def.name, rect.x + 26, rect.y + 9, 12, PALETTE.ink, 'left', true);
    panelText(ctx, def.benefit, rect.x + 26, rect.y + 21, 10, PALETTE.muted, 'left', false);
    if (fitted) {
      panelText(ctx, 'FITTED', rect.x + rect.w - 6, rect.y + rect.h / 2, 12, PALETTE.good, 'right', true);
    } else {
      panelText(ctx, '◆' + def.cost, rect.x + rect.w - 6, rect.y + rect.h / 2, 15, afford ? PALETTE.route : PALETTE.muted, 'right', true);
    }
  });
}

function drawUpgradeIcon(ctx, id, cx, cy, color) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.8;
  if (id === 'cantus-drive') {
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 6);
    ctx.lineTo(cx + 7, cy);
    ctx.lineTo(cx - 5, cy + 6);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'long-ear') {
    for (const r of [3, 6.5, 10]) {
      ctx.beginPath();
      ctx.arc(cx - 4, cy, r, -0.9, 0.9);
      ctx.stroke();
    }
  } else if (id === 'choir-plating') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx + 7, cy - 4);
    ctx.lineTo(cx + 7, cy + 3);
    ctx.lineTo(cx, cy + 8);
    ctx.lineTo(cx - 7, cy + 3);
    ctx.lineTo(cx - 7, cy - 4);
    ctx.closePath();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 6);
    ctx.lineTo(cx + 6, cy - 6);
    ctx.lineTo(cx + 4, cy + 7);
    ctx.lineTo(cx - 4, cy + 7);
    ctx.closePath();
    ctx.stroke();
  }
}

const LOG_TAG_COLORS = {
  TONE: '#75e0bb',
  LANE: '#5fe8c8',
  CHART: '#8bc7e8',
  CACHE: '#f4c56a',
  QUIET: '#b9c8cf',
  WARN: '#ff6b72',
  SHIP: '#91a8b6',
  CONTRACT: '#f4c56a',
  UPGRADE: '#75e0bb',
  MARKET: '#e8b36a',
};

export function drawShipLog(ctx, state) {
  const y = 660;
  panelText(ctx, 'SHIP LOG', PANEL.x, y, 14, PALETTE.ink, 'left', true);
  panelText(ctx, 'WASD · SPACE · CLICK · TAB', PANEL.x + PANEL.width, y, 10.5, PALETTE.muted, 'right', false);
  ctx.fillStyle = PANEL.edge;
  ctx.fillRect(PANEL.x, y + 9, PANEL.width, 1.4);
  const entries = state.log.slice(-3).reverse();
  entries.forEach((entry, i) => {
    const ly = y + 20 + i * 13.5;
    panelText(ctx, entry.tag, PANEL.x, ly, 11.5, LOG_TAG_COLORS[entry.tag] || PALETTE.muted, 'left', true);
    panelText(ctx, fitLogText(ctx, entry.text), PANEL.x + 68, ly, 13, PALETTE.ink, 'left', false);
    panelText(ctx, formatClock(entry.at || 0), PANEL.x + PANEL.width, ly, 11, PALETTE.muted, 'right', false);
  });
}

// One honest line per entry: clip with an ellipsis rather than spilling
// into the timestamp.
function fitLogText(ctx, text) {
  ctx.font = '13px "Segoe UI", Arial, sans-serif';
  const maxWidth = PANEL.width - 68 - 44;
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 4 && ctx.measureText(clipped + '…').width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return clipped + '…';
}

// ---- Full-screen states -------------------------------------------------

export function drawTitleScreen(ctx, state) {
  drawDimOverlay(ctx);
  panelText(ctx, 'THE QUIET CHOIR', 640, 190, 52, PALETTE.ink, 'center', true);
  panelText(ctx, 'A survey of silent worlds, flown against the noise.', 640, 232, 19, PALETTE.scan, 'center', false);
  const lines = [
    'Ten worlds hold ten tones. Record any 5 harmonics, then dock at the Home Beacon',
    'before the Dissonance front eats the system from the east.',
    '',
    'WASD / arrow keys thrust — thrust burns fuel, drift is free.',
    'Click a world to plot a priced course. Gravity bends you; echo lanes speed you.',
    'Inside the cyan ring, press SPACE to scan. Every tone changes the map:',
    'lanes open, mines are charted, caches appear, the front timetable resolves.',
    '',
    'The Choir Market moves cache yields and lane tolls every half minute.',
    'Contracts pay salvage for deliveries, charting and races against the noise;',
    'spend it in the Choirworks on drive, ears, plating and scoops.',
    '',
    'Hull 0, a swallowed beacon, or empty tanks far from help ends the survey.',
  ];
  lines.forEach((line, i) => {
    panelText(ctx, line, 640, 272 + i * 25, 16, i === 0 ? PALETTE.ink : PALETTE.muted, 'center', i === 0);
  });
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  panelText(ctx, 'CLICK OR PRESS ENTER TO LAUNCH', 640, 620, 22, PALETTE.route, 'center', true);
  ctx.globalAlpha = 1;
}

export function drawEndScreen(ctx, state) {
  drawDimOverlay(ctx);
  const won = state.mode === 'win';
  panelText(ctx, won ? 'THE CHOIR IS QUIET AGAIN' : 'THE NOISE TOOK THE SYSTEM', 640, 220, 44, won ? PALETTE.good : PALETTE.danger, 'center', true);
  panelText(ctx, state.endReason || '', 640, 264, 18, PALETTE.ink, 'center', false);
  const fitted = UPGRADE_DEFS.filter((u) => state.upgrades[u.id]).map((u) => u.name);
  const stats = [
    'Harmonics recorded: ' + state.harmonics.length + ' / ' + HARMONICS_TO_WIN + (state.harmonics.length ? ' — ' + state.harmonics.join(' · ') : ''),
    'Survey time: ' + formatClock(state.time) + '   Fuel left: ' + Math.round(state.fuel) + '   Hull: ' + Math.round(state.hull),
    'Contracts completed: ' + state.contracts.done + '   Salvage held: ◆' + state.salvage,
    'Choirworks fitted: ' + (fitted.length ? fitted.join(' · ') : 'none'),
    'Worlds swallowed by the noise: ' + state.sites.filter((s) => s.swallowed).length + ' of ' + state.sites.length,
  ];
  stats.forEach((line, i) => {
    panelText(ctx, line, 640, 320 + i * 28, 16.5, PALETTE.muted, 'center', false);
  });
  panelText(ctx, 'PRESS R OR CLICK TO FLY AGAIN', 640, 490, 21, PALETTE.route, 'center', true);
}

function drawDimOverlay(ctx) {
  ctx.fillStyle = 'rgba(4, 10, 18, 0.78)';
  ctx.fillRect(0, 0, 1280, CANVAS_HEIGHT);
}
