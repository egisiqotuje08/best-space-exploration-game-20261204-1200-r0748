// hud-cover.js — the cover console: the slim first-glance panel, rebuilt
// as a depth stack. One enlarged line per system — goal counters, tanks,
// the answering scan, the repriced route, one contract pull, one market
// quote with its WAS, the next fitting — each big enough to read when
// the contact sheet shrinks the frame, none of them a board. The full
// board, Choirworks grid and market detail live in the later frames.

import { PANEL_X, distanceBetween } from './world-star-map.js';
import { PALETTE } from './render-map.js';
import { frontEtaSeconds, formatClock } from './dissonance-front.js';
import { HARMONICS_TO_WIN, selectedSite, siteToneIsNamed } from './discoveries.js';
import { siteInScanRange, scanProgressPercent } from './scan-pulse.js';
import { marketQuotes, arrowGlyph } from './market.js';
import { contractRewardText, contractDeadlineText } from './contracts.js';
import { UPGRADE_DEFS, scanRange } from './upgrades.js';

const CX = PANEL_X + 22; // 922: content column left edge
const CW = 336;          // content column width
const INSET = '#17283a';
const EDGE = '#2a4a5e';

function text(ctx, str, x, y, size, color, align, bold) {
  ctx.font = (bold ? 'bold ' : '') + size + 'px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function card(ctx, x, y, w, h, border) {
  ctx.fillStyle = INSET;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = border || EDGE;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x, y, w, h);
}

function measure(ctx, str, size, bold) {
  ctx.font = (bold ? 'bold ' : '') + size + 'px "Segoe UI", Arial, sans-serif';
  return ctx.measureText(str).width;
}

export function drawCoverConsole(ctx, state) {
  drawCoverHeader(ctx, state);
  drawCoverCounters(ctx, state);
  drawCoverResources(ctx, state);
  drawCoverScanCard(ctx, state);
  drawCoverRouteCard(ctx, state);
  drawCoverContractRow(ctx, state);
  drawCoverMarketRow(ctx, state);
  drawCoverUpgradeStrip(ctx, state);
  drawCoverLog(ctx, state);
  text(ctx, 'WASD THRUST · SPACE SCAN · CLICK PLOT · TAB NEXT · R RESTART', CX + CW / 2, 712, 10, PALETTE.muted, 'center', false);
}

function drawCoverHeader(ctx, state) {
  text(ctx, 'THE QUIET CHOIR', CX, 30, 21, PALETTE.ink, 'left', true);
  text(ctx, 'SURVEY VESSEL MOTH // SYSTEM 04', CX, 52, 12, PALETTE.muted, 'left', false);
  ctx.fillStyle = INSET;
  ctx.fillRect(CX, 64, CW, 30);
  ctx.strokeStyle = PALETTE.route;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(CX, 64, CW, 30);
  const remaining = HARMONICS_TO_WIN - state.harmonics.length;
  text(ctx, remaining > 0 ? 'RECORD 5 HARMONICS — DOCK HOME' : '5 HARMONICS — DOCK AT HOME NOW',
    CX + CW / 2, 79, 14, remaining > 0 ? '#ffe9b8' : PALETTE.good, 'center', true);
}

// The two numbers the whole run hangs on: tones aboard and the front's
// clock, at hero size so they survive the contact sheet.
function drawCoverCounters(ctx, state) {
  const y = 106;
  const h = 72;
  card(ctx, CX, y, 160, h);
  text(ctx, 'HARMONICS', CX + 14, y + 18, 12, PALETTE.muted, 'left', true);
  text(ctx, state.harmonics.length + ' / ' + HARMONICS_TO_WIN, CX + 14, y + 50, 32, PALETTE.ink, 'left', true);
  for (let i = 0; i < HARMONICS_TO_WIN; i++) {
    const tone = state.harmonics[i];
    const site = tone ? state.sites.find((s) => s.tone === tone) : null;
    ctx.strokeStyle = site ? site.toneColor : '#3d5a6e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(CX + 104 + i * 12, y + 50, 4.6, 0, Math.PI * 2);
    ctx.stroke();
    if (site) {
      ctx.fillStyle = site.toneColor;
      ctx.beginPath();
      ctx.arc(CX + 104 + i * 12, y + 50, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const eta = frontEtaSeconds(state);
  card(ctx, CX + 176, y, 160, h, eta < 60 ? PALETTE.danger : EDGE);
  text(ctx, 'NOISE FRONT', CX + 190, y + 18, 12, PALETTE.muted, 'left', true);
  text(ctx, formatClock(eta), CX + 190, y + 50, 32, eta < 60 ? PALETTE.danger : '#ffb3b8', 'left', true);
  ctx.fillStyle = PALETTE.danger;
  ctx.beginPath();
  ctx.arc(CX + 322, y + 18, 4, 0, Math.PI * 2);
  ctx.fill();
}

// Tanks and purse: the resource figures a pilot checks without thinking.
function drawCoverResources(ctx, state) {
  const y = 188;
  const h = 64;
  const cells = [
    { label: 'FUEL', value: String(Math.round(state.fuel)), frac: state.fuel / 100, color: state.fuel <= 22 ? PALETTE.danger : PALETTE.route },
    { label: 'HULL', value: String(Math.round(state.hull)), frac: state.hull / (state.upgrades['choir-plating'] ? 125 : 100), color: state.hull <= 30 ? PALETTE.danger : PALETTE.good },
    { label: 'SALVAGE', value: '◆' + state.salvage, frac: Math.min(1, state.salvage / 120), color: PALETTE.route },
  ];
  cells.forEach((cell, i) => {
    const x = CX + i * 116;
    card(ctx, x, y, 104, h);
    text(ctx, cell.label, x + 10, y + 16, 11.5, PALETTE.muted, 'left', true);
    text(ctx, cell.value, x + 10, y + 42, 26, cell.color, 'left', true);
    ctx.fillStyle = '#0a1622';
    ctx.fillRect(x + 10, y + h - 9, 84, 4);
    ctx.fillStyle = cell.color;
    ctx.fillRect(x + 10, y + h - 9, 84 * Math.max(0, Math.min(1, cell.frac)), 4);
  });
}

// The answering scan, given air: resonance ring left, site and its
// consequence right. The ECHO LANE OPEN tag is the discovery's receipt.
function drawCoverScanCard(ctx, state) {
  const y = 262;
  const h = 100;
  card(ctx, CX, y, CW, h);
  const site = selectedSite(state);
  drawCoverScanRing(ctx, state, site, CX + 46, y + 50);
  const tx = CX + 96;
  if (!site) {
    text(ctx, 'NO COURSE PLOTTED', tx, y + 30, 17, PALETTE.ink, 'left', true);
    text(ctx, 'Click a world to plot a priced course.', tx, y + 56, 12.5, PALETTE.muted, 'left', false);
    return;
  }
  const dist = Math.round(distanceBetween(state.ship.x, state.ship.y, site.x, site.y));
  const scanning = state.scan.active && state.scan.siteId === site.id;
  text(ctx, (scanning ? 'SCANNING ' : '') + site.name, tx, y + 26, 17, PALETTE.ink, 'left', true);
  text(ctx, site.kindLabel + ' · ' + dist + ' PX OUT', tx, y + 46, 12.5, PALETTE.muted, 'left', true);
  const toneText = site.recorded ? 'TONE ' + site.tone + ' — RECORDED'
    : siteToneIsNamed(state, site) ? 'TONE ' + site.tone + ' — UNRECORDED'
    : 'TONE UNRECORDED';
  text(ctx, toneText, tx, y + 64, 12.5, site.toneColor, 'left', true);
  const laneOpen = state.lanes.some((l) => l.open && (l.toId === site.id || l.fromId === site.id));
  if (laneOpen) {
    ctx.fillStyle = '#123747';
    ctx.fillRect(tx, y + 76, 146, 20);
    ctx.strokeStyle = PALETTE.scan;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(tx, y + 76, 146, 20);
    text(ctx, 'ECHO LANE OPEN', tx + 73, y + 86, 11.5, PALETTE.scan, 'center', true);
  }
}

function drawCoverScanRing(ctx, state, site, cx, cy) {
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
    text(ctx, scanProgressPercent(state) + '%', cx, cy, 17, PALETTE.scan, 'center', true);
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
    text(ctx, Math.round(dist) + 'px', cx, cy, 14, inRange ? PALETTE.good : PALETTE.muted, 'center', true);
    return;
  }
  text(ctx, '—', cx, cy, 15, PALETTE.muted, 'center', true);
}

// The route decision at hero size: what the course cost, what it costs
// now that the lane is open, and the toll that prices the shortcut.
function drawCoverRouteCard(ctx, state) {
  const y = 372;
  const h = 84;
  card(ctx, CX, y, CW, h, PALETTE.scan);
  const site = selectedSite(state);
  const targetName = site ? site.name : (state.route && state.route.targetId === 'home' ? 'HOME BEACON' : '—');
  text(ctx, 'ROUTE TO ' + targetName, CX + 14, y + 20, 13, PALETTE.muted, 'left', true);
  const route = state.route;
  if (!route) {
    text(ctx, 'NO COURSE PLOTTED', CX + 14, y + 52, 20, PALETTE.ink, 'left', true);
    return;
  }
  let x = CX + 14;
  const midY = y + 52;
  if (route.wasEstimate && route.wasEstimate !== route.fuelEstimate) {
    const wasText = 'WAS ' + route.wasEstimate;
    text(ctx, wasText, x, midY, 21, '#8298a6', 'left', true);
    const wasW = measure(ctx, wasText, 21, true);
    ctx.strokeStyle = '#8298a6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, midY);
    ctx.lineTo(x + wasW, midY);
    ctx.stroke();
    x += wasW + 10;
    text(ctx, '→', x, midY, 23, PALETTE.scan, 'left', true);
    x += measure(ctx, '→', 23, true) + 10;
  }
  text(ctx, 'NOW ' + route.fuelEstimate + ' FUEL', x, midY, 25, '#ffffff', 'left', true);
  const toll = route.toll ? 'TOLL ◆' + route.toll + ' · ' : '';
  const riding = state.laneProximity < 26 ? 'RIDING ECHO LANE · ½ BURN' : 'DRIFT FREE';
  text(ctx, toll + riding, CX + 14, y + 74, 12.5, '#c8f4ff', 'left', false);
}

// One contract pull, reward and deadline never shrunk: they are the
// decision the route bends for.
function drawCoverContractRow(ctx, state) {
  const y = 464;
  const h = 50;
  card(ctx, CX, y, CW, h);
  text(ctx, 'CONTRACT', CX + 14, y + 15, 11.5, PALETTE.muted, 'left', true);
  const contract = state.contracts.slots.find((c) => c.status === 'active') || state.contracts.slots[0];
  if (!contract) return;
  const target = contract.kind === 'deliver'
    ? state.sites.find((s) => s.id === contract.targetId)
    : contract.kind === 'race' ? state.sites.find((s) => s.id === contract.siteId) : null;
  const main = contract.kind === 'deliver'
    ? contract.tone + ' → ' + (target ? target.name : '?')
    : contract.kind === 'chart' ? 'CHART ' + contract.goal + ' WORLDS'
    : 'RECORD ' + (target ? target.tone : '?') + ' BEFORE NOISE';
  const tail = ' ' + contractRewardText(contract);
  const deadline = contract.kind === 'deliver' ? ' · BY ' + contractDeadlineText(state, contract).replace('by ', '') : '';
  let size = 16.5;
  const total = () => measure(ctx, main, size, true) + measure(ctx, tail, size, true) + measure(ctx, deadline, size, true);
  while (total() > CW - 28 && size > 13) size -= 0.5;
  let x = CX + 14;
  const midY = y + 37;
  text(ctx, main, x, midY, size, PALETTE.ink, 'left', true);
  x += measure(ctx, main, size, true);
  text(ctx, tail, x, midY, size, PALETTE.route, 'left', true);
  x += measure(ctx, tail, size, true);
  if (deadline) text(ctx, deadline, x, midY, size, '#ffd26b', 'left', true);
  text(ctx, state.contracts.done + ' DONE', CX + CW - 14, y + 15, 11.5, PALETTE.good, 'right', true);
}

// One market quote with its WAS: prices move every 30 seconds, and the
// WAS is what makes waiting or hurrying a decision.
function drawCoverMarketRow(ctx, state) {
  const y = 522;
  const h = 56;
  card(ctx, CX, y, CW, h);
  text(ctx, 'CHOIR MARKET · 30S CYCLE', CX + 14, y + 15, 11.5, PALETTE.muted, 'left', true);
  const q = marketQuotes(state);
  let x = CX + 14;
  const midY = y + 36;
  let segSize = 16;
  const segTotal = () => measure(ctx, 'CACHE +' + q.cache.now + 'F ' + arrowGlyph(q.cache) + ' · TOLL ◆' + q.toll.now + ' ' + arrowGlyph(q.toll) + ' · FUEL ' + q.fuel.now + 'F/◆ ' + arrowGlyph(q.fuel), segSize, true);
  while (segTotal() > CW - 28 && segSize > 12.5) segSize -= 0.5;
  const seg = (str, color) => {
    text(ctx, str, x, midY, segSize, color, 'left', true);
    x += measure(ctx, str, segSize, true);
  };
  seg('CACHE +' + q.cache.now + 'F ' + arrowGlyph(q.cache), PALETTE.good);
  seg(' · ', PALETTE.muted);
  seg('TOLL ◆' + q.toll.now + ' ' + arrowGlyph(q.toll), PALETTE.lane);
  seg(' · ', PALETTE.muted);
  seg('FUEL ' + q.fuel.now + 'F/◆ ' + arrowGlyph(q.fuel), PALETTE.route);
  text(ctx, 'WAS +' + q.cache.was + ' · ◆' + q.toll.was + ' · ' + q.fuel.was + 'F/◆', CX + CW - 14, y + 15, 11.5, PALETTE.muted, 'right', false);
}

// The next fitting and what it changes, plus the fitted drive's
// discount already at work in the route price above.
function drawCoverUpgradeStrip(ctx, state) {
  const y = 586;
  const h = 48;
  card(ctx, CX, y, CW, h, '#7062ff');
  const next = UPGRADE_DEFS.find((d) => !state.upgrades[d.id] && state.salvage >= d.cost)
    || UPGRADE_DEFS.find((d) => !state.upgrades[d.id]);
  const fitted = UPGRADE_DEFS.filter((d) => state.upgrades[d.id]).map((d) => d.short).join(' + ');
  if (next) {
    text(ctx, 'NEXT FIT: ' + next.name.toUpperCase(), CX + 14, y + 17, 15, PALETTE.ink, 'left', true);
    const costText = '◆' + next.cost;
    const pillW = measure(ctx, costText, 14, true) + 16;
    ctx.fillStyle = '#302a65';
    ctx.fillRect(CX + CW - 14 - pillW, y + 7, pillW, 21);
    ctx.strokeStyle = '#7062ff';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(CX + CW - 14 - pillW, y + 7, pillW, 21);
    text(ctx, costText, CX + CW - 14 - pillW / 2, y + 17, 14, '#ffffff', 'center', true);
    text(ctx, next.benefit.toUpperCase() + (fitted ? ' · FITTED: ' + fitted : ''), CX + 14, y + 37, 12, '#b9c7ff', 'left', false);
  } else {
    text(ctx, 'ALL FITTINGS ABOARD', CX + 14, y + 17, 15, PALETTE.good, 'left', true);
    text(ctx, 'FITTED: ' + fitted, CX + 14, y + 37, 12, '#b9c7ff', 'left', false);
  }
}

const COVER_LOG_COLORS = {
  TONE: '#75e0bb', LANE: '#5fe8c8', CHART: '#8bc7e8', CACHE: '#f4c56a',
  QUIET: '#b9c8cf', WARN: '#ff6b72', SHIP: '#91a8b6', CONTRACT: '#f4c56a',
  UPGRADE: '#75e0bb', MARKET: '#e8b36a',
};

// The two newest finds: the log criterion 1 asks for, anchored low.
function drawCoverLog(ctx, state) {
  ctx.fillStyle = EDGE;
  ctx.fillRect(CX, 642, CW, 1.2);
  text(ctx, 'SHIP LOG', CX, 656, 12, PALETTE.ink, 'left', true);
  text(ctx, 'NEWEST FINDS', CX + CW, 656, 10, PALETTE.muted, 'right', false);
  const entries = state.log.slice(-2).reverse();
  entries.forEach((entry, i) => {
    const ly = 676 + i * 18;
    text(ctx, entry.tag, CX, ly, 11.5, COVER_LOG_COLORS[entry.tag] || PALETTE.muted, 'left', true);
    text(ctx, fitCoverLog(ctx, entry.text), CX + 58, ly, 12.5, PALETTE.ink, 'left', false);
    text(ctx, formatClock(entry.at || 0), CX + CW, ly, 10.5, PALETTE.muted, 'right', false);
  });
}

function fitCoverLog(ctx, str) {
  const maxWidth = CW - 58 - 36;
  if (measure(ctx, str, 12.5, false) <= maxWidth) return str;
  let clipped = str;
  while (clipped.length > 4 && measure(ctx, clipped + '…', 12.5, false) > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return clipped + '…';
}
