// hud-cover.js — the slim cover console: one calm column under a
// singular focal pair. Title, objective, harmonics, tanks, the front
// clock, the BELLWETHER card with its 68px scan ring and WAS→NOW
// course, one contract line, one market line quoting WAS→NOW, and the
// two-line ship log. The full board, Choirworks and market detail
// carry their depth evidence in the discovery and lane frames.

import { PANEL_X, distanceBetween } from './world-star-map.js';
import { PALETTE } from './render-map.js';
import { frontEtaSeconds, formatClock } from './dissonance-front.js';
import { HARMONICS_TO_WIN, selectedSite, siteToneIsNamed } from './discoveries.js';
import { scanProgressPercent, siteInScanRange } from './scan-pulse.js';
import { scanRange } from './upgrades.js';
import { marketQuotes, arrowGlyph } from './market.js';
import {
  contractTitle,
  contractRewardText,
  contractDeadlineText,
} from './contracts.js';

const CX = PANEL_X + 22;
const CW = 336;
const INSET = '#17283a';
const EDGE = '#2a4a5e';
const FONT = '"Segoe UI", Arial, sans-serif';
const LOG_TAG_COLORS = {
  TONE: '#75e0bb', LANE: '#5fe8c8', CHART: '#8bc7e8', CACHE: '#f4c56a',
  QUIET: '#b9c8cf', WARN: '#ff6b72', SHIP: '#91a8b6', CONTRACT: '#f4c56a',
  UPGRADE: '#75e0bb', MARKET: '#e8b36a',
};

function setFont(ctx, size, bold) {
  ctx.font = (bold ? 'bold ' : '') + size + 'px ' + FONT;
}

function text(ctx, str, x, y, size, color, align, bold) {
  setFont(ctx, size, bold);
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(String(str), x, y);
}

function measure(ctx, str, size, bold) {
  setFont(ctx, size, bold);
  return ctx.measureText(String(str)).width;
}

function fittedSize(ctx, str, maxWidth, start, min, bold) {
  let size = start;
  while (size > min && measure(ctx, str, size, bold) > maxWidth) size -= 0.25;
  return size;
}

function fittedText(ctx, str, maxWidth, size, bold) {
  const value = String(str);
  if (measure(ctx, value, size, bold) <= maxWidth) return value;
  let clipped = value;
  while (clipped.length > 1 && measure(ctx, clipped + '…', size, bold) > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return clipped + '…';
}

function fittedLine(ctx, str, x, y, maxWidth, start, min, color, align, bold) {
  const size = fittedSize(ctx, str, maxWidth, start, min, bold);
  const safe = fittedText(ctx, str, maxWidth, size, bold);
  text(ctx, safe, x, y, size, color, align, bold);
  return size;
}

function hairline(ctx, y) {
  ctx.fillStyle = EDGE;
  ctx.fillRect(CX, y, CW, 1.2);
}

function card(ctx, x, y, w, h, border) {
  ctx.fillStyle = INSET;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = border || EDGE;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x, y, w, h);
}

export function drawCoverConsole(ctx, state) {
  drawHeader(ctx, state);
  drawHarmonics(ctx, state);
  drawResourceBar(ctx, 'FUEL', state.fuel, 100, 184,
    state.fuel <= 22 ? PALETTE.danger : PALETTE.route);
  drawResourceBar(ctx, 'HULL', state.hull,
    state.upgrades['choir-plating'] ? 125 : 100, 216,
    state.hull <= 30 ? PALETTE.danger : PALETTE.good);
  drawFrontClock(ctx, state);
  drawSiteCard(ctx, state);
  drawContractLine(ctx, state);
  drawMarketLine(ctx, state);
  drawShipLog(ctx, state);
  fittedLine(
    ctx,
    'WASD THRUST · SPACE SCAN · CLICK PLOT · TAB NEXT · R RESTART',
    CX + CW / 2,
    700,
    CW,
    10.5,
    8.5,
    PALETTE.muted,
    'center',
    false,
  );
}

function drawHeader(ctx, state) {
  fittedLine(ctx, 'THE QUIET CHOIR', CX, 30, CW, 24, 20, PALETTE.ink, 'left', true);

  card(ctx, CX, 52, CW, 32, PALETTE.route);
  const remaining = HARMONICS_TO_WIN - state.harmonics.length;
  const objective = remaining > 0
    ? 'RECORD 5 HARMONICS — DOCK HOME'
    : '5 HARMONICS — DOCK AT HOME NOW';
  fittedLine(
    ctx,
    objective,
    CX + CW / 2,
    68,
    CW - 20,
    14,
    11,
    remaining > 0 ? '#ffe9b8' : PALETTE.good,
    'center',
    true,
  );
}

function drawHarmonics(ctx, state) {
  text(ctx, 'HARMONICS', CX, 108, 13.5, PALETTE.muted, 'left', true);
  text(
    ctx,
    state.harmonics.length + ' / ' + HARMONICS_TO_WIN,
    CX + CW,
    108,
    21,
    PALETTE.ink,
    'right',
    true,
  );

  for (let i = 0; i < HARMONICS_TO_WIN; i++) {
    const ringX = CX + 12 + i * 34;
    const ringY = 132;
    const tone = state.harmonics[i];
    const site = tone ? state.sites.find((item) => item.tone === tone) : null;

    ctx.strokeStyle = site ? site.toneColor : '#3d5a6e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(ringX, ringY, 10, 0, Math.PI * 2);
    ctx.stroke();

    if (!site) continue;
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(ringX, ringY, 13.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = site.toneColor;
    ctx.beginPath();
    ctx.arc(ringX, ringY, 4.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const names = state.harmonics.length
    ? state.harmonics.join(' · ')
    : 'none recorded yet';
  fittedLine(ctx, names, CX, 154, CW, 12, 10, PALETTE.muted, 'left', false);
}

function drawResourceBar(ctx, label, value, max, y, color) {
  text(ctx, label, CX, y, 13.5, PALETTE.muted, 'left', true);
  fittedLine(
    ctx,
    String(Math.round(value)),
    CX + CW,
    y,
    72,
    22,
    18,
    color,
    'right',
    true,
  );

  const barY = y + 10;
  ctx.fillStyle = '#0a1622';
  ctx.fillRect(CX, barY, CW, 8);
  ctx.fillStyle = color;
  ctx.fillRect(CX, barY, CW * Math.max(0, Math.min(max, value)) / max, 8);
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(CX, barY, CW, 8);
}

function drawFrontClock(ctx, state) {
  const eta = frontEtaSeconds(state);
  const clock = formatClock(eta);
  const clockWidth = Math.max(82, measure(ctx, clock, 29, true));
  fittedLine(
    ctx,
    'NOISE FRONT REACHES HOME IN',
    CX,
    258,
    CW - clockWidth - 12,
    13,
    9.5,
    PALETTE.muted,
    'left',
    true,
  );
  text(
    ctx,
    clock,
    CX + CW,
    258,
    29,
    eta < 60 ? PALETTE.danger : '#ffb3b8',
    'right',
    true,
  );
}

function drawSiteCard(ctx, state) {
  const y = 286;
  const h = 158;
  card(ctx, CX, y, CW, h);

  const site = selectedSite(state);
  const textX = CX + 14;
  const ringX = CX + CW - 49;
  const ringY = y + 76;
  const textWidth = ringX - 43 - textX - 8;

  if (!site) {
    fittedLine(
      ctx,
      'NO COURSE PLOTTED',
      textX,
      y + 34,
      textWidth,
      18,
      13,
      PALETTE.ink,
      'left',
      true,
    );
    fittedLine(
      ctx,
      'Click a world to plot a priced course.',
      textX,
      y + 62,
      textWidth,
      13,
      10,
      PALETTE.muted,
      'left',
      false,
    );
    drawScanRing(ctx, state, site, ringX, ringY);
    return;
  }

  const distance = Math.round(
    distanceBetween(state.ship.x, state.ship.y, site.x, site.y),
  );
  const toneState = site.recorded
    ? 'TONE ' + site.tone + ' — RECORDED'
    : siteToneIsNamed(state, site)
      ? 'TONE ' + site.tone + ' — UNRECORDED'
      : 'TONE UNRECORDED';
  const route = state.route && state.route.targetId === site.id
    ? state.route
    : null;
  const course = route
    ? route.wasEstimate
      ? 'COURSE WAS ' + route.wasEstimate + ' → NOW ' + route.fuelEstimate + ' FUEL'
      : 'COURSE NOW ' + route.fuelEstimate + ' FUEL'
    : 'COURSE —';
  const toll = route && route.toll !== undefined
    ? route.toll
    : marketQuotes(state).toll.now;

  fittedLine(ctx, site.name, textX, y + 28, textWidth, 20, 15, PALETTE.ink, 'left', true);
  fittedLine(
    ctx,
    site.kindLabel + ' · ' + distance + ' PX OUT',
    textX,
    y + 52,
    textWidth,
    13,
    10,
    PALETTE.muted,
    'left',
    true,
  );
  fittedLine(ctx, toneState, textX, y + 76, textWidth, 13, 10, site.toneColor, 'left', true);
  fittedLine(ctx, course, textX, y + 108, textWidth, 15, 10.5, PALETTE.route, 'left', true);
  fittedLine(
    ctx,
    'TOLL ◆' + toll + ' · SCAN −6F · DRIFT FREE',
    textX,
    y + 134,
    textWidth,
    11.5,
    9,
    PALETTE.muted,
    'left',
    false,
  );
  drawScanRing(ctx, state, site, ringX, ringY);
}

function drawScanRing(ctx, state, site, cx, cy) {
  const r = 34;
  ctx.strokeStyle = 'rgba(101, 230, 224, 0.4)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * (r + 5), cy + Math.sin(angle) * (r + 5));
    ctx.lineTo(cx + Math.cos(angle) * (r + 9), cy + Math.sin(angle) * (r + 9));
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
    text(ctx, scanProgressPercent(state) + '%', cx, cy, 16, PALETTE.scan, 'center', true);
    text(ctx, 'SCANNING', cx, cy + r + 14, 10.5, PALETTE.scan, 'center', true);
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
    text(ctx, inRange ? 'IN RANGE' : 'RANGE ' + range, cx, cy + r + 14, 10.5, inRange ? PALETTE.good : PALETTE.muted, 'center', true);
    return;
  }
  text(ctx, '—', cx, cy, 15, PALETTE.muted, 'center', true);
  text(ctx, 'RESONANCE', cx, cy + r + 14, 10.5, PALETTE.muted, 'center', true);
}

function drawContractLine(ctx, state) {
  hairline(ctx, 466);
  const contract = state.contracts.slots.find((item) => item.status === 'active')
    || state.contracts.slots[0];
  if (!contract) return;
  // One line, measured: the title trims its verb first; the reward and
  // the deadline keep full size — they are the decision.
  let size = 12.5;
  let title = contractTitle(state, contract);
  const tail = ' ' + contractRewardText(contract);
  const deadline = ' · ' + contractDeadlineText(state, contract);
  const total = () => measure(ctx, 'CONTRACT: ', size, true) + measure(ctx, title, size, true)
    + measure(ctx, tail, size, true) + measure(ctx, deadline, size, false);
  if (total() > CW && title.startsWith('Carry ')) title = title.slice('Carry '.length);
  if (total() > CW && title.startsWith('THE ')) title = title.slice('THE '.length);
  while (total() > CW && size > 11) size -= 0.25;
  let x = CX;
  const y = 488;
  const seg = (str, color, bold) => {
    text(ctx, str, x, y, size, color, 'left', bold);
    x += measure(ctx, str, size, bold);
  };
  seg('CONTRACT: ', PALETTE.muted, true);
  seg(title, PALETTE.ink, true);
  seg(tail, PALETTE.route, true);
  seg(deadline, PALETTE.muted, false);
}

function drawMarketLine(ctx, state) {
  hairline(ctx, 510);
  const quotes = marketQuotes(state);
  const parts = [
    ['MARKET: ', PALETTE.muted, true],
    ['CACHE +' + quotes.cache.was + '→' + quotes.cache.now + 'F ' + arrowGlyph(quotes.cache), PALETTE.good, true],
    [' · ', PALETTE.muted, false],
    ['TOLL ◆' + quotes.toll.was + '→' + quotes.toll.now + ' ' + arrowGlyph(quotes.toll), PALETTE.lane, true],
    [' · ', PALETTE.muted, false],
    ['FUEL ' + quotes.fuel.was + '→' + quotes.fuel.now + 'F/◆ ' + arrowGlyph(quotes.fuel), PALETTE.route, true],
  ];
  const whole = parts.map((part) => part[0]).join('');
  const size = fittedSize(ctx, whole, CW, 12.5, 9, true);
  let x = CX;
  for (const [str, color, bold] of parts) {
    text(ctx, str, x, 532, size, color, 'left', bold);
    x += measure(ctx, str, size, bold);
  }
}

function drawShipLog(ctx, state) {
  hairline(ctx, 568);
  text(ctx, 'SHIP LOG', CX, 590, 13, PALETTE.ink, 'left', true);
  text(ctx, 'NEWEST FINDS', CX + CW, 590, 10, PALETTE.muted, 'right', false);

  const entries = state.log.slice(-2).reverse();
  entries.forEach((entry, index) => {
    const y = 616 + index * 23;
    const tag = String(entry.tag || 'LOG');
    const clock = formatClock(entry.at || 0);
    const tagWidth = Math.max(42, measure(ctx, tag, 11.5, true));
    const clockWidth = measure(ctx, clock, 10.5, false);
    const bodyX = CX + tagWidth + 10;
    const bodyWidth = CW - tagWidth - clockWidth - 20;

    fittedLine(
      ctx,
      tag,
      CX,
      y,
      tagWidth,
      11.5,
      9,
      LOG_TAG_COLORS[tag] || PALETTE.muted,
      'left',
      true,
    );
    fittedLine(
      ctx,
      entry.text,
      bodyX,
      y,
      bodyWidth,
      12.5,
      9.5,
      PALETTE.ink,
      'left',
      false,
    );
    text(ctx, clock, CX + CW, y, 10.5, PALETTE.muted, 'right', false);
  });
}
