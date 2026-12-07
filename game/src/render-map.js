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
    // The scanned world's well ring would fight the focal pair; the scan
    // rings already say "gravity lives here" while contact is held.
    if (state.scan.active && state.scan.siteId) {
      const scanSite = state.sites.find((s) => s.id === state.scan.siteId);
      if (scanSite && scanSite.x === well.x && scanSite.y === well.y) continue;
    }
    ctx.strokeStyle = 'rgba(150, 130, 220, 0.09)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 10]);
    ctx.beginPath();
    ctx.arc(well.x, well.y, well.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function drawEchoLanes(ctx, state) {
  for (const lane of state.lanes) {
    if (!lane.open) continue;
    // The lane bed stays subordinate — a thin dim current — while bright
    // flow streaks carry the speed, so a ridden lane reads as motion.
    ctx.strokeStyle = 'rgba(95, 232, 200, 0.42)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i <= 32; i++) {
      const p = pointOnLane(state, lane, i / 32);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    // Flow streaks: short bright dashes racing along the current.
    ctx.strokeStyle = 'rgba(190, 255, 235, 0.85)';
    ctx.lineWidth = 2.4;
    for (let k = 0; k < 6; k++) {
      const t = ((k / 6 + state.time * 0.07) % 1);
      const p = pointOnLane(state, lane, t);
      const q = pointOnLane(state, lane, Math.min(1, t + 0.045));
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    }
    // Chevron ticks flowing along the lane show which way the current runs.
    ctx.strokeStyle = 'rgba(190, 255, 235, 0.55)';
    ctx.lineWidth = 1.8;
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
    void laneEndpoints;
  }
}

// Lane name-tags ride on a dark pill south of the curve's western third —
// clear of the banner, the focal pair, and planet names. When the ship is
// inside a lane the tag says so: riding the current is the mechanic.
export function drawLaneLabels(ctx, state) {
  for (const lane of state.lanes) {
    if (!lane.open) continue;
    const ship = state.ship;
    // Riding is measured against this lane's own curve, at lane speed:
    // a slow drift across the current is not surfing it.
    let laneDist = Infinity;
    let shipT = 0;
    for (let i = 0; i <= 24; i++) {
      const p = pointOnLane(state, lane, i / 24);
      const d = Math.hypot(p.x - ship.x, p.y - ship.y);
      if (d < laneDist) { laneDist = d; shipT = i / 24; }
    }
    const speed = Math.hypot(ship.vx, ship.vy);
    const riding = laneDist < 26 && speed > 90;
    const toll = marketQuotes(state).toll.now;
    const text = riding
      ? 'RIDING LANE · ½ BURN · ◆' + toll
      : 'ECHO LANE · TOLL ◆' + toll;
    const size = riding ? 12.5 : 11.5;
    ctx.font = 'bold ' + size + 'px "Segoe UI", Arial, sans-serif';
    const pillW = ctx.measureText(text).width + 18;
    const pillH = size + 11;
    // Candidate anchors south of the curve, first clear spot wins: a
    // ridden lane tags beside the ship's stretch of current, an idle
    // lane tags along its length wherever the chart is quiet.
    const candidates = riding
      ? [[shipT + 0.02, 48], [shipT + 0.08, 48], [shipT - 0.04, 48], [shipT + 0.02, 60]]
      : [[0.42, 52], [0.55, 52], [0.64, 52], [0.72, 52], [0.78, 52], [0.42, 64], [0.55, 64], [0.34, 52]];
    let placed = null;
    for (const [t, offset] of candidates) {
      const anchor = pointOnLane(state, lane, Math.max(0.05, Math.min(0.95, t)));
      const ahead = pointOnLane(state, lane, Math.max(0.05, Math.min(0.99, t + 0.04)));
      const tangent = Math.atan2(ahead.y - anchor.y, ahead.x - anchor.x);
      let offX = -Math.sin(tangent) * offset;
      let offY = Math.cos(tangent) * offset;
      if (offY < 0) { offX = -offX; offY = -offY; }
      const cx = anchor.x + offX;
      const cy = anchor.y + offY;
      if (lanePillClear(state, cx, cy, pillW, pillH)) { placed = { cx, cy }; break; }
    }
    if (!placed) {
      const anchor = pointOnLane(state, lane, 0.42);
      placed = { cx: anchor.x, cy: anchor.y + 56 };
    }
    drawPillLabel(ctx, text, placed.cx, placed.cy, size, PALETTE.lane, riding ? 0.92 : 0.55);
  }
}

// A lane pill may sit on a disc's edge (chart annotations do), but never
// over a world's name, tone line, cache tag, or the beacon's labels.
function lanePillClear(state, cx, cy, w, h) {
  const rect = { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
  const hits = (x0, y0, x1, y1) => rect.x0 < x1 && rect.x1 > x0 && rect.y0 < y1 && rect.y1 > y0;
  for (const site of state.sites) {
    if (hits(site.x - 76, site.y - site.radius - 36, site.x + 76, site.y - site.radius - 6)) return false;
    if (hits(site.x - 76, site.y + site.radius + 4, site.x + 76, site.y + site.radius + 34)) return false;
    if (Math.hypot(cx - site.x, cy - site.y) < site.radius + 10) return false;
  }
  for (const cache of state.caches) {
    if (!cache.taken && hits(cache.x - 95, cache.y - 51, cache.x + 95, cache.y - 25)) return false;
  }
  if (hits(0, 292, 145, 312)) return false;
  if (hits(10, 416, 130, 436)) return false;
  return true;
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
    drawPillLabel(ctx, 'BENDS AROUND MINES', point.x + 84, point.y + 34, 12.5, PALETTE.route, 0.85);
  }
  const legStart = route.points[0];
  const legEnd = route.points[1];
  const legDx = legEnd.x - legStart.x;
  const legDy = legEnd.y - legStart.y;
  const legLen = Math.sqrt(legDx * legDx + legDy * legDy) || 1;
  // Price label sits beside the line on its southern side. Short final
  // approaches price themselves well clear of the big ship sprite and the
  // target's disc; long legs ride further along, clear of both ends.
  const normalScale = legLen < 90 ? 74 : legLen < 150 ? 62 : 52;
  let normalX = (-legDy / legLen) * normalScale;
  let normalY = (legDx / legLen) * normalScale;
  if (normalY < 0) { normalX = -normalX; normalY = -normalY; }
  const fraction = legLen < 150 ? 0.25 : 0.72;
  let labelX = legStart.x + legDx * fraction + normalX;
  let labelY = legStart.y + legDy * fraction + normalY;
  // On a bent course the price belongs at the bend, where the decision is.
  const bend = route.points.find((p) => p.waypoint);
  if (bend) {
    labelX = bend.x;
    labelY = bend.y - 36;
  } else if (route.points.length > 3) {
    // A long multi-point course (riding an echo lane home) prices itself
    // near the home end, east of the beacon's own label.
    const nearHomePoint = route.points[route.points.length - 2];
    labelX = nearHomePoint.x + 88;
    labelY = nearHomePoint.y - 54;
  }
  const tollText = route.toll ? ' · TOLL ◆' + route.toll : '';
  const priceText = (route.wasEstimate
    ? 'COURSE ≈' + route.fuelEstimate + ' FUEL (WAS ' + route.wasEstimate + ')'
    : 'COURSE ≈' + route.fuelEstimate + ' FUEL') + tollText;
  drawPillLabel(ctx, priceText, labelX, labelY, 15.5, PALETTE.route, 0.96);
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
    drawPillLabel(ctx, 'CACHE +' + (quotes.cache.now + bonus) + ' (WAS +' + (quotes.cache.was + bonus) + ')', cache.x, cache.y - 38, 12, PALETTE.good, 0.62);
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
  // One typographic hierarchy for the whole chart: the focal world (the
  // scan target, else the plotted course) speaks loudest, recorded worlds
  // next, and the unvisited dark stays quiet until the pilot goes there.
  const focal = (state.scan.active && state.scan.siteId === site.id) || state.selectedId === site.id;
  const nameSize = focal ? 25 : site.recorded ? 17 : 15;
  const nameAlpha = focal ? 1 : site.recorded ? 0.88 : 0.62;
  const labelY = site.y - site.radius - (focal ? 26 : 20);
  drawMapLabel(ctx, site.name, site.x, labelY, nameSize, PALETTE.ink, 'center', nameAlpha);
  if (site.swallowed && !site.recorded) {
    drawMapLabel(ctx, 'SWALLOWED', site.x, site.y + site.radius + 18, 12, PALETTE.danger, 'center', 0.75);
    return;
  }
  if (site.recorded) {
    drawMapLabel(ctx, 'TONE: ' + site.tone, site.x, site.y + site.radius + 19, 12.5, site.toneColor, 'center', 0.85);
  } else if (siteToneIsNamed(state, site)) {
    drawMapLabel(ctx, 'TONE: ' + site.tone + ' ?', site.x, site.y + site.radius + 19, 12, site.toneColor, 'center', 0.7);
  } else if (site.id !== state.selectedId) {
    // The selected world's card already says UNRECORDED; skipping the map
    // label keeps the course price pill clear of it.
    drawMapLabel(ctx, 'UNRECORDED', site.x, site.y + site.radius + 17, 11, PALETTE.muted, 'center', 0.45);
  }
  if (state.frontTimetableKnown && !site.recorded) {
    drawMapLabel(ctx, 'NOISE IN ' + formatClock(siteSwallowEta(state, site)), site.x, site.y + site.radius + 34, 11, PALETTE.danger, 'center', 0.65);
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
    drawMapLabel(ctx, 'NOISE FRONT — THE DISSONANCE', 0, 0, 14, '#ffb3b8', 'center', 0.8);
    ctx.restore();
  } else if (!state.banner || state.time > state.banner.until) {
    // Once the front is mid-map, a horizontal tag at the top keeps planet
    // names clear instead of a vertical label crossing them. A live
    // banner owns that strip, so the tag waits its turn.
    drawMapLabel(ctx, 'NOISE FRONT', fx - 12, 18, 14, '#ffb3b8', 'right', 0.8);
  }
}

export function drawScanEffects(ctx, state) {
  const ship = state.ship;
  if (!state.scan.active) {
    // Standing scan-range ring: shows reach before the pilot commits.
    // While a scan runs the pulse rings below replace it, so the focal
    // pair is never crossed by a big idle circle.
    ctx.strokeStyle = 'rgba(101, 230, 224, 0.2)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 8]);
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, scanRange(state), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  const site = state.sites.find((s) => s.id === state.scan.siteId);
  if (!site) return;
  // The scan answers out loud: concentric pulse waves expand from the
  // ship itself, so the act of scanning is visible in a still frame.
  // Radii stay inside the focal pair so rings never cross the site name.
  for (let r = 0; r < 3; r++) {
    const phase = (state.scan.pulsePhase + r / 3) % 1;
    const radius = 18 + phase * 66;
    ctx.strokeStyle = 'rgba(101, 230, 224, ' + (0.62 - phase * 0.5) + ')';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Rings travelling ship -> site: the contact visibly answering back.
  for (let r = 0; r < 3; r++) {
    const phase = (state.scan.pulsePhase * 0.9 + r / 3) % 1;
    const radius = 12 + phase * (site.radius + 8);
    ctx.strokeStyle = 'rgba(101, 230, 224, ' + (0.85 - phase * 0.55) + ')';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(site.x, site.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(101,230,224,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(site.x, site.y);
  ctx.stroke();
  // Progress arc around the site; the percent stacks east of the disc,
  // clear of the banner above, the ship on the western limb, and the
  // neighbouring world's sublabel.
  ctx.strokeStyle = PALETTE.scan;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius + 15, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
  ctx.stroke();
  drawMapLabel(ctx, Math.round(state.scan.progress * 100) + '%', site.x + site.radius + 53, site.y - 32, 26, PALETTE.scan, 'center', 1);
  drawMapLabel(ctx, 'SCANNING', site.x + site.radius + 53, site.y - 9, 12, PALETTE.scan, 'center', 0.9);
}

export function drawSurveyShip(ctx, state) {
  const ship = state.ship;
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  const ridingLane = state.laneProximity < 26;
  // Speed streaks: air rushing past the hull. Longer and brighter inside
  // an echo lane, where the current itself is carrying the ship.
  if (speed > 36) {
    const ux = ship.vx / speed;
    const uy = ship.vy / speed;
    const px = -uy;
    const py = ux;
    const stretch = Math.min(1.7, speed / 110) * (ridingLane ? 1.25 : 1);
    const streaks = [
      { off: -30, len: 40, alpha: 0.34 },
      { off: -17, len: 62, alpha: 0.55 },
      { off: 17, len: 56, alpha: 0.5 },
      { off: 30, len: 36, alpha: 0.3 },
    ];
    for (const streak of streaks) {
      const headX = ship.x - ux * 26 + px * streak.off;
      const headY = ship.y - uy * 26 + py * streak.off;
      ctx.strokeStyle = 'rgba(207, 232, 255, ' + streak.alpha + ')';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(headX, headY);
      ctx.lineTo(headX - ux * streak.len * stretch, headY - uy * streak.len * stretch);
      ctx.stroke();
    }
    // Velocity tick: drift you can see, trailing opposite the motion.
    ctx.strokeStyle = 'rgba(233, 242, 243, 0.65)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ship.x - ux * 20, ship.y - uy * 20);
    ctx.lineTo(ship.x - ux * (20 + speed * 0.3), ship.y - uy * (20 + speed * 0.3));
    ctx.stroke();
  }
  // A strong cyan halo makes the ship the first thing the eye lands on.
  const glow = ctx.createRadialGradient(ship.x, ship.y, 2, ship.x, ship.y, 78);
  glow.addColorStop(0, 'rgba(101, 230, 224, 0.4)');
  glow.addColorStop(0.55, 'rgba(101, 230, 224, 0.16)');
  glow.addColorStop(1, 'rgba(101, 230, 224, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(ship.x - 78, ship.y - 78, 156, 156);
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(3.3, 3.3);
  // Boost plume while thrusting: a long outer flame, a bright inner core,
  // and a hot engine glow — thrust you can read in a still frame.
  if (ship.thrusting) {
    const flicker = 10 + Math.sin(state.time * 34) * 3;
    const boost = ridingLane ? 7 : 0;
    ctx.fillStyle = 'rgba(255, 120, 70, 0.55)';
    for (const offsetY of [-6, 6]) {
      ctx.beginPath();
      ctx.moveTo(-11, offsetY - 4.6);
      ctx.lineTo(-11 - 22 - flicker - boost, offsetY);
      ctx.lineTo(-11, offsetY + 4.6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.plume;
    for (const offsetY of [-6, 6]) {
      ctx.beginPath();
      ctx.moveTo(-11, offsetY - 3.2);
      ctx.lineTo(-11 - 14 - flicker - boost, offsetY);
      ctx.lineTo(-11, offsetY + 3.2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#fff3d6';
    for (const offsetY of [-6, 6]) {
      ctx.beginPath();
      ctx.moveTo(-11, offsetY - 1.7);
      ctx.lineTo(-11 - 7 - flicker * 0.5, offsetY);
      ctx.lineTo(-11, offsetY + 1.7);
      ctx.closePath();
      ctx.fill();
    }
    const engineGlow = ctx.createRadialGradient(-11, 0, 0.5, -11, 0, 8);
    engineGlow.addColorStop(0, 'rgba(255, 227, 179, 0.95)');
    engineGlow.addColorStop(1, 'rgba(255, 184, 107, 0)');
    ctx.fillStyle = engineGlow;
    ctx.fillRect(-19, -8, 16, 16);
    ctx.fillStyle = '#ffe3b3';
    ctx.beginPath();
    ctx.arc(-11, 0, 3.4, 0, Math.PI * 2);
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
  // The name tag parks clear of plume, trail, banner and discs: behind
  // and north of the hull by preference, forward-north when a world sits
  // astern, south when the banner owns the top strip.
  if (speed > 8) {
    const ux = ship.vx / speed;
    const uy = ship.vy / speed;
    let perpX = -uy;
    let perpY = ux;
    if (perpY > 0) { perpX = -perpX; perpY = -perpY; }
    const candidates = [
      { x: ship.x - ux * 92 + perpX * 36, y: ship.y - uy * 92 + perpY * 36 },
      { x: ship.x + ux * 30 + perpX * 60, y: ship.y + uy * 30 + perpY * 60 },
      { x: ship.x - perpX * 84 + ux * 6, y: ship.y - perpY * 84 + uy * 6 },
    ];
    const tag = candidates.find((c) => c.y >= 96 && state.sites.every((s) => Math.hypot(c.x - s.x, c.y - s.y) > 95)) || candidates[2];
    drawMapLabel(ctx, 'MOTH', tag.x, tag.y, 16, PALETTE.shipCore, 'center', 1);
  } else {
    drawMapLabel(ctx, 'MOTH', ship.x, ship.y - 56, 16, PALETTE.shipCore, 'center', 1);
  }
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
// Alpha sets the pill's rank in the chart hierarchy.
export function drawPillLabel(ctx, text, x, y, size, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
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
  ctx.restore();
}

export function drawMapLabel(ctx, text, x, y, size, color, align, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  ctx.font = 'bold ' + size + 'px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = 'rgba(3, 10, 18, 0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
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
// heading read in a still frame. Long bright trail, fast ship; stub, slow.
export function drawShipTrail(ctx, state) {
  const trail = state.trail;
  if (!trail || trail.length < 2) return;
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    const fade = i / trail.length;
    ctx.strokeStyle = 'rgba(101, 230, 224, ' + (0.14 + fade * 0.62) + ')';
    ctx.lineWidth = 1.4 + fade * 3.4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (let i = 0; i < trail.length; i += 2) {
    const fade = i / trail.length;
    ctx.fillStyle = 'rgba(190, 255, 235, ' + (0.2 + fade * 0.62) + ')';
    ctx.beginPath();
    ctx.arc(trail[i].x, trail[i].y, 1.8 + fade * 2.4, 0, Math.PI * 2);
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
      drawPillLabel(ctx, 'DELIVER', pillX, cy, 11, PALETTE.route, 0.55);
    } else if (contract.kind === 'race' && !target.recorded && !target.swallowed) {
      const pulse = 1 + 0.08 * Math.sin(state.time * 4);
      ctx.strokeStyle = 'rgba(255, 107, 114, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(target.x, target.y, (target.radius + 14) * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // East of the disc, under the scan percent: the race stakes without
      // crowding the focal pair or the southern labels.
      drawMapLabel(ctx, 'BEFORE NOISE', target.x + target.radius + 78, target.y + 58, 11.5, PALETTE.danger, 'center', 0.65);
    }
  }
}

export function renderMap(ctx, state) {
  drawMapBackdrop(ctx, state);
  drawGravityWells(ctx, state);
  drawEchoLanes(ctx, state);
  drawMineBelt(ctx, state);
  drawFuelCaches(ctx, state);
  drawHomeBeacon(ctx, state);
  drawWorlds(ctx, state);
  // Chart annotations sit on top of the worlds they annotate.
  drawLaneLabels(ctx, state);
  drawPlottedCourse(ctx, state);
  drawContractMarkers(ctx, state);
  drawDiscoveryPulse(ctx, state);
  drawDissonanceFront(ctx, state);
  drawScanEffects(ctx, state);
  drawShipTrail(ctx, state);
  drawSurveyShip(ctx, state);
  drawParticles(ctx, state);
  drawDiscoveryBanner(ctx, state);
}
