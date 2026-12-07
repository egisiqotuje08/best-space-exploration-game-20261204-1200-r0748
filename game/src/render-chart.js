// render-chart.js — chart furniture around the worlds: mine belt, fuel
// caches, the Home Beacon, the Dissonance front, contract markers, and
// the discovery banner/pulse that announce a find.

import { MAP_WIDTH, MAP_HEIGHT, HOME_BEACON } from './world-star-map.js';
import { PALETTE } from './render-palette.js';
import { drawMapLabel, drawPillLabel } from './render-labels.js';
import { FRONT } from './dissonance-front.js';
import { marketQuotes } from './market.js';
import { cacheBonus } from './upgrades.js';
import { contractTargetSite } from './contracts.js';

// The mine belt as matter, not icons: each mine is a jagged rock
// chunk with a lit north-west rim, iron spikes, and one blinking red
// eye — a belt you believe would tear a hull.
export function drawMineBelt(ctx, state) {
  if (!state.minesRevealed) return;
  for (const mine of state.mines) {
    if (!mine.alive) continue;
    const seed = Math.round(mine.x * 7 + mine.y * 13);
    const rockR = 9.5;
    ctx.fillStyle = '#4d4238';
    ctx.beginPath();
    for (let s = 0; s < 7; s++) {
      const a = (s / 7) * Math.PI * 2 + (seed % 5) * 0.22;
      const rr = rockR * (0.78 + ((seed >> (s % 4)) % 3) * 0.14);
      const px = mine.x + Math.cos(a) * rr;
      const py = mine.y + Math.sin(a) * rr;
      if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    // Lit rim where the system light catches the rock.
    ctx.strokeStyle = 'rgba(255, 222, 180, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mine.x, mine.y, rockR * 0.92, Math.PI * 1.02, Math.PI * 1.58);
    ctx.stroke();
    // Iron spikes, short and uneven.
    ctx.strokeStyle = '#9a8d7a';
    ctx.lineWidth = 1.7;
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2 + 0.5 + (seed % 3) * 0.18;
      ctx.beginPath();
      ctx.moveTo(mine.x + Math.cos(a) * rockR * 0.7, mine.y + Math.sin(a) * rockR * 0.7);
      ctx.lineTo(mine.x + Math.cos(a) * (rockR + 4.5), mine.y + Math.sin(a) * (rockR + 4.5));
      ctx.stroke();
    }
    // The eye: blinks, so the belt feels armed.
    const blink = Math.sin(state.time * 4 + mine.x) > 0;
    if (blink) {
      const glow = ctx.createRadialGradient(mine.x, mine.y, 0.5, mine.x, mine.y, 8);
      glow.addColorStop(0, 'rgba(255, 120, 130, 0.75)');
      glow.addColorStop(1, 'rgba(255, 120, 130, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(mine.x - 8, mine.y - 8, 16, 16);
    }
    ctx.fillStyle = blink ? '#ffd7da' : PALETTE.danger;
    ctx.beginPath();
    ctx.arc(mine.x, mine.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawFuelCaches(ctx, state) {
  for (const cache of state.caches) {
    if (cache.taken) continue;
    const pulse = 1 + 0.12 * Math.sin(state.time * 3.2 + cache.x);
    ctx.strokeStyle = PALETTE.good;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cache.x, cache.y, 17 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#173d2c';
    ctx.fillRect(cache.x - 8, cache.y - 11, 16, 22);
    ctx.strokeStyle = PALETTE.good;
    ctx.strokeRect(cache.x - 8, cache.y - 11, 16, 22);
    ctx.fillStyle = PALETTE.good;
    ctx.fillRect(cache.x - 4, cache.y - 15, 8, 4);
    const quotes = marketQuotes(state);
    const bonus = cacheBonus(state);
    drawPillLabel(ctx, 'CACHE +' + (quotes.cache.now + bonus) + ' (WAS +' + (quotes.cache.was + bonus) + ')', cache.x, cache.y - 32, 12, PALETTE.good, 0.62);
  }
}

export function drawHomeBeacon(ctx, state) {
  const home = HOME_BEACON;
  const ready = state.harmonics.length >= 5;
  ctx.strokeStyle = ready ? PALETTE.good : 'rgba(244, 197, 106, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.arc(home.x, home.y, home.dockRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  const grad = ctx.createRadialGradient(home.x - 5, home.y - 6, 2, home.x, home.y, home.radius + 4);
  grad.addColorStop(0, '#ffe9b8');
  grad.addColorStop(1, '#c98f2e');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(home.x, home.y, home.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(home.x, home.y, home.radius - 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff7e0';
  ctx.beginPath();
  ctx.arc(home.x, home.y, 4, 0, Math.PI * 2);
  ctx.fill();
  drawMapLabel(ctx, 'HOME BEACON', home.x + 4, home.y - home.dockRadius - 14, 15, '#ffe9b8', 'center', 0.85);
  if (ready) drawMapLabel(ctx, 'DOCK HERE', home.x + 4, home.y + home.dockRadius + 22, 14, PALETTE.good, 'center', 0.95);
}

export function drawDissonanceFront(ctx, state) {
  const fx = state.front.x;
  if (fx > MAP_WIDTH + 60) return;
  // Swallowed east: static noise field.
  ctx.fillStyle = 'rgba(120, 30, 50, 0.30)';
  ctx.fillRect(Math.max(0, fx), 0, MAP_WIDTH - Math.max(0, fx), MAP_HEIGHT);
  // Warning band ahead of the edge.
  const band = ctx.createLinearGradient(fx - FRONT.bandWidth, 0, fx, 0);
  band.addColorStop(0, 'rgba(255,107,114,0)');
  band.addColorStop(1, 'rgba(255,107,114,0.34)');
  ctx.fillStyle = band;
  ctx.fillRect(fx - FRONT.bandWidth, 0, FRONT.bandWidth, MAP_HEIGHT);
  // Quiet gap notch.
  if (state.time <= state.quietGap.until) {
    ctx.fillStyle = 'rgba(117, 224, 187, 0.20)';
    ctx.fillRect(fx - FRONT.bandWidth, state.quietGap.y - FRONT.quietGapHalf, FRONT.bandWidth + 26, FRONT.quietGapHalf * 2);
    drawMapLabel(ctx, 'QUIET GAP', fx - FRONT.bandWidth / 2, state.quietGap.y - FRONT.quietGapHalf - 8, 11.5, PALETTE.good, 'center');
  }
  // Jagged edge.
  ctx.strokeStyle = '#ffb3b8';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  state.front.jagged.forEach((point, i) => {
    const wobble = Math.sin(state.time * 6 + point.y * 0.05) * 2.5;
    const x = fx + point.offset + wobble;
    if (i === 0) ctx.moveTo(x, point.y); else ctx.lineTo(x, point.y);
  });
  ctx.stroke();
  // Static speckles east of the edge.
  ctx.fillStyle = 'rgba(255, 200, 205, 0.5)';
  for (let i = 0; i < 40; i++) {
    const sx = fx + 6 + ((i * 53 + Math.floor(state.time * 9) * 17) % 90);
    if (sx > MAP_WIDTH) continue;
    const sy = (i * 97 + Math.floor(state.time * 7) * 31) % MAP_HEIGHT;
    ctx.fillRect(sx, sy, 3, 2);
  }
  if (fx > 830) {
    ctx.save();
    ctx.translate(Math.min(MAP_WIDTH - 14, fx + 26), MAP_HEIGHT / 2);
    ctx.rotate(-Math.PI / 2);
    drawMapLabel(ctx, 'NOISE FRONT — THE DISSONANCE', 0, 0, 14, '#ffb3b8', 'center', 0.8);
    ctx.restore();
  } else if (!state.banner || state.time > state.banner.until) {
    // Once the front is mid-map, a horizontal tag at the top keeps planet
    // names clear instead of a vertical label crossing them. A live
    // banner owns that strip, so the tag waits its turn.
    drawMapLabel(ctx, 'NOISE FRONT', fx - 12, 18, 14, '#ffb3b8', 'right', 0.8);
  }
}

// Contract markers on the map: a gold diamond over a delivery target, a
// pulsing red ring on a race target — the board's pull, made visible.
export function drawContractMarkers(ctx, state) {
  for (const contract of state.contracts.slots) {
    if (contract.status !== 'active') continue;
    const target = contractTargetSite(state, contract);
    if (!target) continue;
    if (contract.kind === 'deliver') {
      const bob = Math.sin(state.time * 2.4) * 3;
      const cx = target.x - target.radius - 16;
      const cy = target.y - target.radius - 8 + bob;
      ctx.strokeStyle = PALETTE.route;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx + 8, cy);
      ctx.lineTo(cx, cy + 8);
      ctx.lineTo(cx - 8, cy);
      ctx.closePath();
      ctx.stroke();
      // The pill rides beside the diamond, on the side away from the
      // planet's name: west for eastern targets, east for western ones.
      // At the chart's west edge the east berth would sit on the name,
      // so the pill drops south-east onto the disc's edge instead.
      const pillX = target.x > 450 ? cx - 54 : target.x < 200 ? cx + 62 : cx + 54;
      const pillY = target.x < 200 ? cy + 34 : cy;
      drawPillLabel(ctx, 'DELIVER', pillX, pillY, 11, PALETTE.route, 0.55);
    } else if (contract.kind === 'race' && !target.recorded && !target.swallowed) {
      const pulse = 1 + 0.08 * Math.sin(state.time * 4);
      ctx.strokeStyle = 'rgba(255, 107, 114, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(target.x, target.y, (target.radius + 14) * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // East of the disc: the race stakes in words — but while this
      // world is under active scan, the percent and rings already speak
      // and the board carries the stakes; the map stays quiet here.
      if (!(state.scan.active && state.scan.siteId === target.id)) {
        drawMapLabel(ctx, 'BEFORE NOISE', target.x + target.radius + 78, target.y + 58, 11.5, PALETTE.danger, 'center', 0.65);
      }
    }
  }
}

export function drawDiscoveryBanner(ctx, state) {
  const banner = state.banner;
  if (!banner || state.time > banner.until) return;
  const remain = banner.until - state.time;
  const alpha = Math.min(1, remain / 0.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(6, 18, 28, 0.82)';
  const w = 500;
  const x = 70;
  ctx.fillRect(x, 14, w, 72);
  ctx.strokeStyle = banner.color;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(x, 14, w, 72);
  drawMapLabel(ctx, banner.title, x + w / 2, 42, 30, banner.color, 'center');
  drawMapLabel(ctx, banner.subtitle, x + w / 2, 68, 16, PALETTE.ink, 'center');
  ctx.restore();
}

// A label on a dark pill: route prices stay readable where they cross
// planet names, the way chart annotations sit on top of the chart.
// Alpha sets the pill's rank in the chart hierarchy.

