// render-map.js — drawing the system so one frame reads as places: shaded
// worlds with names, a tuning-fork ship you can pick out at a glance, echo
// lanes, a plotted course, and the noise front eating the east.

import { MAP_WIDTH, MAP_HEIGHT, HOME_BEACON } from './world-star-map.js';
import { pointOnLane, laneEndpoints } from './route-planner.js';
import { SCAN } from './scan-pulse.js';
import { siteSwallowEta, formatClock, FRONT } from './dissonance-front.js';
import { siteToneIsNamed } from './discoveries.js';
import { marketQuotes } from './market.js';
import { cacheBonus, scanRange } from './upgrades.js';
import { contractTargetSite } from './contracts.js';

export const PALETTE = {
  space: '#07111f',
  starDim: '#33506e',
  starBright: '#cfe8ff',
  ink: '#e9f2f3',
  muted: '#91a8b6',
  scan: '#65e6e0',
  route: '#f4c56a',
  lane: '#5fe8c8',
  danger: '#ff6b72',
  good: '#75e0bb',
  shipBody: '#eefaf6',
  shipCore: '#65e6e0',
  plume: '#ffb86b',
};

const WORLD_COLORS = {
  ocean: ['#7fe0ea', '#1d7f96'],
  ringed: ['#f3cd8a', '#a8742f'],
  barren: ['#cfd9de', '#6d7d85'],
  gasgiant: ['#c4e7f7', '#5d97bd'],
  volcanic: ['#ffb08a', '#b23d1e'],
  ice: ['#ffffff', '#8fc3dd'],
  dark: ['#9b8cc4', '#463a66'],
  nebula: ['#f2b8ea', '#8e4a9e'],
  shard: ['#ddd2ff', '#7d68c9'],
  crystal: ['#c9ffe4', '#3fae7e'],
};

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
    drawMapLabel(ctx, 'ECHO LANE · TOLL ◆' + marketQuotes(state).toll.now, mid.x + offX, mid.y + offY, 13.5, PALETTE.lane, 'center');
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
    drawPillLabel(ctx, 'CACHE +' + (quotes.cache.now + bonus) + ' (WAS +' + (quotes.cache.was + bonus) + ')', cache.x, cache.y - 38, 13.5, PALETTE.good);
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

export function drawWorlds(ctx, state) {
  for (const site of state.sites) {
    drawOneWorld(ctx, state, site);
  }
}

function drawOneWorld(ctx, state, site) {
  const colors = WORLD_COLORS[site.kind] || WORLD_COLORS.barren;
  ctx.save();
  if (site.swallowed) ctx.globalAlpha = site.recorded ? 0.78 : 0.32;

  if (site.kind === 'ringed') drawPlanetRing(ctx, site, colors);
  if (site.kind === 'nebula') drawNebulaBody(ctx, site, colors);

  const grad = ctx.createRadialGradient(
    site.x - site.radius * 0.35, site.y - site.radius * 0.4, site.radius * 0.15,
    site.x, site.y, site.radius * 1.05
  );
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(1, colors[1]);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
  ctx.fill();

  drawWorldSurface(ctx, site);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
  ctx.stroke();

  if (site.id === state.selectedId && !site.swallowed) {
    ctx.strokeStyle = PALETTE.route;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (site.recorded) {
    ctx.strokeStyle = site.toneColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
  drawWorldLabels(ctx, state, site);
}

function drawPlanetRing(ctx, site, colors) {
  ctx.strokeStyle = 'rgba(243, 205, 138, 0.8)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(site.x, site.y + 3, site.radius * 1.85, site.radius * 0.52, -0.32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(243, 205, 138, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(site.x, site.y + 3, site.radius * 2.2, site.radius * 0.66, -0.32, 0, Math.PI * 2);
  ctx.stroke();
  void colors;
}

function drawNebulaBody(ctx, site, colors) {
  const grad = ctx.createRadialGradient(site.x, site.y, 0, site.x, site.y, site.radius * 2.4);
  grad.addColorStop(0, 'rgba(224, 143, 214, 0.35)');
  grad.addColorStop(1, 'rgba(224,143,214,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(site.x - site.radius * 2.4, site.y - site.radius * 2.4, site.radius * 4.8, site.radius * 4.8);
  void colors;
}

function drawWorldSurface(ctx, site) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
  ctx.clip();
  if (site.kind === 'ocean') {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(site.x + i * 6, site.y + i * 8, site.radius * 0.7, 0.4, 2.2);
      ctx.stroke();
    }
  } else if (site.kind === 'gasgiant') {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(site.x - site.radius, site.y - 9, site.radius * 2, 6);
    ctx.fillStyle = 'rgba(70,130,175,0.4)';
    ctx.fillRect(site.x - site.radius, site.y + 1, site.radius * 2, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(site.x - site.radius, site.y + 12, site.radius * 2, 5);
  } else if (site.kind === 'volcanic') {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(site.x - 10, site.y + 8);
    ctx.lineTo(site.x - 2, site.y - 2);
    ctx.lineTo(site.x + 6, site.y + 3);
    ctx.lineTo(site.x + 12, site.y - 8);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(site.x + 4, site.y - 6, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'ice') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(site.x, site.y - site.radius * 0.62, site.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,180,215,0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(site.x - 8, site.y + 2);
    ctx.lineTo(site.x + 2, site.y + 9);
    ctx.lineTo(site.x + 9, site.y + 4);
    ctx.stroke();
  } else if (site.kind === 'shard' || site.kind === 'crystal') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.8;
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2 + 0.5;
      ctx.beginPath();
      ctx.moveTo(site.x, site.y);
      ctx.lineTo(site.x + Math.cos(a) * site.radius * 0.92, site.y + Math.sin(a) * site.radius * 0.92);
      ctx.stroke();
    }
  } else if (site.kind === 'barren') {
    ctx.fillStyle = 'rgba(80,95,105,0.55)';
    for (const crater of [[-6, -4, 4.4], [6, 5, 3.4], [2, -8, 2.8]]) {
      ctx.beginPath();
      ctx.arc(site.x + crater[0], site.y + crater[1], crater[2], 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (site.kind === 'dark') {
    ctx.fillStyle = 'rgba(10,6,24,0.55)';
    ctx.beginPath();
    ctx.arc(site.x + site.radius * 0.42, site.y - site.radius * 0.2, site.radius * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWorldLabels(ctx, state, site) {
  const labelY = site.y - site.radius - 22;
  drawMapLabel(ctx, site.name, site.x, labelY, 21, PALETTE.ink, 'center');
  if (site.swallowed && !site.recorded) {
    drawMapLabel(ctx, 'SWALLOWED', site.x, site.y + site.radius + 20, 15, PALETTE.danger, 'center');
    return;
  }
  if (site.recorded) {
    drawMapLabel(ctx, 'TONE: ' + site.tone, site.x, site.y + site.radius + 21, 17, site.toneColor, 'center');
  } else if (siteToneIsNamed(state, site)) {
    drawMapLabel(ctx, 'TONE: ' + site.tone + ' ?', site.x, site.y + site.radius + 21, 16, site.toneColor, 'center');
  } else if (site.id !== state.selectedId) {
    // The selected world's card already says UNRECORDED; skipping the map
    // label keeps the course price pill clear of it.
    drawMapLabel(ctx, 'UNRECORDED', site.x, site.y + site.radius + 20, 15, PALETTE.muted, 'center');
  }
  if (state.frontTimetableKnown && !site.recorded) {
    drawMapLabel(ctx, 'NOISE IN ' + formatClock(siteSwallowEta(state, site)), site.x, site.y + site.radius + 40, 14, PALETTE.danger, 'center');
  }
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
    drawMapLabel(ctx, 'NOISE FRONT — THE DISSONANCE', 0, 0, 14, '#ffb3b8', 'center');
    ctx.restore();
  } else {
    // Once the front is mid-map, a horizontal tag at the top keeps planet
    // names clear instead of a vertical label crossing them.
    drawMapLabel(ctx, 'NOISE FRONT', fx - 12, 18, 14, '#ffb3b8', 'right');
  }
}

export function drawScanEffects(ctx, state) {
  const ship = state.ship;
  // Standing scan-range ring: shows reach before the pilot commits.
  ctx.strokeStyle = 'rgba(101, 230, 224, 0.3)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, scanRange(state), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  if (!state.scan.active) return;
  const site = state.sites.find((s) => s.id === state.scan.siteId);
  if (!site) return;
  // Rings travelling ship -> site: the scan visibly answering.
  for (let r = 0; r < 3; r++) {
    const phase = (state.scan.pulsePhase * 0.9 + r / 3) % 1;
    const radius = 14 + phase * (site.radius + 26);
    ctx.strokeStyle = 'rgba(101, 230, 224, ' + (0.85 - phase * 0.55) + ')';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(site.x, site.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(101,230,224,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(site.x, site.y);
  ctx.stroke();
  // Progress arc + percent over the site.
  ctx.strokeStyle = PALETTE.scan;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius + 16, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
  ctx.stroke();
  drawMapLabel(ctx, 'SCANNING ' + Math.round(state.scan.progress * 100) + '%', site.x, site.y - site.radius - 52, 18, PALETTE.scan, 'center');
}

export function drawSurveyShip(ctx, state) {
  const ship = state.ship;
  // Velocity tick: drift you can see, trailing opposite the motion.
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  if (speed > 8) {
    ctx.strokeStyle = 'rgba(233, 242, 243, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ship.x - (ship.vx / speed) * 14, ship.y - (ship.vy / speed) * 14);
    ctx.lineTo(ship.x - (ship.vx / speed) * (14 + speed * 0.22), ship.y - (ship.vy / speed) * (14 + speed * 0.22));
    ctx.stroke();
  }
  // A soft cyan halo keeps the ship findable at a glance, even shrunk.
  const glow = ctx.createRadialGradient(ship.x, ship.y, 2, ship.x, ship.y, 48);
  glow.addColorStop(0, 'rgba(101, 230, 224, 0.32)');
  glow.addColorStop(1, 'rgba(101, 230, 224, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(ship.x - 48, ship.y - 48, 96, 96);
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(2.05, 2.05);
  // Double plume while thrusting.
  if (ship.thrusting) {
    const flicker = 13 + Math.sin(state.time * 34) * 3.5;
    ctx.fillStyle = PALETTE.plume;
    for (const offsetY of [-6, 6]) {
      ctx.beginPath();
      ctx.moveTo(-11, offsetY - 3.4);
      ctx.lineTo(-11 - flicker - 9, offsetY);
      ctx.lineTo(-11, offsetY + 3.4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ffe3b3';
    ctx.beginPath();
    ctx.arc(-11, 0, 4.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tuning-fork hull: two tapered prongs forward, narrow spine, cyan core.
  ctx.fillStyle = PALETTE.shipBody;
  ctx.strokeStyle = '#7fb8c9';
  ctx.lineWidth = 1.6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-12, side * 3);
    ctx.lineTo(16, side * 9.5);
    ctx.lineTo(19, side * 6.5);
    ctx.lineTo(-6, side * 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-13, -4.6);
  ctx.lineTo(8, -2.6);
  ctx.lineTo(13, 0);
  ctx.lineTo(8, 2.6);
  ctx.lineTo(-13, 4.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.shipCore;
  ctx.beginPath();
  ctx.arc(1, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawMapLabel(ctx, 'MOTH', ship.x - 50, ship.y, 15, PALETTE.shipCore, 'center');
}

export function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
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
export function drawPillLabel(ctx, text, x, y, size, color) {
  ctx.font = 'bold ' + size + 'px "Segoe UI", Arial, sans-serif';
  const w = ctx.measureText(text).width + 18;
  const h = size + 11;
  ctx.fillStyle = 'rgba(6, 18, 28, 0.88)';
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 1);
}

export function drawMapLabel(ctx, text, x, y, size, color, align) {
  ctx.font = 'bold ' + size + 'px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = 'rgba(3, 10, 18, 0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// The discovery landing: tone-coloured rings bursting off a world whose
// harmonic was just recorded, so the find reads in a still frame.
export function drawDiscoveryPulse(ctx, state) {
  const pulse = state.discoveryPulse;
  if (!pulse || state.time > pulse.until) return;
  ctx.strokeStyle = pulse.color;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, pulse.radius + 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, pulse.radius + 40, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, pulse.radius + 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// The drift trail: where the ship has been, fading astern, so speed and
// heading read in a still frame. Long trail, fast ship; stub, slow one.
export function drawShipTrail(ctx, state) {
  const trail = state.trail;
  if (!trail || trail.length < 2) return;
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    const fade = i / trail.length;
    ctx.strokeStyle = 'rgba(101, 230, 224, ' + (0.08 + fade * 0.4) + ')';
    ctx.lineWidth = 1 + fade * 2.2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (let i = 0; i < trail.length; i += 3) {
    const fade = i / trail.length;
    ctx.fillStyle = 'rgba(190, 255, 235, ' + (0.15 + fade * 0.5) + ')';
    ctx.beginPath();
    ctx.arc(trail[i].x, trail[i].y, 1.4 + fade * 1.8, 0, Math.PI * 2);
    ctx.fill();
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
      const pillX = target.x > 450 ? cx - 54 : cx + 54;
      drawPillLabel(ctx, 'DELIVER', pillX, cy, 12, PALETTE.route);
    } else if (contract.kind === 'race' && !target.recorded && !target.swallowed) {
      const pulse = 1 + 0.08 * Math.sin(state.time * 4);
      ctx.strokeStyle = PALETTE.danger;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(target.x, target.y, (target.radius + 14) * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      drawMapLabel(ctx, 'BEFORE NOISE', target.x + 24, target.y + target.radius + 62, 12, PALETTE.danger, 'center');
    }
  }
}

export function renderMap(ctx, state) {
  drawMapBackdrop(ctx, state);
  drawGravityWells(ctx, state);
  drawEchoLanes(ctx, state);
  drawPlottedCourse(ctx, state);
  drawMineBelt(ctx, state);
  drawFuelCaches(ctx, state);
  drawHomeBeacon(ctx, state);
  drawWorlds(ctx, state);
  drawContractMarkers(ctx, state);
  drawDiscoveryPulse(ctx, state);
  drawDissonanceFront(ctx, state);
  drawScanEffects(ctx, state);
  drawShipTrail(ctx, state);
  drawSurveyShip(ctx, state);
  drawParticles(ctx, state);
  drawDiscoveryBanner(ctx, state);
}
