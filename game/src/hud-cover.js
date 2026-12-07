// hud-cover.js — the slim cover console.
//
// The cover frame has one job: the ship and Bellwether read as a single
// focal pair in under a second, with the route's price change legible
// at thumbnail scale. So this console shows less, larger: the objective,
// the harmonics aboard, the tanks, the front clock, one world card with
// its WAS→NOW course, exactly one contract line, exactly one market
// WAS→NOW line, and a two-line ship log. The full contract board, the
// Choirworks grid and the market detail prove themselves in the frames
// that follow; nothing here is hidden from the player, only sequenced.
//
// Every line that could clip the panel edge is drawn as coloured
// segments under one shared fit size, so the market line ends inside
// the column by construction, never by luck.

import { CANVAS_HEIGHT, distanceBetween } from './world-star-map.js';
import { selectedSite } from './discoveries.js';
import { arrowGlyph, marketQuotes } from './market.js';
import { SCAN, scanProgressPercent } from './scan-pulse.js';
import { MAP_COLORS } from './render-map.js';
import {
  CONTENT_W,
  CONTENT_X,
  courseWasNow,
  drawControlsFooter,
  drawFrontClock,
  drawHarmonicsRow,
  drawObjectiveStrip,
  drawPanelBackground,
  drawPanelTitle,
  drawSegmentedLine,
  drawShipLog,
  drawTankBar,
  fitFontSize,
  hudFont,
} from './hud-panels.js';

// The cover's world card: the selected world, its scan dial at 68 px,
// and the course priced WAS→NOW in one breath.
function drawCoverSiteCard(ctx, state, y) {
  const site = selectedSite(state);
  const cardH = 134;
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
    ctx.fillText('No world selected', CONTENT_X + 14, y + 28);
    ctx.restore();
    return y + cardH + 12;
  }
  const dist = distanceBetween(state.ship.x, state.ship.y, site.x, site.y);
  const outPx = Math.max(0, Math.round(dist - 16));
  const priced = courseWasNow(state);
  const scanningThis = state.scan.active && state.scan.siteId === site.id;
  hudFont(ctx, 20, 800);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(site.name, CONTENT_X + 14, y + 24);
  hudFont(ctx, 12, 600);
  ctx.fillStyle = MAP_COLORS.muted;
  ctx.fillText(site.kindLabel + ' · ' + outPx + ' PX OUT', CONTENT_X + 14, y + 46);
  hudFont(ctx, 13, 700);
  if (site.swallowed) {
    ctx.fillStyle = MAP_COLORS.pink;
    ctx.fillText('SWALLOWED BY THE NOISE', CONTENT_X + 14, y + 67);
  } else if (site.recorded) {
    ctx.fillStyle = site.toneColor;
    ctx.fillText('TONE RECORDED: ' + site.tone, CONTENT_X + 14, y + 67);
  } else {
    ctx.fillStyle = MAP_COLORS.goldBright;
    ctx.fillText(state.allTonesNamed ? 'TONE: ' + site.tone : 'TONE UNRECORDED', CONTENT_X + 14, y + 67);
  }
  if (priced && state.course.targetId === site.id) {
    const courseText = priced.was !== priced.now
      ? 'COURSE WAS ' + priced.was + ' → NOW ' + priced.now + ' FUEL'
      : 'COURSE ≈' + priced.now + ' FUEL';
    hudFont(ctx, fitFontSize(ctx, courseText, CONTENT_W - 116, 16, 800), 800);
    ctx.fillStyle = MAP_COLORS.goldBright;
    ctx.fillText(courseText, CONTENT_X + 14, y + 91);
    hudFont(ctx, 11.5, 600);
    ctx.fillStyle = MAP_COLORS.muted;
    const tollText = priced.toll ? 'TOLL ◆' + priced.toll + ' · ' : '';
    ctx.fillText(tollText + 'SCAN −' + SCAN.fuelCost + 'F · DRIFT FREE', CONTENT_X + 14, y + 112);
  } else {
    hudFont(ctx, 12, 600);
    ctx.fillStyle = MAP_COLORS.muted;
    const hint = 'Hazard: ' + site.hazard;
    hudFont(ctx, fitFontSize(ctx, hint, CONTENT_W - 116, 12, 600), 600);
    ctx.fillText(hint, CONTENT_X + 14, y + 95);
  }
  if (scanningThis) {
    const cx = CONTENT_X + CONTENT_W - 52;
    const cy = y + 58;
    const radius = 34;
    ctx.strokeStyle = 'rgba(87, 230, 224, 0.25)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = MAP_COLORS.cyan;
    ctx.shadowColor = MAP_COLORS.cyan;
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.textAlign = 'center';
    hudFont(ctx, 19, 800);
    ctx.fillStyle = MAP_COLORS.cyan;
    ctx.fillText(scanProgressPercent(state) + '%', cx, cy);
    hudFont(ctx, 9.5, 800);
    ctx.fillText('SCANNING', cx, cy + radius + 13);
  }
  ctx.restore();
  return y + cardH + 12;
}

// One contract line: the pull that matters most, reward and deadline
// never shrunk below legibility.
function drawCoverContractLine(ctx, state, y) {
  const contract = state.contracts.slots.find((slot) => slot.status === 'active');
  ctx.save();
  ctx.strokeStyle = 'rgba(29, 58, 74, 0.9)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(CONTENT_X, y - 13);
  ctx.lineTo(CONTENT_X + CONTENT_W, y - 13);
  ctx.stroke();
  if (!contract) {
    hudFont(ctx, 12.5, 600);
    ctx.fillStyle = MAP_COLORS.faint;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('CONTRACT: board clear — the choir owes you nothing.', CONTENT_X, y);
    ctx.restore();
    return y + 22;
  }
  const target = contract.kind === 'deliver'
    ? state.sites.find((site) => site.id === contract.targetId)
    : contract.kind === 'race'
      ? state.sites.find((site) => site.id === contract.siteId)
      : null;
  let title;
  if (contract.kind === 'deliver') {
    title = contract.tone.replace(/^THE /, '') + ' → ' + (target ? target.name : '?');
  } else if (contract.kind === 'race') {
    title = 'RECORD ' + (target ? target.tone : '?') + ' BEFORE NOISE';
  } else {
    title = 'CHART ' + contract.goal + ' WORLDS';
  }
  const reward = '◆' + contract.reward.salvage +
    (contract.reward.fuel ? ' +' + contract.reward.fuel + 'F' : '') +
    (contract.reward.hull ? ' +' + contract.reward.hull + 'H' : '');
  const deadline = contract.kind === 'deliver'
    ? ' · by ' + Math.floor(contract.deadline / 60).toString().padStart(2, '0') + ':' + (contract.deadline % 60).toString().padStart(2, '0')
    : contract.kind === 'race' ? ' · before noise' : ' · open';
  drawSegmentedLine(ctx, [
    { text: 'CONTRACT: ', color: MAP_COLORS.muted },
    { text: title + ' ', color: '#ffffff' },
    { text: reward, color: MAP_COLORS.goldBright },
    { text: deadline, color: MAP_COLORS.muted },
  ], CONTENT_X, y, CONTENT_W, 12.5, 700);
  ctx.restore();
  return y + 24;
}

// One market line, WAS→NOW in both directions at once: the cache pays
// more, the toll climbs, home fuel cheapens — three route pressures in
// a single breath, each segment in its own colour.
function drawCoverMarketLine(ctx, state, y) {
  const quotes = marketQuotes(state);
  ctx.save();
  ctx.strokeStyle = 'rgba(29, 58, 74, 0.9)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(CONTENT_X, y - 13);
  ctx.lineTo(CONTENT_X + CONTENT_W, y - 13);
  ctx.stroke();
  const cacheColor = quotes.cache.now >= quotes.cache.was ? MAP_COLORS.good : MAP_COLORS.warn;
  const tollColor = quotes.toll.now <= quotes.toll.was ? MAP_COLORS.cyan : MAP_COLORS.goldBright;
  const fuelColor = quotes.fuel.now >= quotes.fuel.was ? MAP_COLORS.good : MAP_COLORS.cyan;
  drawSegmentedLine(ctx, [
    { text: 'MARKET: ', color: MAP_COLORS.muted },
    { text: 'CACHE +' + quotes.cache.was + '→' + quotes.cache.now + 'F ' + arrowGlyph(quotes.cache), color: cacheColor },
    { text: ' · ', color: MAP_COLORS.faint },
    { text: 'TOLL ◆' + quotes.toll.was + '→' + quotes.toll.now + ' ' + arrowGlyph(quotes.toll), color: tollColor },
    { text: ' · ', color: MAP_COLORS.faint },
    { text: 'FUEL ' + quotes.fuel.was + '→' + quotes.fuel.now + 'F/◆ ' + arrowGlyph(quotes.fuel), color: fuelColor },
  ], CONTENT_X, y, CONTENT_W, 12.5, 700);
  ctx.restore();
  return y + 24;
}

// ------------------------------------------------------------- slim panel

export function drawSlimHud(ctx, state) {
  state.hudHits = [];
  drawPanelBackground(ctx);
  let y = drawPanelTitle(ctx, 34);
  y = drawObjectiveStrip(ctx, state, y + 2);
  y = drawHarmonicsRow(ctx, state, y + 8, { countSize: 24 });
  y = drawTankBar(ctx, 'FUEL', state.fuel, 100, '#e8b36a', y + 6, { numberSize: 22, alarm: state.fuel <= 10 });
  y = drawTankBar(ctx, 'HULL', state.hull, 100, MAP_COLORS.cyan, y + 4, { numberSize: 22, alarm: state.hull <= 25 });
  y = drawFrontClock(ctx, state, y + 8, { clockSize: 29 });
  y = drawCoverSiteCard(ctx, state, y + 8);
  y = drawCoverContractLine(ctx, state, y + 12);
  y = drawCoverMarketLine(ctx, state, y + 10);
  y = drawShipLog(ctx, state, y + 12, 2, { size: 12.5 });
  drawControlsFooter(ctx, CANVAS_HEIGHT - 16);
  return y;
}
