// hud-panels.js — the full survey console east of the chart.
//
// This is the working instrument panel: harmonics aboard, tanks, the
// noise-front clock, the selected world's card with its WAS→NOW course
// price, the Choir Market with its drifting quotes, the contract board,
// the Choirworks fittings grid, and the ship log. Every number here is
// a decision input — what the course costs now against what it cost
// before the drive, what a cache pays now against the last quote, which
// contract expires first. The slim cover console (hud-cover.js) reuses
// the helpers exported here and shows a quieter subset of the same
// truth.
//
// Clickable regions (contract rows, fitting cards, SCAN / NEXT buttons,
// the home fuel deal) are recorded into state.hudHits while drawing;
// main-game.js resolves clicks against them.

import { CANVAS_HEIGHT, PANEL_X, distanceBetween, findSiteById } from './world-star-map.js';
import { HARMONICS_TO_WIN, harmonicsRemaining, selectedSite } from './discoveries.js';
import { formatClock, frontEtaSeconds } from './dissonance-front.js';
import { arrowGlyph, homeFuelDeal, laneToll, marketQuotes } from './market.js';
import {
  contractDeadlineText,
  contractProgress,
  contractRewardText,
  contractTitle,
} from './contracts.js';
import { UPGRADE_DEFS, maxHull, scanDuration, scanRange } from './upgrades.js';
import { estimateRouteFuel } from './route-planner.js';
import { SCAN, scanProgressPercent } from './scan-pulse.js';
import { MAP_COLORS } from './render-map.js';

export const PANEL_WIDTH = 380;
export const PANEL_PAD = 18;
export const CONTENT_X = PANEL_X + PANEL_PAD;
export const CONTENT_W = PANEL_WIDTH - PANEL_PAD * 2;

const FONT_STACK = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

export function hudFont(ctx, size, weight) {
  ctx.font = (weight || 600) + ' ' + size + 'px ' + FONT_STACK;
}

// The largest size at or below startSize whose text fits maxWidth.
export function fitFontSize(ctx, text, maxWidth, startSize, weight, minSize) {
  let size = startSize;
  const floor = minSize === undefined ? 9 : minSize;
  while (size > floor) {
    hudFont(ctx, size, weight);
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 0.5;
  }
  return size;
}

// Draw coloured segments on one line, shrinking the whole line together
// so it can never clip the panel edge. Segments: [{ text, color }].
export function drawSegmentedLine(ctx, segments, x, y, maxWidth, startSize, weight) {
  let size = startSize;
  const totalWidth = () => {
    hudFont(ctx, size, weight);
    return segments.reduce((sum, segment) => sum + ctx.measureText(segment.text).width, 0);
  };
  while (size > 9 && totalWidth() > maxWidth) size -= 0.5;
  hudFont(ctx, size, weight);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let cursorX = x;
  for (const segment of segments) {
    ctx.fillStyle = segment.color;
    ctx.fillText(segment.text, cursorX, y);
    cursorX += ctx.measureText(segment.text).width;
  }
  ctx.restore();
  return size;
}

export function formatLogTime(seconds) {
  return formatClock(seconds);
}

export function toneColorForTone(state, tone) {
  const site = state.sites.find((candidate) => candidate.tone === tone);
  return site ? site.toneColor : MAP_COLORS.muted;
}

// The plotted course priced both ways: NOW with every fitting and lane
// discount applied, WAS as it stood before the Cantus Drive (or as the
// staging recorded it). The WAS is the decision.
export function courseWasNow(state) {
  const course = state.course;
  if (!course) return null;
  let was = course.wasFuel;
  if (was === undefined || was === null) {
    if (state.upgrades['cantus-drive']) {
      state.upgrades['cantus-drive'] = false;
      was = estimateRouteFuel(state, course.points);
      state.upgrades['cantus-drive'] = true;
    } else {
      was = course.fuelEstimate;
    }
  }
  return { now: course.fuelEstimate, was, toll: course.toll || 0 };
}

export function objectiveText(state) {
  if (state.harmonics.length >= HARMONICS_TO_WIN) return '5 HARMONICS — DOCK AT HOME NOW';
  return 'RECORD 5 HARMONICS — DOCK HOME';
}

// ------------------------------------------------------------ panel shell

export function drawPanelBackground(ctx) {
  const panel = ctx.createLinearGradient(PANEL_X, 0, PANEL_X + PANEL_WIDTH, 0);
  panel.addColorStop(0, '#081826');
  panel.addColorStop(1, '#050f1a');
  ctx.fillStyle = panel;
  ctx.fillRect(PANEL_X, 0, PANEL_WIDTH, CANVAS_HEIGHT);
  ctx.strokeStyle = MAP_COLORS.panelLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PANEL_X + 1, 0);
  ctx.lineTo(PANEL_X + 1, CANVAS_HEIGHT);
  ctx.stroke();
}

export function drawPanelTitle(ctx, y) {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  hudFont(ctx, 27, 800);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('THE QUIET CHOIR', CONTENT_X, y);
  ctx.restore();
  return y + 22;
}

export function drawObjectiveStrip(ctx, state, y) {
  ctx.save();
  ctx.strokeStyle = MAP_COLORS.gold;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(CONTENT_X, y, CONTENT_W, 27);
  ctx.fillStyle = 'rgba(232, 179, 106, 0.08)';
  ctx.fillRect(CONTENT_X, y, CONTENT_W, 27);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = objectiveText(state);
  hudFont(ctx, fitFontSize(ctx, text, CONTENT_W - 16, 14.5, 800), 800);
  ctx.fillStyle = state.harmonics.length >= HARMONICS_TO_WIN ? MAP_COLORS.good : MAP_COLORS.goldBright;
  ctx.fillText(text, CONTENT_X + CONTENT_W / 2, y + 14);
  ctx.restore();
  return y + 36;
}

export function drawSectionRule(ctx, y) {
  ctx.save();
  ctx.strokeStyle = 'rgba(29, 58, 74, 0.9)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(CONTENT_X, y);
  ctx.lineTo(CONTENT_X + CONTENT_W, y);
  ctx.stroke();
  ctx.restore();
  return y + 10;
}

// --------------------------------------------------------------- harmonics

export function drawHarmonicsRow(ctx, state, y, options) {
  const opts = options || {};
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  hudFont(ctx, 12, 700);
  ctx.fillStyle = MAP_COLORS.muted;
  ctx.fillText('HARMONICS', CONTENT_X, y);
  ctx.textAlign = 'right';
  hudFont(ctx, opts.countSize || 22, 800);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(state.harmonics.length + ' / ' + HARMONICS_TO_WIN, CONTENT_X + CONTENT_W, y);
  // Five tone rings: filled in the colour of each recorded tone.
  const ringY = y + 20;
  for (let i = 0; i < HARMONICS_TO_WIN; i++) {
    const cx = CONTENT_X + 13 + i * 31;
    ctx.beginPath();
    ctx.arc(cx, ringY, 10, 0, Math.PI * 2);
    if (i < state.harmonics.length) {
      const color = toneColorForTone(state, state.harmonics[i]);
      ctx.fillStyle = color + '33';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, ringY, 3.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(143, 179, 192, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  ctx.textAlign = 'left';
  if (state.harmonics.length > 0) {
    const names = state.harmonics.join(' · ');
    hudFont(ctx, fitFontSize(ctx, names, CONTENT_W, 12, 600), 600);
    ctx.fillStyle = MAP_COLORS.muted;
    ctx.fillText(names, CONTENT_X, ringY + 21);
  } else {
    hudFont(ctx, 12, 600);
    ctx.fillStyle = MAP_COLORS.faint;
    ctx.fillText('No tones aboard yet — scan a world.', CONTENT_X, ringY + 21);
  }
  ctx.restore();
  return ringY + 30;
}

// -------------------------------------------------------------------- tanks

export function drawTankBar(ctx, label, value, max, color, y, options) {
  const opts = options || {};
  const shown = Math.max(0, Math.round(value));
  const fraction = Math.max(0, Math.min(1, value / max));
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  hudFont(ctx, 12, 700);
  ctx.fillStyle = MAP_COLORS.muted;
  ctx.fillText(label, CONTENT_X, y);
  ctx.textAlign = 'right';
  hudFont(ctx, opts.numberSize || 20, 800);
  ctx.fillStyle = opts.alarm ? MAP_COLORS.bad : '#ffffff';
  ctx.fillText(String(shown), CONTENT_X + CONTENT_W, y);
  const barY = y + 11;
  ctx.fillStyle = 'rgba(29, 58, 74, 0.85)';
  ctx.fillRect(CONTENT_X, barY, CONTENT_W, 7);
  ctx.fillStyle = opts.alarm ? MAP_COLORS.bad : color;
  ctx.fillRect(CONTENT_X, barY, CONTENT_W * fraction, 7);
  ctx.restore();
  return barY + 11;
}

export function drawFrontClock(ctx, state, y, options) {
  const opts = options || {};
  const eta = frontEtaSeconds(state);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  hudFont(ctx, 12, 700);
  ctx.fillStyle = MAP_COLORS.muted;
  ctx.fillText('NOISE FRONT REACHES HOME IN', CONTENT_X, y);
  ctx.textAlign = 'right';
  hudFont(ctx, opts.clockSize || 26, 800);
  ctx.fillStyle = eta < 90 ? MAP_COLORS.bad : MAP_COLORS.pink;
  ctx.fillText(formatClock(eta), CONTENT_X + CONTENT_W, y);
  ctx.restore();
  return y + 19;
}

// ------------------------------------------------------------- site card

function drawScanDial(ctx, state, cx, cy, radius) {
  const percent = scanProgressPercent(state);
  ctx.save();
  ctx.strokeStyle = 'rgba(87, 230, 224, 0.25)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = MAP_COLORS.cyan;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  hudFont(ctx, 17, 800);
  ctx.fillStyle = MAP_COLORS.cyan;
  ctx.fillText(percent + '%', cx, cy - 4);
  hudFont(ctx, 8.5, 800);
  ctx.fillText('SCANNING', cx, cy + radius + 9);
  ctx.restore();
}

export function drawSiteCard(ctx, state, y, options) {
  const opts = options || {};
  const site = selectedSite(state);
  const cardH = opts.height || 118;
  ctx.save();
  ctx.strokeStyle = MAP_COLORS.panelLine;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(CONTENT_X, y, CONTENT_W, cardH);
  ctx.fillStyle = 'rgba(13, 34, 48, 0.55)';
  ctx.fillRect(CONTENT_X, y, CONTENT_W, cardH);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (!site) {
    hudFont(ctx, 15, 700);
    ctx.fillStyle = MAP_COLORS.muted;
    ctx.fillText('No world selected', CONTENT_X + 14, y + 24);
    hudFont(ctx, 12.5, 600);
    ctx.fillStyle = MAP_COLORS.faint;
    ctx.fillText('Click a world or press TAB to plot a course.', CONTENT_X + 14, y + 48);
    ctx.restore();
    return y + cardH + 10;
  }
  const dist = distanceBetween(state.ship.x, state.ship.y, site.x, site.y);
  const outPx = Math.max(0, Math.round(dist - 16));
  const priced = courseWasNow(state);
  const scanningThis = state.scan.active && state.scan.siteId === site.id;
  const textWidth = scanningThis ? CONTENT_W - 108 : CONTENT_W - 28;
  hudFont(ctx, 19, 800);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(site.name, CONTENT_X + 14, y + 22);
  hudFont(ctx, 12, 600);
  ctx.fillStyle = MAP_COLORS.muted;
  ctx.fillText(site.kindLabel + ' · ' + outPx + ' PX OUT · ' + site.gravity, CONTENT_X + 14, y + 43);
  hudFont(ctx, 12.5, 700);
  if (site.swallowed) {
    ctx.fillStyle = MAP_COLORS.pink;
    ctx.fillText('SWALLOWED BY THE NOISE', CONTENT_X + 14, y + 63);
  } else if (site.recorded) {
    ctx.fillStyle = site.toneColor;
    ctx.fillText('TONE RECORDED: ' + site.tone, CONTENT_X + 14, y + 63);
  } else {
    ctx.fillStyle = MAP_COLORS.goldBright;
    const toneText = state.allTonesNamed ? 'TONE: ' + site.tone : 'TONE UNRECORDED';
    ctx.fillText(toneText, CONTENT_X + 14, y + 63);
  }
  if (priced && state.course.targetId === site.id) {
    const courseText = priced.was !== priced.now
      ? 'COURSE WAS ' + priced.was + ' → NOW ' + priced.now + ' FUEL'
      : 'COURSE ≈' + priced.now + ' FUEL';
    hudFont(ctx, fitFontSize(ctx, courseText, textWidth, 15, 800), 800);
    ctx.fillStyle = MAP_COLORS.goldBright;
    ctx.fillText(courseText, CONTENT_X + 14, y + 80);
    hudFont(ctx, 11.5, 600);
    ctx.fillStyle = MAP_COLORS.muted;
    const tollText = priced.toll ? 'TOLL ◆' + priced.toll + ' · ' : '';
    ctx.fillText(tollText + 'SCAN −' + SCAN.fuelCost + 'F · DRIFT FREE', CONTENT_X + 14, y + 95);
  } else {
    hudFont(ctx, 12, 600);
    ctx.fillStyle = MAP_COLORS.muted;
    const hint = site.recorded
      ? 'Discovery: ' + site.discovery
      : 'Hazard: ' + site.hazard + ' · scan ' + scanRange(state) + 'px · hold ' + scanDuration(state).toFixed(1) + 's';
    hudFont(ctx, fitFontSize(ctx, hint, textWidth, 12, 600), 600);
    ctx.fillText(hint, CONTENT_X + 14, y + 88);
  }
  if (scanningThis) {
    drawScanDial(ctx, state, CONTENT_X + CONTENT_W - 46, y + 52, 30);
  }
  ctx.restore();
  return y + cardH + 10;
}

// ------------------------------------------------------------------ market

function quoteColor(quote, invert) {
  if (quote.now === quote.was) return MAP_COLORS.muted;
  const rising = quote.now > quote.was;
  const good = invert ? !rising : rising;
  return good ? MAP_COLORS.good : MAP_COLORS.warn;
}

export function drawMarketPanel(ctx, state, y) {
  const quotes = marketQuotes(state);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  hudFont(ctx, 12, 800);
  ctx.fillStyle = MAP_COLORS.muted;
  ctx.fillText('CHOIR MARKET', CONTENT_X, y);
  ctx.textAlign = 'right';
  hudFont(ctx, 12, 700);
  ctx.fillStyle = MAP_COLORS.goldBright;
  ctx.fillText('SALVAGE ◆' + state.salvage, CONTENT_X + CONTENT_W, y);
  ctx.textAlign = 'left';
  const rows = [
    { label: 'CACHE YIELD', now: '+' + quotes.cache.now + 'F', was: '+' + quotes.cache.was, quote: quotes.cache, invert: false },
    { label: 'LANE TOLL', now: '◆' + quotes.toll.now, was: '◆' + quotes.toll.was, quote: quotes.toll, invert: true },
    { label: 'FUEL @HOME', now: quotes.fuel.now + 'F/◆', was: String(quotes.fuel.was), quote: quotes.fuel, invert: false },
  ];
  let rowY = y + 20;
  for (const row of rows) {
    hudFont(ctx, 12, 600);
    ctx.fillStyle = MAP_COLORS.muted;
    ctx.fillText(row.label, CONTENT_X, rowY);
    drawSegmentedLine(ctx, [
      { text: row.now + ' ', color: '#ffffff' },
      { text: arrowGlyph(row.quote) + ' ', color: quoteColor(row.quote, row.invert) },
      { text: 'WAS ' + row.was, color: MAP_COLORS.faint },
    ], CONTENT_X + 118, rowY, CONTENT_W - 118, 13.5, 700);
    rowY += 16;
  }
  hudFont(ctx, fitFontSize(ctx, quotes.ticker, CONTENT_W, 10.5, 600), 600);
  ctx.fillStyle = MAP_COLORS.faint;
  ctx.fillText(quotes.ticker, CONTENT_X, rowY + 1);
  ctx.restore();
  return rowY + 9;
}

// --------------------------------------------------------------- contracts

export function contractLineSegments(state, contract) {
  const title = contractTitle(state, contract).replace(/^Carry /, '').replace(/^THE /, '');
  return [
    { text: title + ' ', color: '#ffffff' },
    { text: contractRewardText(contract) + ' ', color: MAP_COLORS.goldBright },
    { text: '· ' + contractDeadlineText(state, contract), color: MAP_COLORS.muted },
  ];
}

export function drawContractBoard(ctx, state, y) {
  const board = state.contracts;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  hudFont(ctx, 12, 800);
  ctx.fillStyle = MAP_COLORS.muted;
  ctx.fillText('CONTRACTS', CONTENT_X, y);
  ctx.textAlign = 'right';
  hudFont(ctx, 12, 800);
  ctx.fillStyle = MAP_COLORS.good;
  ctx.fillText(board.done + ' DONE', CONTENT_X + CONTENT_W, y);
  ctx.textAlign = 'left';
  let rowY = y + 18;
  board.slots.forEach((contract, index) => {
    const rowH = 28;
    ctx.strokeStyle = 'rgba(29, 58, 74, 0.9)';
    ctx.lineWidth = 1;
    ctx.strokeRect(CONTENT_X, rowY, CONTENT_W, rowH);
    ctx.fillStyle = 'rgba(13, 34, 48, 0.4)';
    ctx.fillRect(CONTENT_X, rowY, CONTENT_W, rowH);
    drawSegmentedLine(ctx, contractLineSegments(state, contract), CONTENT_X + 10, rowY + 10, CONTENT_W - 20, 12.5, 700);
    const progress = contractProgress(state, contract);
    hudFont(ctx, 11, 600);
    ctx.fillStyle = MAP_COLORS.faint;
    const progressText = contract.kind === 'chart'
      ? progress.now + '/' + progress.goal + ' worlds charted'
      : contract.kind === 'deliver'
        ? progress.label
        : progress.now >= 1 ? 'recorded' : 'beat the noise to it';
    ctx.fillText(progressText, CONTENT_X + 10, rowY + 21);
    state.hudHits.push({ kind: 'contract', index, x: CONTENT_X, y: rowY, w: CONTENT_W, h: rowH });
    rowY += rowH + 4;
  });
  ctx.restore();
  return rowY + 4;
}

// -------------------------------------------------------------- choirworks

export function nextFitSuggestion(state) {
  const candidates = UPGRADE_DEFS.filter((def) => !state.upgrades[def.id]);
  if (!candidates.length) return null;
  const affordable = candidates.filter((def) => state.salvage >= def.cost);
  const pool = affordable.length ? affordable : candidates;
  return pool.slice().sort((a, b) => a.cost - b.cost)[0];
}

export function drawChoirworks(ctx, state, y) {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  hudFont(ctx, 12, 800);
  ctx.fillStyle = MAP_COLORS.muted;
  ctx.fillText('CHOIRWORKS — CLICK TO FIT', CONTENT_X, y);
  const cardW = (CONTENT_W - 24) / 4;
  const cardH = 48;
  let rowY = y + 13;
  UPGRADE_DEFS.forEach((def, index) => {
    const x = CONTENT_X + index * (cardW + 8);
    const cy = rowY;
    const fitted = state.upgrades[def.id];
    const affordable = state.salvage >= def.cost;
    ctx.strokeStyle = fitted ? MAP_COLORS.good : affordable ? MAP_COLORS.gold : MAP_COLORS.panelLine;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(x, cy, cardW, cardH);
    ctx.fillStyle = fitted ? 'rgba(127, 232, 176, 0.09)' : 'rgba(13, 34, 48, 0.45)';
    ctx.fillRect(x, cy, cardW, cardH);
    ctx.textAlign = 'center';
    hudFont(ctx, 12, 800);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(def.short, x + cardW / 2, cy + 12);
    hudFont(ctx, fitFontSize(ctx, def.name, cardW - 8, 10, 600), 600);
    ctx.fillStyle = MAP_COLORS.muted;
    ctx.fillText(def.name, x + cardW / 2, cy + 26);
    const shortBenefit = { 'cantus-drive': 'Course −20%', 'long-ear': 'Scan 220px', 'choir-plating': 'Hull +25', 'cistern-scoop': 'Cache +15F' }[def.id] || def.benefit;
    hudFont(ctx, fitFontSize(ctx, shortBenefit, cardW - 8, 9.5, 600), 600);
    ctx.fillText(shortBenefit, x + cardW / 2, cy + 36);
    hudFont(ctx, 11, 800);
    ctx.fillStyle = fitted ? MAP_COLORS.good : affordable ? MAP_COLORS.goldBright : MAP_COLORS.faint;
    ctx.fillText(fitted ? 'FITTED' : '◆' + def.cost, x + cardW / 2, cy + 45);
    ctx.textAlign = 'left';
    if (!fitted) {
      state.hudHits.push({ kind: 'upgrade', id: def.id, x, y: cy, w: cardW, h: cardH });
    }
  });
  rowY += cardH + 10;
  const next = nextFitSuggestion(state);
  hudFont(ctx, 11.5, 600);
  ctx.fillStyle = MAP_COLORS.faint;
  if (next) {
    const text = 'NEXT FIT: ' + next.name + ' ◆' + next.cost + (state.salvage >= next.cost ? ' — affordable now' : ' — salvage ◆' + state.salvage);
    hudFont(ctx, fitFontSize(ctx, text, CONTENT_W, 11.5, 600), 600);
    ctx.fillText(text, CONTENT_X, rowY);
  } else {
    ctx.fillText('Every fitting aboard. The choir is fully rigged.', CONTENT_X, rowY);
  }
  ctx.restore();
  return rowY + 12;
}

// ---------------------------------------------------------------- ship log

export const LOG_TAG_COLORS = {
  TONE: '#57e6e0',
  LANE: '#7fe8b0',
  CHART: '#8bc7e8',
  CACHE: '#7fe8b0',
  QUIET: '#b9c8cf',
  WARN: '#ffb347',
  SHIP: '#e9f2f3',
  CONTRACT: '#ffd98a',
  UPGRADE: '#c3b2f5',
  MARKET: '#e8b36a',
};

export function drawShipLog(ctx, state, y, count, options) {
  const opts = options || {};
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  hudFont(ctx, 12, 800);
  ctx.fillStyle = MAP_COLORS.muted;
  ctx.fillText('SHIP LOG', CONTENT_X, y);
  ctx.textAlign = 'right';
  hudFont(ctx, 10, 700);
  ctx.fillStyle = MAP_COLORS.faint;
  ctx.fillText('NEWEST FINDS', CONTENT_X + CONTENT_W, y);
  ctx.textAlign = 'left';
  const size = opts.size || 12;
  let lineY = y + 20;
  const lines = state.log.slice(0, count);
  if (!lines.length) {
    hudFont(ctx, size, 600);
    ctx.fillStyle = MAP_COLORS.faint;
    ctx.fillText('The log is quiet. Go make it sing.', CONTENT_X, lineY);
    lineY += 18;
  }
  for (const entry of lines) {
    hudFont(ctx, size, 800);
    ctx.fillStyle = LOG_TAG_COLORS[entry.tag] || MAP_COLORS.muted;
    ctx.fillText(entry.tag, CONTENT_X, lineY);
    const textX = CONTENT_X + 62;
    hudFont(ctx, fitFontSize(ctx, entry.text, CONTENT_W - 62 - 44, size, 600), 600);
    ctx.fillStyle = MAP_COLORS.ink;
    ctx.fillText(entry.text, textX, lineY);
    ctx.textAlign = 'right';
    hudFont(ctx, size - 1, 600);
    ctx.fillStyle = MAP_COLORS.faint;
    ctx.fillText(formatLogTime(entry.time), CONTENT_X + CONTENT_W, lineY);
    ctx.textAlign = 'left';
    lineY += 16;
  }
  ctx.restore();
  return lineY;
}

// ----------------------------------------------------------------- buttons

export function drawConsoleButtons(ctx, state, y) {
  const deal = homeFuelDeal(state);
  const nearHome = distanceBetween(state.ship.x, state.ship.y, 70, 360) <= 60;
  ctx.save();
  ctx.textBaseline = 'middle';
  const buttonW = (CONTENT_W - 16) / 3;
  const buttons = [
    { kind: 'scan', label: state.scan.active ? 'SCANNING…' : 'SCAN', color: MAP_COLORS.cyan },
    { kind: 'next', label: 'NEXT', color: MAP_COLORS.ink },
    { kind: 'fuel', label: 'FUEL +' + deal.fuel + ' ◆' + deal.cost, color: nearHome ? MAP_COLORS.good : MAP_COLORS.faint },
  ];
  buttons.forEach((button, index) => {
    const x = CONTENT_X + index * (buttonW + 8);
    ctx.strokeStyle = button.color;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(x, y, buttonW, 26);
    ctx.fillStyle = 'rgba(13, 34, 48, 0.5)';
    ctx.fillRect(x, y, buttonW, 26);
    ctx.textAlign = 'center';
    hudFont(ctx, fitFontSize(ctx, button.label, buttonW - 10, 12.5, 800), 800);
    ctx.fillStyle = button.color;
    ctx.fillText(button.label, x + buttonW / 2, y + 13);
    state.hudHits.push({ kind: button.kind, x, y, w: buttonW, h: 26 });
  });
  ctx.restore();
  return y + 34;
}

export function drawControlsFooter(ctx, y) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = 'WASD THRUST · SPACE SCAN · CLICK PLOT · TAB NEXT · R RESTART';
  hudFont(ctx, fitFontSize(ctx, text, CONTENT_W, 10.5, 600), 600);
  ctx.fillStyle = MAP_COLORS.faint;
  ctx.fillText(text, CONTENT_X + CONTENT_W / 2, y);
  ctx.restore();
  return y + 14;
}

// -------------------------------------------------------------- full panel

export function drawFullHud(ctx, state) {
  state.hudHits = [];
  drawPanelBackground(ctx);
  let y = drawPanelTitle(ctx, 30);
  y = drawObjectiveStrip(ctx, state, y);
  y = drawHarmonicsRow(ctx, state, y + 2);
  y = drawTankBar(ctx, 'FUEL', state.fuel, 100, '#e8b36a', y + 2, { alarm: state.fuel <= 10 });
  y = drawTankBar(ctx, 'HULL', state.hull, maxHull(state), MAP_COLORS.cyan, y + 2, { alarm: state.hull <= 25 });
  y = drawFrontClock(ctx, state, y + 4);
  y = drawSiteCard(ctx, state, y + 2, { height: 98 });
  y = drawMarketPanel(ctx, state, y + 2);
  y = drawContractBoard(ctx, state, y + 2);
  y = drawChoirworks(ctx, state, y + 2);
  y = drawShipLog(ctx, state, y + 2, 2);
  y = drawConsoleButtons(ctx, state, y + 2);
  drawControlsFooter(ctx, CANVAS_HEIGHT - 9);
  return y;
}
