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
// The console is budgeted top to bottom with air between sections:
// header/objective, harmonics, resources, front clock, market (one
// quote line + a ticker), compact course card, buttons, three contract
// cards, upgrades, a two-line ship log, and a controls footer.
export const PANEL_BUTTONS = {
  scan: { x: PANEL_X + 18, y: 388, w: 200, h: 24 },
  next: { x: PANEL_X + 226, y: 388, w: 136, h: 24 },
};

export const BUY_FUEL_BUTTON = { x: PANEL_X + 252, y: 268, w: 110, h: 18 };

export function contractRowRect(i) {
  return { x: PANEL.x, y: 440 + i * 38, w: PANEL.width, h: 34 };
}

export function upgradeCellRect(i) {
  const col = i % 2;
  const row = Math.floor(i / 2);
  return { x: PANEL.x + col * 176, y: 582 + row * 30, w: 168, h: 26 };
}

export function drawSidePanel(ctx, state) {
  ctx.fillStyle = PANEL.bg;
  ctx.fillRect(PANEL_X, 0, 1280 - PANEL_X, CANVAS_HEIGHT);
  ctx.fillStyle = '#2dd4c4';
  ctx.fillRect(PANEL_X, 0, 3, CANVAS_HEIGHT);

  // The cover frame carries the slim console: the map's focal pair does
  // the talking, and the panel keeps only what a first glance must
  // prove — objective, harmonics, tanks, the front clock, the priced
  // course to BELLWETHER, one contract pull, one market quote, and the
  // two newest finds. The full board, Choirworks and market detail
  // live in the later survey frames, where the console is the subject.
  if (state.slimCover) {
    drawSlimCoverPanel(ctx, state);
    return;
  }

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
  drawConsoleFooter(ctx);
}

// The console's foot: one quiet line of controls, so the panel ends
// with air instead of another card.
function drawConsoleFooter(ctx) {
  panelText(ctx, 'WASD THRUST · SPACE SCAN · CLICK PLOT · TAB NEXT · R RESTART', PANEL.x + PANEL.width / 2, 704, 10.5, PALETTE.muted, 'center', false);
}

// ---- Slim cover console -------------------------------------------------
// One calm column, deliberately under-filled: the site card gets the
// room, hairlines separate the supporting lines, and the log anchors
// the foot. Number hierarchy for a shrunk contact sheet: the front
// clock first (29px), FUEL second (22px), BELLWETHER third (20px).

const SLIM = { x: PANEL_X + 22, width: 336 };

function slimHairline(ctx, y) {
  ctx.fillStyle = PANEL.edge;
  ctx.fillRect(SLIM.x, y, SLIM.width, 1.2);
}

function drawSlimCoverPanel(ctx, state) {
  panelText(ctx, 'THE QUIET CHOIR', SLIM.x, 32, 24, PALETTE.ink, 'left', true);

  // Objective strip.
  ctx.fillStyle = PANEL.inset;
  ctx.fillRect(SLIM.x, 52, SLIM.width, 32);
  ctx.strokeStyle = PALETTE.route;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(SLIM.x, 52, SLIM.width, 32);
  const remaining = HARMONICS_TO_WIN - state.harmonics.length;
  panelText(ctx, remaining > 0 ? 'RECORD 5 HARMONICS — DOCK HOME' : '5 HARMONICS — DOCK AT HOME NOW', SLIM.x + SLIM.width / 2, 68, 14, remaining > 0 ? '#ffe9b8' : PALETTE.good, 'center', true);

  // Harmonics: count loud, rings with their sonar echoes, names quiet.
  panelText(ctx, 'HARMONICS', SLIM.x, 112, 13.5, PALETTE.muted, 'left', true);
  panelText(ctx, state.harmonics.length + ' / ' + HARMONICS_TO_WIN, SLIM.x + SLIM.width, 112, 21, PALETTE.ink, 'right', true);
  for (let i = 0; i < HARMONICS_TO_WIN; i++) {
    const cx = SLIM.x + 12 + i * 34;
    const cy = 134;
    const tone = state.harmonics[i];
    const site = tone ? state.sites.find((s) => s.tone === tone) : null;
    ctx.strokeStyle = site ? site.toneColor : '#3d5a6e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.stroke();
    if (site) {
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
  const names = state.harmonics.length ? state.harmonics.join(' · ') : 'none recorded yet';
  panelText(ctx, names, SLIM.x, 156, 12, PALETTE.muted, 'left', false);

  // Tanks: the two numbers a pilot checks without thinking.
  drawSlimBar(ctx, 'FUEL', state.fuel, 100, 186, state.fuel <= 22 ? PALETTE.danger : PALETTE.route);
  drawSlimBar(ctx, 'HULL', state.hull, state.upgrades['choir-plating'] ? 125 : 100, 218, state.hull <= 30 ? PALETTE.danger : PALETTE.good);

  // The front clock owns its row: label left, countdown right and red.
  const eta = frontEtaSeconds(state);
  panelText(ctx, 'NOISE FRONT REACHES HOME IN', SLIM.x, 262, 13, PALETTE.muted, 'left', true);
  panelText(ctx, formatClock(eta), SLIM.x + SLIM.width, 262, 29, eta < 60 ? PALETTE.danger : '#ffb3b8', 'right', true);

  drawSlimSiteCard(ctx, state);
  drawSlimContractLine(ctx, state);
  drawSlimMarketLine(ctx, state);
  drawSlimShipLog(ctx, state);

  panelText(ctx, 'WASD THRUST · SPACE SCAN · CLICK PLOT · TAB NEXT · R RESTART', SLIM.x + SLIM.width / 2, 700, 10.5, PALETTE.muted, 'center', false);
}

function drawSlimBar(ctx, label, value, max, y, color) {
  panelText(ctx, label, SLIM.x, y, 13.5, PALETTE.muted, 'left', true);
  panelText(ctx, String(Math.round(value)), SLIM.x + SLIM.width, y, 22, color, 'right', true);
  const barY = y + 10;
  ctx.fillStyle = '#0a1622';
  ctx.fillRect(SLIM.x, barY, SLIM.width, 8);
  ctx.fillStyle = color;
  ctx.fillRect(SLIM.x, barY, (SLIM.width * Math.max(0, Math.min(max, value))) / max, 8);
  ctx.strokeStyle = PANEL.edge;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(SLIM.x, barY, SLIM.width, 8);
}

// The BELLWETHER card, given air: name, kind and distance, tone state,
// the priced course, and a 68px resonance ring counting the held scan.
function drawSlimSiteCard(ctx, state) {
  const y = 296;
  const h = 152;
  ctx.fillStyle = PANEL.inset;
  ctx.fillRect(SLIM.x, y, SLIM.width, h);
  ctx.strokeStyle = PANEL.edge;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(SLIM.x, y, SLIM.width, h);
  const site = selectedSite(state);
  const textX = SLIM.x + 14;
  const ringX = SLIM.x + SLIM.width - 48;
  const ringY = y + 76;
  if (!site) {
    panelText(ctx, 'NO COURSE PLOTTED', textX, y + 34, 18, PALETTE.ink, 'left', true);
    panelText(ctx, 'Click a world to plot a priced course.', textX, y + 62, 13, PALETTE.muted, 'left', false);
    drawSlimScanRing(ctx, state, null, ringX, ringY);
    return;
  }
  const dist = Math.round(distanceBetween(state.ship.x, state.ship.y, site.x, site.y));
  panelText(ctx, site.name, textX, y + 32, 20, PALETTE.ink, 'left', true);
  panelText(ctx, site.kindLabel + ' · ' + dist + ' PX OUT', textX, y + 56, 13, PALETTE.muted, 'left', true);
  const toneText = site.recorded ? 'TONE ' + site.tone + ' — RECORDED'
    : siteToneIsNamed(state, site) ? 'TONE ' + site.tone + ' — UNRECORDED'
    : 'TONE UNRECORDED';
  panelText(ctx, toneText, textX, y + 80, 13, site.toneColor, 'left', true);
  const estimate = state.route && state.route.targetId === site.id ? state.route.fuelEstimate : null;
  const was = state.route && state.route.wasEstimate ? ' (WAS ' + state.route.wasEstimate + ')' : '';
  // No toll on the slim card: the map's COURSE pill and the market
  // line already price it, and the ring owns this corner.
  panelText(ctx, estimate !== null ? 'COURSE ≈' + estimate + ' FUEL' + was : 'COURSE —', textX, y + 110, 15.5, PALETTE.route, 'left', true);
  panelText(ctx, 'SCAN −6F · DRIFT FREE', textX, y + 132, 11.5, PALETTE.muted, 'left', false);
  drawSlimScanRing(ctx, state, site, ringX, ringY);
}

function drawSlimScanRing(ctx, state, site, cx, cy) {
  const r = 34;
  ctx.strokeStyle = 'rgba(101, 230, 224, 0.4)';
  ctx.lineWidth = 1.4;
  for (let t = 0; t < 12; t++) {
    const a = (t / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r + 5), cy + Math.sin(a) * (r + 5));
    ctx.lineTo(cx + Math.cos(a) * (r + 9), cy + Math.sin(a) * (r + 9));
    ctx.stroke();
  }
  ctx.strokeStyle = '#22384c';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  if (state.scan.active) {
    ctx.strokeStyle = PALETTE.scan;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
    ctx.stroke();
    panelText(ctx, scanProgressPercent(state) + '%', cx, cy, 16, PALETTE.scan, 'center', true);
    panelText(ctx, 'SCANNING', cx, cy + r + 14, 10.5, PALETTE.scan, 'center', true);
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
    panelText(ctx, Math.round(dist) + 'px', cx, cy, 14, inRange ? PALETTE.good : PALETTE.muted, 'center', true);
    panelText(ctx, inRange ? 'IN RANGE' : 'RANGE ' + range, cx, cy + r + 14, 10.5, inRange ? PALETTE.good : PALETTE.muted, 'center', true);
    return;
  }
  panelText(ctx, '—', cx, cy, 15, PALETTE.muted, 'center', true);
  panelText(ctx, 'RESONANCE', cx, cy + r + 14, 10.5, PALETTE.muted, 'center', true);
}

// One contract, one line: the pull that bends the route, with its
// reward and deadline. The full board waits in the later frames.
function drawSlimContractLine(ctx, state) {
  slimHairline(ctx, 472);
  const contract = state.contracts.slots.find((c) => c.status === 'active') || state.contracts.slots[0];
  if (!contract) return;
  const y = 494;
  // One line, measured: the full title first, then the arrow alone
  // carries the verb if the column demands it. The reward and the
  // deadline never shrink — they are the decision.
  const size = 12.5;
  const measure = (text, bold) => {
    ctx.font = (bold ? 'bold ' : '') + size + 'px "Segoe UI", Arial, sans-serif';
    return ctx.measureText(text).width;
  };
  let title = contractTitle(state, contract);
  const tail = ' ' + contractRewardText(contract);
  const deadline = ' · ' + contractDeadlineText(state, contract);
  const total = () => measure('CONTRACT: ', true) + measure(title, true) + measure(tail, true) + measure(deadline, false);
  if (total() > SLIM.width && title.startsWith('Carry ')) title = title.slice('Carry '.length);
  if (total() > SLIM.width && title.startsWith('THE ')) title = title.slice('THE '.length);
  let x = SLIM.x;
  const seg = (text, color, bold) => {
    panelText(ctx, text, x, y, size, color, 'left', bold);
    x += measure(text, bold);
  };
  seg('CONTRACT: ', PALETTE.muted, true);
  seg(title, PALETTE.ink, true);
  seg(tail, PALETTE.route, true);
  seg(deadline, PALETTE.muted, false);
}

// One market line: the three quotes that price the next decision.
function drawSlimMarketLine(ctx, state) {
  slimHairline(ctx, 520);
  const quotes = marketQuotes(state);
  const y = 542;
  let x = SLIM.x;
  const seg = (text, color, bold) => {
    panelText(ctx, text, x, y, 12.5, color, 'left', bold);
    ctx.font = (bold ? 'bold ' : '') + '12.5px "Segoe UI", Arial, sans-serif';
    x += ctx.measureText(text).width;
  };
  seg('MARKET: ', PALETTE.muted, true);
  seg('CACHE +' + quotes.cache.now + 'F ' + arrowGlyph(quotes.cache), PALETTE.good, true);
  seg(' · ', PALETTE.muted, false);
  seg('TOLL ◆' + quotes.toll.now + ' ' + arrowGlyph(quotes.toll), PALETTE.lane, true);
  seg(' · ', PALETTE.muted, false);
  seg('FUEL ' + quotes.fuel.now + 'F/◆ ' + arrowGlyph(quotes.fuel), PALETTE.route, true);
}

// The two newest finds, anchored low with air above them.
function drawSlimShipLog(ctx, state) {
  slimHairline(ctx, 584);
  panelText(ctx, 'SHIP LOG', SLIM.x, 604, 13, PALETTE.ink, 'left', true);
  panelText(ctx, 'NEWEST FINDS', SLIM.x + SLIM.width, 604, 10, PALETTE.muted, 'right', false);
  const entries = state.log.slice(-2).reverse();
  entries.forEach((entry, i) => {
    const ly = 628 + i * 19;
    panelText(ctx, entry.tag, SLIM.x, ly, 11.5, LOG_TAG_COLORS[entry.tag] || PALETTE.muted, 'left', true);
    panelText(ctx, fitSlimLogText(ctx, entry.text), SLIM.x + 54, ly, 12.5, PALETTE.ink, 'left', false);
    panelText(ctx, formatClock(entry.at || 0), SLIM.x + SLIM.width, ly, 10.5, PALETTE.muted, 'right', false);
  });
}

function fitSlimLogText(ctx, text) {
  ctx.font = '12.5px "Segoe UI", Arial, sans-serif';
  const maxWidth = SLIM.width - 54 - 32;
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 4 && ctx.measureText(clipped + '…').width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return clipped + '…';
}

function panelText(ctx, text, x, y, size, color, align, bold) {
  ctx.font = (bold ? 'bold ' : '') + size + 'px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function sectionHeader(ctx, text, y, rightText, rightColor) {
  panelText(ctx, text, PANEL.x, y, 14, PALETTE.ink, 'left', true);
  if (rightText) panelText(ctx, rightText, PANEL.x + PANEL.width, y, 14, rightColor || PALETTE.muted, 'right', true);
  ctx.fillStyle = PANEL.edge;
  ctx.fillRect(PANEL.x, y + 10, PANEL.width, 1.4);
}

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
export function drawContractBoard(ctx, state) {
  sectionHeader(ctx, 'CONTRACTS', 426, state.contracts.done + ' DONE', PALETTE.good);
  state.contracts.slots.forEach((contract, i) => {
    const rect = contractRowRect(i);
    const done = contract.status === 'done';
    const failed = contract.status === 'failed';
    ctx.fillStyle = PANEL.inset;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = done ? PALETTE.good : failed ? PALETTE.danger : PANEL.edge;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    drawContractGlyph(ctx, rect.x + 11, rect.y + rect.h / 2, done, failed);
    const titleColor = done ? PALETTE.good : failed ? PALETTE.danger : PALETTE.ink;
    panelText(ctx, contractTitle(state, contract), rect.x + 24, rect.y + 11, 13.5, titleColor, 'left', true);
    panelText(ctx, contractRewardText(contract), rect.x + rect.w - 8, rect.y + 11, 14.5, PALETTE.route, 'right', true);
    const progress = contractProgress(state, contract);
    const sub = done ? 'complete — reward paid'
      : failed ? 'expired'
      : contract.kind === 'chart' ? progress.now + '/' + progress.goal + ' charted · ' + contractDeadlineText(state, contract)
      : contract.kind === 'deliver' ? progress.label + ' · ' + contractDeadlineText(state, contract)
      : contractDeadlineText(state, contract);
    panelText(ctx, sub, rect.x + 24, rect.y + 25, 11, PALETTE.muted, 'left', false);
    if (contract.kind === 'chart' && !done && !failed) {
      const barW = 54;
      ctx.fillStyle = '#0a1622';
      ctx.fillRect(rect.x + rect.w - barW - 8, rect.y + 23, barW, 4);
      ctx.fillStyle = PALETTE.route;
      ctx.fillRect(rect.x + rect.w - barW - 8, rect.y + 23, (barW * Math.min(progress.goal, progress.now)) / progress.goal, 4);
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
  sectionHeader(ctx, 'CHOIRWORKS · UPGRADES', 568, '◆ ' + state.salvage, PALETTE.route);
  UPGRADE_DEFS.forEach((def, i) => {
    const rect = upgradeCellRect(i);
    const fitted = state.upgrades[def.id];
    const afford = state.salvage >= def.cost;
    ctx.fillStyle = fitted ? '#173d2c' : PANEL.inset;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = fitted ? PALETTE.good : afford ? PALETTE.route : PANEL.edge;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    drawUpgradeIcon(ctx, def.id, rect.x + 12, rect.y + rect.h / 2, fitted ? PALETTE.good : afford ? PALETTE.route : PALETTE.muted);
    panelText(ctx, def.name, rect.x + 24, rect.y + 9, 11.5, PALETTE.ink, 'left', true);
    panelText(ctx, def.benefit, rect.x + 24, rect.y + 20, 9.5, PALETTE.muted, 'left', false);
    if (fitted) {
      panelText(ctx, 'FITTED', rect.x + rect.w - 6, rect.y + rect.h / 2, 11, PALETTE.good, 'right', true);
    } else {
      panelText(ctx, '◆' + def.cost, rect.x + rect.w - 6, rect.y + rect.h / 2, 14, afford ? PALETTE.route : PALETTE.muted, 'right', true);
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
  const y = 652;
  panelText(ctx, 'SHIP LOG', PANEL.x, y, 13.5, PALETTE.ink, 'left', true);
  panelText(ctx, 'NEWEST FINDS', PANEL.x + PANEL.width, y, 10, PALETTE.muted, 'right', false);
  ctx.fillStyle = PANEL.edge;
  ctx.fillRect(PANEL.x, y + 9, PANEL.width, 1.4);
  const entries = state.log.slice(-2).reverse();
  entries.forEach((entry, i) => {
    const ly = y + 20 + i * 13.5;
    panelText(ctx, entry.tag, PANEL.x, ly, 11, LOG_TAG_COLORS[entry.tag] || PALETTE.muted, 'left', true);
    panelText(ctx, fitLogText(ctx, entry.text), PANEL.x + 64, ly, 12, PALETTE.ink, 'left', false);
    panelText(ctx, formatClock(entry.at || 0), PANEL.x + PANEL.width, ly, 10.5, PALETTE.muted, 'right', false);
  });
}

// One honest line per entry: clip with an ellipsis rather than spilling
// into the timestamp.
function fitLogText(ctx, text) {
  ctx.font = '12px "Segoe UI", Arial, sans-serif';
  const maxWidth = PANEL.width - 64 - 42;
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
