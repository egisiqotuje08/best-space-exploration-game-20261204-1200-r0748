// render-map.js — the chart itself: backdrop, gravity wells, echo lanes
// with their tolls, the plotted course at its price, mines, caches at the
// market's yield, the Home Beacon, and the discovery banner. Worlds live
// in render-worlds.js; the ship in render-ship.js; the front in
// render-front.js.

import { MAP_WIDTH, MAP_HEIGHT, HOME_BEACON } from './world-star-map.js';
import { PALETTE, drawMapLabel, drawPillLabel } from './palette.js';
import { pointOnLane, laneEndpoints, distanceToNearestLane } from './route-planner.js';
import { marketQuotes } from './market.js';
import { cacheBonus } from './upgrades.js';
import { drawWorlds } from './render-worlds.js';
import { drawContractMarkers, drawDiscoveryPulse, renderShipLayer } from './render-ship.js';
import { drawDissonanceFront } from './render-front.js';

export function drawMapBackdrop(ctx, state) {
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
  drawNebulaWashes(ctx);
  drawStarfield(ctx, state);
}

function drawNebulaWashes(ctx) {
  const washes = [
    { x: 640, y: 150, r: 230, color: 'rgba(120, 70, 170, 0.16)' },
    { x: 250, y: 520, r: 260, color: 'rgba(30, 110, 140, 0.15)' },
    { x: 760, y: 540, r: 190, color: 'rgba(180, 80, 140, 0.10)' },
    { x: 180, y: 130, r: 180, color: 'rgba(40, 90, 170, 0.12)' },
  ];
  for (const wash of washes) {
    const grad = ctx.createRadialGradient(wash.x, wash.y, 0, wash.x, wash.y, wash.r);
    grad.addColorStop(0, wash.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(wash.x - wash.r, wash.y - wash.r, wash.r * 2, wash.r * 2);
  }
}

export function drawStarfield(ctx, state) {
  for (const star of state.stars) {
    const tw = 0.55 + 0.45 * Math.sin(state.time * 1.7 + star.twinkle);
    ctx.globalAlpha = 0.35 + 0.6 * tw;
    ctx.fillStyle = star.warmth > 0.82 ? '#ffe3b3' : PALETTE.starBright;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawGravityWells(ctx, state) {
  for (const well of state.wells) {
    if (!well.charted) continue;
    ctx.strokeStyle = 'rgba(150, 130, 220, 0.15)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([3, 9]);
    ctx.beginPath();
    ctx.arc(well.x, well.y, well.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(150, 130, 220, 0.07)';
    ctx.beginPath();
    ctx.arc(well.x, well.y, well.radius * 0.62, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawEchoLanes(ctx, state) {
  for (const lane of state.lanes) {
    if (!lane.open) continue;
    ctx.strokeStyle = 'rgba(95, 232, 200, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 32; i++) {
      const p = pointOnLane(state, lane, i / 32);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    // Chevron ticks flowing along the lane show which way the current runs.
    ctx.strokeStyle = 'rgba(190, 255, 235, 0.9)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 5; k++) {
      const t = ((k / 5 + state.time * 0.05) % 1);
      const p = pointOnLane(state, lane, t);
      const q = pointOnLane(state, lane, Math.min(1, t + 0.02));
      const ang = Math.atan2(q.y - p.y, q.x - p.x);
      ctx.beginPath();
      ctx.moveTo(p.x - Math.cos(ang - 0.6) * 7, p.y - Math.sin(ang - 0.6) * 7);
      ctx.lineTo(p.x + Math.cos(ang) * 3, p.y + Math.sin(ang) * 3);
      ctx.lineTo(p.x - Math.cos(ang + 0.6) * 7, p.y - Math.sin(ang + 0.6) * 7);
      ctx.stroke();
    }
    const { from, to } = laneEndpoints(state, lane);
    const mid = pointOnLane(state, lane, 0.5);
    const ahead = pointOnLane(state, lane, 0.54);
    const tangent = Math.atan2(ahead.y - mid.y, ahead.x - mid.x);
    let offX = -Math.sin(tangent) * 40;
    let offY = Math.cos(tangent) * 40;
    if (offY > 0) { offX = -offX; offY = -offY; }
    // North of the curve is the quiet side of this chart: planet names sit
    // just above their worlds, so the toll label rides higher still. Flip
    // south when the ship crowds the northern spot, or when a world's own
    // labels (name above, tone below) already live there.
    const ship = state.ship;
    const northDist = Math.hypot(mid.x + offX - ship.x, mid.y + offY - ship.y);
    const southDist = Math.hypot(mid.x - offX - ship.x, mid.y - offY - ship.y);
    const labelCrowded = state.sites.some((s) => Math.hypot(mid.x + offX - s.x, mid.y + offY - s.y) < 90);
    if ((northDist < 95 && southDist > northDist) || labelCrowded) { offX = -offX; offY = -offY; }
    drawPillLabel(ctx, 'ECHO LANE · TOLL ◆' + marketQuotes(state).toll.now, mid.x + offX, mid.y + offY, 12.5, PALETTE.lane);
    void from; void to;
  }
}

export function drawPlottedCourse(ctx, state) {
  const route = state.route;
  if (!route || route.points.length < 2) return;
  ctx.strokeStyle = PALETTE.route;
  ctx.lineWidth = 2.6;
  ctx.setLineDash([9, 6]);
  ctx.beginPath();
  ctx.moveTo(route.points[0].x, route.points[0].y);
  for (let i = 1; i < route.points.length; i++) ctx.lineTo(route.points[i].x, route.points[i].y);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const point of route.points) {
    if (!point.waypoint) continue;
    ctx.fillStyle = PALETTE.route;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 6, 0, Math.PI * 2);
    ctx.fill();
    drawPillLabel(ctx, 'BENDS AROUND MINES', point.x + 84, point.y + 34, 13.5, PALETTE.route);
  }
  const legStart = route.points[0];
  const legEnd = route.points[1];
  const legDx = legEnd.x - legStart.x;
  const legDy = legEnd.y - legStart.y;
  const legLen = Math.sqrt(legDx * legDx + legDy * legDy) || 1;
  // Price label sits beside the line on its southern side. On a long leg
  // it rides further along and further out, clear of the ship sprite at
  // the leg's start and of the target's ring at its end.
  const normalScale = legLen < 150 ? 34 : 52;
  let normalX = (-legDy / legLen) * normalScale;
  let normalY = (legDx / legLen) * normalScale;
  if (normalY < 0) { normalX = -normalX; normalY = -normalY; }
  const fraction = legLen < 150 ? 0.3 : 0.72;
  let labelX = legStart.x + legDx * fraction + normalX;
  let labelY = legStart.y + legDy * fraction + normalY;
  // On a bent course the price belongs at the bend, where the decision is.
  const bend = route.points.find((p) => p.waypoint);
  if (bend) {
    labelX = bend.x;
    labelY = bend.y - 36;
  } else if (route.points.length > 3) {
    // A long multi-point course (riding an echo lane home) prices itself
    // near the home end, north of the line where the chart is quiet.
    const nearHomePoint = route.points[route.points.length - 2];
    labelX = nearHomePoint.x;
    labelY = nearHomePoint.y - 56;
  }
  const tollText = route.toll ? ' · TOLL ◆' + route.toll : '';
  const priceText = (route.wasEstimate
    ? 'COURSE ≈' + route.fuelEstimate + ' FUEL (WAS ' + route.wasEstimate + ')'
    : 'COURSE ≈' + route.fuelEstimate + ' FUEL') + tollText;
  drawPillLabel(ctx, priceText, labelX, labelY, 16.5, PALETTE.route);
}

export function drawMineBelt(ctx, state) {
  if (!state.minesRevealed) return;
  for (const mine of state.mines) {
    if (!mine.alive) continue;
    const blink = Math.sin(state.time * 4 + mine.x) > 0;
    ctx.strokeStyle = PALETTE.danger;
    ctx.lineWidth = 2;
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(mine.x + Math.cos(a) * 4, mine.y + Math.sin(a) * 4);
      ctx.lineTo(mine.x + Math.cos(a) * 11, mine.y + Math.sin(a) * 11);
      ctx.stroke();
    }
    ctx.fillStyle = blink ? '#ffd7da' : PALETTE.danger;
    ctx.beginPath();
    ctx.arc(mine.x, mine.y, 5.5, 0, Math.PI * 2);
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
    drawPillLabel(ctx, 'CACHE +' + (quotes.cache.now + bonus) + ' (WAS +' + (quotes.cache.was + bonus) + ')', cache.x, distanceToNearestLane(state, cache.x, cache.y) < 120 ? cache.y + 38 : cache.y - 40, 13.5, PALETTE.good);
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
  drawMapLabel(ctx, 'HOME BEACON', home.x + 4, home.y - home.dockRadius - 14, 17, '#ffe9b8', 'center');
  if (ready) drawMapLabel(ctx, 'DOCK HERE', home.x + 4, home.y + home.dockRadius + 22, 15, PALETTE.good, 'center');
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


export function renderMap(ctx, state) {
  drawMapBackdrop(ctx, state);
  drawGravityWells(ctx, state);
  drawEchoLanes(ctx, state);
  drawPlottedCourse(ctx, state);
  drawMineBelt(ctx, state);
  drawHomeBeacon(ctx, state);
  drawWorlds(ctx, state);
  drawFuelCaches(ctx, state);
  drawContractMarkers(ctx, state);
  drawDiscoveryPulse(ctx, state);
  drawDissonanceFront(ctx, state);
  renderShipLayer(ctx, state);
  drawDiscoveryBanner(ctx, state);
}
