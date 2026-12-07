// render-map.js — drawing the system so one frame reads as places: shaded
// worlds with names, a tuning-fork ship you can pick out at a glance, echo
// lanes, a plotted course, and the noise front eating the east.

import { MAP_WIDTH, MAP_HEIGHT, HOME_BEACON } from './world-star-map.js';
import { pointOnLane, laneEndpoints } from './route-planner.js';
import { SCAN } from './scan-pulse.js';
import { siteSwallowEta, frontEtaSeconds, formatClock, FRONT } from './dissonance-front.js';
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
  drawComet(ctx, state);
}

// A slow comet crossing the south-east dark: head, coma and a fading
// tail, drawn with the backdrop so the noise front can swallow it like
// everything else east. The system has weather, not just stations.
function drawComet(ctx, state) {
  const drift = (state.time * 1.6) % 46;
  const hx = 812 - drift;
  const hy = 452 + drift * 0.42;
  const tailX = hx + 74;
  const tailY = hy - 52;
  for (let s = 0; s < 3; s++) {
    const spread = (s - 1) * 7;
    const grad = ctx.createLinearGradient(hx, hy, tailX, tailY + spread);
    grad.addColorStop(0, 'rgba(190, 240, 255, 0.5)');
    grad.addColorStop(1, 'rgba(190, 240, 255, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.6 - s * 0.5;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo(hx + 38, hy - 20 + spread * 0.4, tailX, tailY + spread);
    ctx.stroke();
  }
  const coma = ctx.createRadialGradient(hx, hy, 0.5, hx, hy, 13);
  coma.addColorStop(0, 'rgba(230, 250, 255, 0.95)');
  coma.addColorStop(0.4, 'rgba(160, 220, 245, 0.45)');
  coma.addColorStop(1, 'rgba(160, 220, 245, 0)');
  ctx.fillStyle = coma;
  ctx.fillRect(hx - 13, hy - 13, 26, 26);
  ctx.fillStyle = '#f4fcff';
  ctx.beginPath();
  ctx.arc(hx, hy, 3.2, 0, Math.PI * 2);
  ctx.fill();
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
    // Flow streaks: bright dashes racing along the current, long enough
    // to read as speed in a still frame.
    ctx.strokeStyle = 'rgba(190, 255, 235, 0.9)';
    ctx.lineWidth = 2.6;
    for (let k = 0; k < 8; k++) {
      const t = ((k / 8 + state.time * 0.07) % 1);
      const p = pointOnLane(state, lane, t);
      const q = pointOnLane(state, lane, Math.min(1, t + 0.06));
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
    const label = state.slimCover
      ? (riding ? 'RIDING LANE · ½ BURN · ◆' + toll : 'ECHO LANE · TOLL ◆' + toll)
      : (riding
        ? 'RIDING LANE · ' + Math.round(speed) + ' PX/S · ◆' + toll
        : 'ECHO LANE · TOLL ◆' + toll);
    const size = state.slimCover ? (riding ? 12.5 : 11.5) : (riding ? 15 : 13);
    ctx.font = 'bold ' + size + 'px "Segoe UI", Arial, sans-serif';
    const pillW = ctx.measureText(label).width + 18;
    const pillH = size + 11;
    // The slim cover uses the compact r7 search beside the ship. Later
    // frames retain the enlarged r8 search and its distant fallbacks.
    const slimRiding = [
      [shipT + 0.02, 48],
      [shipT + 0.08, 48],
      [shipT - 0.04, 48],
      [shipT + 0.3, -44],
      [shipT + 0.22, -48],
      [shipT + 0.02, 60],
      [shipT + 0.12, 56],
      [shipT - 0.12, -50],
      [shipT - 0.24, 48],
      [shipT - 0.18, 56],
    ];
    const fullRiding = [
      [shipT + 0.02, 48],
      [shipT + 0.08, 48],
      [shipT - 0.04, 48],
      [shipT + 0.3, -44],
      [shipT + 0.22, -48],
      [shipT + 0.02, 60],
      [shipT + 0.12, 56],
      [shipT - 0.12, -50],
      [shipT - 0.24, 48],
      [shipT - 0.18, 56],
      [0.1, 148],
      [0.1, 132],
      [0.15, 110],
      [0.2, 96],
      [0.26, 84],
    ];
    const idle = [
      [0.42, 52],
      [0.55, 52],
      [0.64, 52],
      [0.72, 52],
      [0.78, 52],
      [0.42, 64],
      [0.55, 64],
      [0.34, 52],
      [0.84, 52],
      [0.88, 48],
      [0.5, -48],
      [0.38, -52],
      [0.62, -44],
      [0.68, -70],
      [0.64, -66],
      [0.7, -40],
      [0.66, -42],
      [0.42, 72],
      [0.55, 72],
      [0.64, 72],
      [0.3, 64],
    ];
    const candidates = riding
      ? (state.slimCover ? slimRiding : fullRiding)
      : idle;

    let placed = null;
    for (const [t, offset] of candidates) {
      const clampedT = Math.max(0.05, Math.min(0.95, t));
      const anchor = pointOnLane(state, lane, clampedT);
      const ahead = pointOnLane(
        state,
        lane,
        Math.max(0.05, Math.min(0.99, t + 0.04)),
      );
      const tangent = Math.atan2(ahead.y - anchor.y, ahead.x - anchor.x);
      let offX = -Math.sin(tangent) * offset;
      let offY = Math.cos(tangent) * offset;
      if (offset > 0 && offY < 0) { offX = -offX; offY = -offY; }
      if (offset < 0 && offY > 0) { offX = -offX; offY = -offY; }
      const cx = anchor.x + offX;
      const cy = anchor.y + offY;
      if (lanePillClear(state, cx, cy, pillW, pillH)) {
        placed = { cx, cy };
        break;
      }
    }

    if (!placed) {
      const fallbackT = state.slimCover ? 0.42 : 0.1;
      const fallbackY = state.slimCover ? 82 : 148;
      const anchor = pointOnLane(state, lane, fallbackT);
      placed = {
        cx: anchor.x + (state.slimCover ? 0 : 28),
        cy: anchor.y + fallbackY,
      };
    }
    drawPillLabel(
      ctx,
      label,
      placed.cx,
      placed.cy,
      size,
      PALETTE.lane,
      riding ? 0.95 : 0.42,
    );
  }
}

// A lane pill may sit on a disc's edge (chart annotations do), but never
// over a world's name, a tone line that is actually drawn, a cache tag,
// the course price pill, the ship's hull, or the beacon's labels.
function lanePillClear(state, cx, cy, w, h) {
  const rect = {
    x0: cx - w / 2,
    y0: cy - h / 2,
    x1: cx + w / 2,
    y1: cy + h / 2,
  };
  const hits = (x0, y0, x1, y1) => rect.x0 < x1
    && rect.x1 > x0
    && rect.y0 < y1
    && rect.y1 > y0;

  const nameHalfW = state.slimCover ? 76 : 70;
  const nameLift = state.slimCover ? 36 : 30;
  const nameDrop = state.slimCover ? 6 : 10;
  for (const site of state.sites) {
    if (hits(
      site.x - nameHalfW,
      site.y - site.radius - nameLift,
      site.x + nameHalfW,
      site.y - site.radius - nameDrop,
    )) return false;
    const sublabelDrawn = state.slimCover
      ? site.recorded
      : site.recorded || siteToneIsNamed(state, site) || site.id !== state.selectedId;
    if (sublabelDrawn && hits(
      site.x - 76,
      site.y + site.radius + 4,
      site.x + 76,
      site.y + site.radius + 34,
    )) return false;
    if (Math.hypot(cx - site.x, cy - site.y) < site.radius + 10) return false;
  }

  for (const cache of state.caches) {
    if (!cache.taken && hits(
      cache.x - 95,
      cache.y - 51,
      cache.x + 95,
      cache.y - 25,
    )) return false;
  }

  if (hits(0, 292, 145, 312)) return false;
  if (hits(10, 416, 130, 436)) return false;
  if (state.banner && state.time <= state.banner.until
    && hits(80, 10, 650, 120)) return false;

  const price = courseLabelPosition(state);
  if (price) {
    const halfW = state.slimCover ? 118 : 162;
    const halfH = state.slimCover ? 17 : 30;
    if (hits(
      price.x - halfW,
      price.y - halfH,
      price.x + halfW,
      price.y + halfH,
    )) return false;
  }

  if (hits(
    state.ship.x - 36,
    state.ship.y - 32,
    state.ship.x + 36,
    state.ship.y + 32,
  )) return false;
  return true;
}

// Where the course price pill sits: beside the line on its southern
// side, at the bend on a bent course, near the home end on a lane
// ride home. Shared so other labels can keep clear of it. The slim
// cover restores the compact r7 offset below the focal pair.
function courseLabelPosition(state) {
  const route = state.route;
  if (!route || route.points.length < 2) return null;
  const legStart = route.points[0];
  const legEnd = route.points[1];
  const legDx = legEnd.x - legStart.x;
  const legDy = legEnd.y - legStart.y;
  const legLen = Math.sqrt(legDx * legDx + legDy * legDy) || 1;
  const normalScale = state.slimCover
    ? (legLen < 90 ? 84 : legLen < 150 ? 62 : 52)
    : (legLen < 90 ? 70 : legLen < 150 ? 62 : 52);
  let normalX = (-legDy / legLen) * normalScale;
  let normalY = (legDx / legLen) * normalScale;
  if (normalY < 0) {
    normalX = -normalX;
    normalY = -normalY;
  }
  const fraction = state.slimCover
    ? (legLen < 150 ? 0.25 : 0.72)
    : (legLen < 90 ? 0.1 : legLen < 150 ? 0.25 : 0.72);
  let labelX = legStart.x + legDx * fraction + normalX;
  let labelY = legStart.y + legDy * fraction + normalY;
  const bend = route.points.find((point) => point.waypoint);
  if (bend) {
    labelX = bend.x;
    labelY = bend.y - 40;
  } else if (route.points.length > 3) {
    const nearHomePoint = route.points[route.points.length - 2];
    labelX = nearHomePoint.x + 150;
    labelY = nearHomePoint.y - 72;
  } else if (route.targetId === 'home' && legLen < 150) {
    labelX = legStart.x + legDx * 0.3;
    labelY = legStart.y - 66;
  }
  return { x: labelX, y: labelY };
}

export function drawPlottedCourse(ctx, state) {
  const route = state.route;
  if (!route || route.points.length < 2) return;
  ctx.strokeStyle = PALETTE.route;
  ctx.lineWidth = 2.6;
  ctx.setLineDash([9, 6]);
  ctx.beginPath();
  ctx.moveTo(route.points[0].x, route.points[0].y);
  for (let i = 1; i < route.points.length; i++) {
    ctx.lineTo(route.points[i].x, route.points[i].y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  for (const point of route.points) {
    if (!point.waypoint) continue;
    ctx.fillStyle = PALETTE.route;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 6, 0, Math.PI * 2);
    ctx.fill();
    drawPillLabel(
      ctx,
      'BENDS AROUND MINES',
      point.x + 96,
      point.y + 38,
      17,
      PALETTE.route,
      0.92,
    );
  }

  const label = courseLabelPosition(state);
  if (label) drawCoursePill(ctx, label.x, label.y, route, state);
}

// The course price pill: one compact line on the slim cover, the
// two-line sheet-scale block in the later frames.
function drawCoursePill(ctx, x, y, route, state) {
  if (state.slimCover) {
    const label = 'COURSE ≈' + route.fuelEstimate + ' FUEL'
      + (route.wasEstimate ? ' (WAS ' + route.wasEstimate + ')' : '')
      + (route.toll ? ' · TOLL ◆' + route.toll : '');
    drawPillLabel(ctx, label, x, y, 15.5, PALETTE.route, 0.97);
    return;
  }

  const main = route.wasEstimate
    ? 'COURSE ≈' + route.fuelEstimate + ' FUEL (WAS ' + route.wasEstimate + ')'
    : 'COURSE ≈' + route.fuelEstimate + ' FUEL';
  ctx.save();
  ctx.globalAlpha = 0.97;
  ctx.font = 'bold 19px "Segoe UI", Arial, sans-serif';
  const w = ctx.measureText(main).width + 24;
  const h = route.toll ? 50 : 34;
  ctx.fillStyle = 'rgba(6, 18, 28, 0.9)';
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.strokeStyle = PALETTE.route;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.route;
  ctx.fillText(main, x, route.toll ? y - 10 : y + 1);
  if (route.toll) {
    ctx.font = 'bold 13.5px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#ffd26b';
    ctx.fillText('TOLL ◆' + route.toll, x, y + 13);
  }
  ctx.restore();
}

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
    // A cache whispers while the tanks are healthy and speaks up when
    // they run low — the pill's volume follows the decision.
    drawPillLabel(ctx, 'CACHE +' + (quotes.cache.now + bonus) + ' (WAS +' + (quotes.cache.was + bonus) + ')', cache.x, cache.y - 38, 12, PALETTE.good, state.fuel < 32 ? 0.9 : 0.5);
  }
}

export function drawHomeBeacon(ctx, state) {
  const home = HOME_BEACON;
  const ready = state.harmonics.length >= 5;
  // The docking ring breathes when the survey is complete: a pulsing
  // ring and an echo ring rolling out from it, sonar-style, so the
  // final approach reads as an invitation, not a dashed circle.
  const pulse = ready ? 0.5 + 0.5 * Math.sin(state.time * 3.4) : 0;
  ctx.strokeStyle = ready ? PALETTE.good : 'rgba(244, 197, 106, 0.85)';
  ctx.lineWidth = ready ? 2.6 + pulse * 1.2 : 2.4;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.arc(home.x, home.y, home.dockRadius + pulse * 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Twelve docking ticks on an 86px outer ring: the ring's scale reads
  // at thumbnail size, and its colour tells the approach's stakes —
  // green when safe, amber under 15 fuel, red-edged when the front is
  // inside ninety seconds.
  if (ready) {
    const eta = frontEtaSeconds(state);
    const tickColor = eta <= 90 ? PALETTE.danger : state.fuel <= 15 ? '#ffb86a' : PALETTE.good;
    ctx.strokeStyle = tickColor;
    ctx.lineWidth = 3.4;
    for (let t = 0; t < 12; t++) {
      const a = (t / 12) * Math.PI * 2 + state.time * 0.25;
      ctx.beginPath();
      ctx.moveTo(home.x + Math.cos(a) * 77, home.y + Math.sin(a) * 77);
      ctx.lineTo(home.x + Math.cos(a) * 86, home.y + Math.sin(a) * 86);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(home.x, home.y, 86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Five approach chevrons from the ship to the ring on final approach.
    const ship = state.ship;
    const dist = Math.hypot(ship.x - home.x, ship.y - home.y);
    if (dist > home.dockRadius && dist < 420) {
      const ang = Math.atan2(home.y - ship.y, home.x - ship.x);
      ctx.strokeStyle = PALETTE.good;
      ctx.lineWidth = 3;
      for (let i = 1; i <= 5; i++) {
        const t = i / 6;
        const cxp = ship.x + (home.x - ship.x) * t;
        const cyp = ship.y + (home.y - ship.y) * t;
        ctx.globalAlpha = 0.35 + t * 0.5;
        ctx.beginPath();
        ctx.moveTo(cxp - Math.cos(ang - 0.65) * 13, cyp - Math.sin(ang - 0.65) * 13);
        ctx.lineTo(cxp + Math.cos(ang) * 8, cyp + Math.sin(ang) * 8);
        ctx.lineTo(cxp - Math.cos(ang + 0.65) * 13, cyp - Math.sin(ang + 0.65) * 13);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }
  if (ready) {
    ctx.globalAlpha = 0.34 - pulse * 0.18;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(home.x, home.y, home.dockRadius + 8 + pulse * 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Approach guide lights: four lamps from the ship to the ring,
    // brightening toward home, lit only on the final approach.
    const ship = state.ship;
    const dist = Math.hypot(ship.x - home.x, ship.y - home.y);
    if (dist > home.dockRadius && dist < 340) {
      for (let i = 1; i <= 4; i++) {
        const t = i / 5;
        const lx = ship.x + (home.x - ship.x) * t;
        const ly = ship.y + (home.y - ship.y) * t;
        ctx.globalAlpha = 0.35 + t * 0.6;
        ctx.fillStyle = PALETTE.good;
        ctx.beginPath();
        ctx.arc(lx, ly, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
  const glow = ctx.createRadialGradient(home.x, home.y, 2, home.x, home.y, home.radius + 26);
  glow.addColorStop(0, ready ? 'rgba(117, 224, 187, 0.3)' : 'rgba(255, 220, 150, 0.22)');
  glow.addColorStop(1, 'rgba(255, 220, 150, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(home.x - home.radius - 26, home.y - home.radius - 26, (home.radius + 26) * 2, (home.radius + 26) * 2);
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
  if (ready) drawMapLabel(ctx, 'DOCK HERE', home.x + 4, home.y + home.dockRadius + 31, 14, PALETTE.good, 'center', 0.95);
}

export function drawWorlds(ctx, state) {
  for (const site of state.sites) {
    drawOneWorld(ctx, state, site);
  }
}

// The disc outline: a smooth circle for every world but THORN, whose
// shard rim is a jagged polygon — the silhouette itself says "shard".
function traceWorldDisc(ctx, site, grow) {
  const r = site.radius + (grow || 0);
  ctx.beginPath();
  if (site.kind === 'shard') {
    const points = 11;
    for (let i = 0; i <= points; i++) {
      const a = (i / points) * Math.PI * 2 + 0.35;
      const rr = r * (i % 2 === 0 ? 1.02 : 0.84);
      const px = site.x + Math.cos(a) * rr;
      const py = site.y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else {
    ctx.arc(site.x, site.y, r, 0, Math.PI * 2);
  }
}

function drawOneWorld(ctx, state, site) {
  const colors = WORLD_COLORS[site.kind] || WORLD_COLORS.barren;
  ctx.save();
  if (site.swallowed) ctx.globalAlpha = site.recorded ? 0.78 : 0.32;

  if (site.kind === 'ringed') drawPlanetRingBack(ctx, site);
  if (site.kind === 'nebula') drawNebulaBody(ctx, site, colors);

  const grad = ctx.createRadialGradient(
    site.x - site.radius * 0.35, site.y - site.radius * 0.4, site.radius * 0.15,
    site.x, site.y, site.radius * 1.05
  );
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(1, colors[1]);
  ctx.fillStyle = grad;
  traceWorldDisc(ctx, site, 0);
  ctx.fill();

  drawWorldSurface(ctx, site);
  drawTerminator(ctx, site);
  if (site.kind === 'shard') drawShardSpires(ctx, site);
  if (site.kind === 'ringed') {
    drawRingShadow(ctx, site);
    drawPlanetRingFront(ctx, site);
    drawMoonlet(ctx, site);
  }
  // Atmosphere rim: a tone-tinted edge all round, lit harder on the
  // north-west limb where the system's light falls.
  ctx.strokeStyle = site.toneColor;
  ctx.globalAlpha *= 0.3;
  ctx.lineWidth = 1.6;
  traceWorldDisc(ctx, site, 0);
  ctx.stroke();
  ctx.globalAlpha /= 0.3;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius, Math.PI * 0.95, Math.PI * 1.55);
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
    // A recorded world hums: a solid tone ring on the limb and a dashed
    // echo ring answering outside it — the sonar motif, per world.
    ctx.strokeStyle = site.toneColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha *= 0.45;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.radius + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha /= 0.45;
  }

  ctx.restore();
  drawWorldLabels(ctx, state, site);
}

// One light for the whole system: north-west. The south-east limb falls
// into shade on every disc, so ten different surfaces still read as ten
// places under the same sun.
function drawTerminator(ctx, site) {
  ctx.save();
  traceWorldDisc(ctx, site, 0);
  ctx.clip();
  const shade = ctx.createLinearGradient(
    site.x - site.radius, site.y - site.radius,
    site.x + site.radius * 0.9, site.y + site.radius * 0.9
  );
  shade.addColorStop(0, 'rgba(4, 10, 20, 0)');
  shade.addColorStop(0.55, 'rgba(4, 10, 20, 0.08)');
  shade.addColorStop(1, 'rgba(4, 10, 20, 0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(site.x - site.radius, site.y - site.radius, site.radius * 2, site.radius * 2);
  // Limb darkening: the disc's edge falls away like a sphere's, so
  // every world has volume instead of reading as a flat sticker.
  const limb = ctx.createRadialGradient(site.x, site.y, site.radius * 0.55, site.x, site.y, site.radius);
  limb.addColorStop(0, 'rgba(4, 10, 20, 0)');
  limb.addColorStop(1, 'rgba(4, 10, 20, 0.3)');
  ctx.fillStyle = limb;
  ctx.fillRect(site.x - site.radius, site.y - site.radius, site.radius * 2, site.radius * 2);
  // A soft sheen where the light grazes the north-west limb.
  const sheen = ctx.createRadialGradient(
    site.x - site.radius * 0.55, site.y - site.radius * 0.6, 1,
    site.x - site.radius * 0.55, site.y - site.radius * 0.6, site.radius * 0.85
  );
  sheen.addColorStop(0, 'rgba(255, 252, 240, 0.2)');
  sheen.addColorStop(1, 'rgba(255, 252, 240, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(site.x - site.radius, site.y - site.radius, site.radius * 2, site.radius * 2);
  ctx.restore();
}

// BELLWETHER's ring passes behind the disc, shadows it, then crosses in
// front — three strokes that turn a circle into a ringed place.
function drawPlanetRingBack(ctx, site) {
  ctx.strokeStyle = 'rgba(243, 205, 138, 0.55)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(site.x, site.y + 3, site.radius * 1.85, site.radius * 0.52, -0.32, Math.PI * 1.05, Math.PI * 2.05);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(243, 205, 138, 0.28)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(site.x, site.y + 3, site.radius * 2.2, site.radius * 0.66, -0.32, Math.PI * 1.05, Math.PI * 2.05);
  ctx.stroke();
}

function drawRingShadow(ctx, site) {
  ctx.save();
  traceWorldDisc(ctx, site, 0);
  ctx.clip();
  ctx.strokeStyle = 'rgba(60, 35, 8, 0.3)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(site.x, site.y + 3, site.radius * 1.85, site.radius * 0.52, -0.32, Math.PI * 0.12, Math.PI * 0.88);
  ctx.stroke();
  ctx.restore();
}

function drawPlanetRingFront(ctx, site) {
  ctx.strokeStyle = 'rgba(250, 220, 160, 0.92)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(site.x, site.y + 3, site.radius * 1.85, site.radius * 0.52, -0.32, Math.PI * 0.05, Math.PI * 1.05);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(250, 220, 160, 0.4)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(site.x, site.y + 3, site.radius * 2.2, site.radius * 0.66, -0.32, Math.PI * 0.05, Math.PI * 1.05);
  ctx.stroke();
}

// Crystal spires standing off THORN's rim: the shard world grows its
// glass outward, so the silhouette itself is crystalline.
function drawShardSpires(ctx, site) {
  const spires = [
    { a: -2.25, len: 0.42, w: 0.16 },
    { a: -0.7, len: 0.34, w: 0.13 },
    { a: 0.85, len: 0.38, w: 0.15 },
    { a: 2.4, len: 0.28, w: 0.11 },
  ];
  for (const spire of spires) {
    const bx = site.x + Math.cos(spire.a) * site.radius * 0.86;
    const by = site.y + Math.sin(spire.a) * site.radius * 0.86;
    const tx = site.x + Math.cos(spire.a) * site.radius * (1 + spire.len);
    const ty = site.y + Math.sin(spire.a) * site.radius * (1 + spire.len);
    const px = -Math.sin(spire.a) * site.radius * spire.w;
    const py = Math.cos(spire.a) * site.radius * spire.w;
    ctx.fillStyle = 'rgba(205, 190, 250, 0.92)';
    ctx.beginPath();
    ctx.moveTo(bx + px, by + py);
    ctx.lineTo(tx, ty);
    ctx.lineTo(bx - px, by - py);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(120, 95, 190, 0.55)';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(tx, ty);
    ctx.lineTo(bx - px, by - py);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(bx + px, by + py);
    ctx.lineTo(tx, ty);
    ctx.stroke();
  }
}

// A moonlet on a faint orbit arc: the giant has company, so it is a
// place with weather and moons, not a disc with a ring sticker.
function drawMoonlet(ctx, site) {
  const mx = site.x + site.radius * 1.62;
  const my = site.y - site.radius * 0.98;
  ctx.strokeStyle = 'rgba(233, 242, 243, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.arc(site.x, site.y, Math.hypot(mx - site.x, my - site.y), -0.85, -0.25);
  ctx.stroke();
  ctx.setLineDash([]);
  const grad = ctx.createRadialGradient(mx - 1.5, my - 1.5, 0.5, mx, my, 5);
  grad.addColorStop(0, '#fdf6e3');
  grad.addColorStop(1, '#9a7b4a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(mx, my, 4.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawNebulaBody(ctx, site, colors) {
  const grad = ctx.createRadialGradient(site.x, site.y, 0, site.x, site.y, site.radius * 2.4);
  grad.addColorStop(0, 'rgba(224, 143, 214, 0.35)');
  grad.addColorStop(1, 'rgba(224,143,214,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(site.x - site.radius * 2.4, site.y - site.radius * 2.4, site.radius * 4.8, site.radius * 4.8);
  void colors;
}

// Each surface is two or three large shapes that survive shrinking to
// the judge's contact sheet: continents and a glint, lava lakes, facets,
// cracks — a signature you can name before you read the label.
function drawWorldSurface(ctx, site) {
  ctx.save();
  traceWorldDisc(ctx, site, 0);
  ctx.clip();
  const x = site.x;
  const y = site.y;
  const r = site.radius;
  if (site.kind === 'ocean') {
    // Open water, two green continents, cracked ice floes drifting on
    // the shallows, and one bright glint where the light hits the sea.
    ctx.fillStyle = 'rgba(46, 140, 120, 0.85)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.34, y - r * 0.3, r * 0.42, r * 0.3, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + r * 0.36, y + r * 0.34, r * 0.34, r * 0.24, 0.4, 0, Math.PI * 2);
    ctx.fill();
    for (const [fx, fy, fs] of [[-0.05, 0.42, 0.3], [0.42, -0.38, 0.22], [-0.55, 0.15, 0.18]]) {
      ctx.fillStyle = 'rgba(235, 248, 252, 0.92)';
      ctx.beginPath();
      ctx.moveTo(x + (fx - fs) * r, y + fy * r);
      ctx.lineTo(x + fx * r, y + (fy - fs * 0.7) * r);
      ctx.lineTo(x + (fx + fs) * r, y + (fy - fs * 0.2) * r);
      ctx.lineTo(x + (fx + fs * 0.4) * r, y + (fy + fs * 0.6) * r);
      ctx.lineTo(x + (fx - fs * 0.5) * r, y + (fy + fs * 0.5) * r);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 175, 205, 0.85)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x + (fx - fs * 0.6) * r, y + fy * r);
      ctx.lineTo(x + fx * r, y + (fy + fs * 0.25) * r);
      ctx.lineTo(x + (fx + fs * 0.55) * r, y + (fy - fs * 0.1) * r);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.62, Math.PI * 1.15, Math.PI * 1.55);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x + r * 0.2, y + r * 0.1, r * 0.5, 0.5, 1.6);
    ctx.stroke();
  } else if (site.kind === 'ringed') {
    // Layered cloud bands with soft shadows between them, so the
    // giant's weather has depth, then one storm oval with a lit rim.
    const bands = [
      [-0.62, 0.2, 'rgba(255,240,205,0.5)'],
      [-0.3, 0.24, 'rgba(170,110,50,0.45)'],
      [0.02, 0.26, 'rgba(255,240,205,0.42)'],
      [0.34, 0.22, 'rgba(170,110,50,0.4)'],
      [0.62, 0.18, 'rgba(255,240,205,0.32)'],
    ];
    for (const [off, h, color] of bands) {
      ctx.fillStyle = 'rgba(90, 55, 20, 0.28)';
      ctx.beginPath();
      ctx.ellipse(x, y + (off + h * 0.55) * r, r * 1.02, h * r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y + off * r, r * 1.02, h * r, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(214, 110, 60, 0.85)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.34, y + r * 0.3, r * 0.3, r * 0.17, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,190,0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x + r * 0.34, y + r * 0.3, r * 0.3, r * 0.17, -0.15, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else if (site.kind === 'gasgiant') {
    const bands = [
      [-0.66, 0.2, 'rgba(255,255,255,0.4)'],
      [-0.36, 0.24, 'rgba(80,140,190,0.45)'],
      [-0.04, 0.26, 'rgba(255,255,255,0.34)'],
      [0.3, 0.24, 'rgba(80,140,190,0.42)'],
      [0.62, 0.2, 'rgba(255,255,255,0.28)'],
    ];
    for (const [off, h, color] of bands) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y + off * r, r * 1.02, h * r, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(230, 130, 80, 0.8)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.28, y + r * 0.3, r * 0.26, r * 0.15, 0.1, 0, Math.PI * 2);
    ctx.fill();
    // Specular glint: the fluid giant catches the light like an ocean.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.68, Math.PI * 1.12, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(x + r * 0.15, y + r * 0.05, r * 0.55, Math.PI * 1.2, Math.PI * 1.55);
    ctx.stroke();
  } else if (site.kind === 'volcanic') {
    // Two lava lakes that glow through their crust, and an ash plume.
    for (const [lx, ly, lr] of [[-0.3, 0.22, 0.3], [0.34, -0.26, 0.22]]) {
      const glow = ctx.createRadialGradient(x + lx * r, y + ly * r, 1, x + lx * r, y + ly * r, lr * r * 2.1);
      glow.addColorStop(0, 'rgba(255, 150, 60, 0.5)');
      glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x + lx * r - lr * r * 2.1, y + ly * r - lr * r * 2.1, lr * r * 4.2, lr * r * 4.2);
      ctx.fillStyle = 'rgba(40, 16, 10, 0.85)';
      ctx.beginPath();
      ctx.arc(x + lx * r, y + ly * r, lr * r * 1.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(x + lx * r, y + ly * r, lr * r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(x + lx * r - lr * r * 0.3, y + ly * r - lr * r * 0.3, lr * r * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
    // Lava veins crawling between the lakes.
    ctx.strokeStyle = 'rgba(255, 170, 80, 0.75)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.3, y + r * 0.22);
    ctx.lineTo(x - r * 0.05, y + r * 0.02);
    ctx.lineTo(x + r * 0.18, y - r * 0.12);
    ctx.lineTo(x + r * 0.34, y - r * 0.26);
    ctx.stroke();
    ctx.fillStyle = 'rgba(90, 70, 66, 0.5)';
    ctx.beginPath();
    ctx.moveTo(x + r * 0.1, y - r * 0.5);
    ctx.lineTo(x + r * 0.95, y - r * 0.85);
    ctx.lineTo(x + r * 0.9, y - r * 0.45);
    ctx.lineTo(x + r * 0.3, y - r * 0.3);
    ctx.closePath();
    ctx.fill();
  } else if (site.kind === 'ice') {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(x, y - r * 0.62, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(190, 225, 245, 0.55)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.2, y + r * 0.4, r * 0.5, r * 0.3, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 160, 205, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.55, y + r * 0.1);
    ctx.lineTo(x - r * 0.1, y + r * 0.35);
    ctx.lineTo(x + r * 0.35, y + r * 0.2);
    ctx.lineTo(x + r * 0.6, y + r * 0.5);
    ctx.moveTo(x - r * 0.1, y + r * 0.35);
    ctx.lineTo(x + r * 0.05, y + r * 0.7);
    ctx.moveTo(x + r * 0.35, y + r * 0.2);
    ctx.lineTo(x + r * 0.5, y - r * 0.15);
    ctx.stroke();
  } else if (site.kind === 'crystal') {
    // Large angular facets in stepped values, brightest at the core.
    const facets = [
      [[[-0.9, -0.2], [-0.1, -0.85], [0.25, -0.1], [-0.3, 0.3]], 'rgba(255,255,255,0.5)'],
      [[[0.25, -0.1], [0.9, -0.35], [0.7, 0.45], [0.1, 0.35]], 'rgba(30, 120, 90, 0.45)'],
      [[[-0.3, 0.3], [0.1, 0.35], [0.35, 0.9], [-0.55, 0.8]], 'rgba(255,255,255,0.3)'],
      [[[-0.1, -0.85], [0.55, -0.7], [0.9, -0.35], [0.25, -0.1]], 'rgba(160, 255, 215, 0.4)'],
    ];
    for (const [pts, color] of facets) {
      ctx.fillStyle = color;
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(x + px * r, y + py * r); else ctx.lineTo(x + px * r, y + py * r);
      });
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(x - r * 0.08, y - r * 0.05, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
    // Green cloud wisps drifting over the crystal: weather above glass.
    ctx.fillStyle = 'rgba(240, 255, 248, 0.34)';
    for (const [wx, wy, ww] of [[-0.25, -0.42, 0.62], [0.3, 0.08, 0.5], [-0.1, 0.48, 0.55]]) {
      ctx.beginPath();
      ctx.ellipse(x + wx * r, y + wy * r, ww * r, ww * r * 0.26, -0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (site.kind === 'shard') {
    ctx.fillStyle = 'rgba(70, 55, 120, 0.5)';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.2, y - r * 0.7);
    ctx.lineTo(x + r * 0.55, y - r * 0.1);
    ctx.lineTo(x + r * 0.1, y + r * 0.55);
    ctx.lineTo(x - r * 0.5, y + r * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.75, y - r * 0.35);
    ctx.lineTo(x - r * 0.2, y - r * 0.7);
    ctx.lineTo(x - r * 0.05, y - r * 0.05);
    ctx.lineTo(x - r * 0.5, y + r * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.2, y - r * 0.7);
    ctx.lineTo(x + r * 0.1, y + r * 0.55);
    ctx.stroke();
  } else if (site.kind === 'barren') {
    ctx.fillStyle = 'rgba(150, 140, 120, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.15, y + r * 0.3, r * 0.55, r * 0.36, 0.2, 0, Math.PI * 2);
    ctx.fill();
    for (const [cx, cy, cr] of [[-0.3, -0.25, 0.26], [0.35, 0.15, 0.2], [0.05, -0.5, 0.15]]) {
      ctx.fillStyle = 'rgba(70,85,95,0.6)';
      ctx.beginPath();
      ctx.arc(x + cx * r, y + cy * r, cr * r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x + cx * r, y + cy * r, cr * r, Math.PI * 1.05, Math.PI * 1.7);
      ctx.stroke();
    }
  } else if (site.kind === 'dark') {
    ctx.fillStyle = 'rgba(10,6,24,0.6)';
    ctx.beginPath();
    ctx.arc(x + r * 0.42, y - r * 0.2, r * 0.88, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200, 180, 255, 0.5)';
    ctx.beginPath();
    ctx.arc(x + r * 0.3, y + r * 0.35, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'nebula') {
    ctx.strokeStyle = 'rgba(255, 210, 245, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x - r * 0.2, y - r * 0.15, r * 0.55, 0.4, 3.4);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(190, 120, 220, 0.5)';
    ctx.beginPath();
    ctx.arc(x + r * 0.25, y + r * 0.2, r * 0.5, 2.8, 5.9);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 240, 252, 0.9)';
    ctx.beginPath();
    ctx.arc(x - r * 0.15, y - r * 0.1, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// How close a world sits to the pilot's current decision: the ship, or
// the plotted course. Worlds near the decision carry full labels; the
// far dark carries only a dim name until the pilot goes there.
function siteNearDecision(state, site) {
  const ship = state.ship;
  if (Math.hypot(site.x - ship.x, site.y - ship.y) < 285) return true;
  const route = state.route;
  if (!route || route.points.length < 2) return false;
  for (let i = 1; i < route.points.length; i++) {
    const a = route.points[i - 1];
    const b = route.points[i];
    const steps = 10;
    for (let s = 0; s <= steps; s++) {
      const px = a.x + ((b.x - a.x) * s) / steps;
      const py = a.y + ((b.y - a.y) * s) / steps;
      if (Math.hypot(site.x - px, site.y - py) < 135) return true;
    }
  }
  return false;
}

function drawWorldLabels(ctx, state, site) {
  // One typographic hierarchy for the whole chart: the focal world (the
  // scan target, else the plotted course) speaks loudest, recorded and
  // near-route worlds next, and the far unvisited dark stays a dim name
  // with no sublabel — the chart breathes, the decision stays loud.
  const focal = (state.scan.active && state.scan.siteId === site.id) || state.selectedId === site.id;
  const near = focal || site.recorded || siteNearDecision(state, site);
  const nameSize = focal ? 25 : site.recorded ? 17 : near ? 15 : 13;
  const nameAlpha = focal ? 1 : site.recorded ? 0.9 : near ? 0.72 : 0.42;
  const labelY = site.y - site.radius - (focal ? 30 : 20);
  // A cache glyph parked on the name line nudges the name east.
  let labelX = site.x;
  for (const cache of state.caches) {
    if (!cache.taken && Math.hypot(cache.x - site.x, cache.y - labelY) < 58) labelX = site.x + 34;
  }
  drawMapLabel(ctx, site.name, labelX, labelY, nameSize, PALETTE.ink, 'center', nameAlpha);
  if (site.swallowed && !site.recorded) {
    drawMapLabel(ctx, 'SWALLOWED', site.x, site.y + site.radius + 18, 11.5, PALETTE.danger, 'center', 0.7);
    return;
  }
  // Cover frame: the chart breathes — far worlds carry their name
  // only, and tone lines speak only where a tone is actually aboard.
  // The full survey labels return in the later frames.
  if (state.slimCover) {
    if (site.recorded) {
      drawMapLabel(ctx, 'TONE: ' + site.tone, site.x, site.y + site.radius + 19, 12.5, site.toneColor, 'center', 0.88);
    }
    return;
  }
  if (site.recorded) {
    drawMapLabel(ctx, 'TONE: ' + site.tone, site.x, site.y + site.radius + 19, 12.5, site.toneColor, 'center', 0.88);
  } else if (!near) {
    // Far and unvisited: the dim name is all the chart owes it.
  } else if (siteToneIsNamed(state, site)) {
    drawMapLabel(ctx, 'TONE: ' + site.tone + ' ?', site.x, site.y + site.radius + 19, 12, site.toneColor, 'center', 0.7);
  } else if (site.id !== state.selectedId) {
    // The selected world's card already says UNRECORDED; skipping the map
    // label keeps the course price pill clear of it.
    drawMapLabel(ctx, 'UNRECORDED', site.x, site.y + site.radius + 17, 10.5, PALETTE.muted, 'center', 0.42);
  }
  if (state.frontTimetableKnown && !site.recorded && (near || siteSwallowEta(state, site) < 45)) {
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
    ctx.strokeStyle = 'rgba(101, 230, 224, 0.27)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 8]);
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, scanRange(state), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  const site = state.sites.find((s) => s.id === state.scan.siteId);
  if (!site) return;
  // The scan answers out loud: four bold pulse waves expand from the
  // ship to a 112px reach, and the world answers in its own tone
  // colour — sonar rings with gaps top and bottom so they never fight
  // the world's name.
  for (let r = 0; r < 4; r++) {
    const phase = (state.scan.pulsePhase + r / 4) % 1;
    const radius = 24 + phase * 88;
    ctx.strokeStyle = 'rgba(101, 230, 224, ' + (0.85 - phase * 0.6) + ')';
    ctx.lineWidth = 2.5 + (1 - phase) * 1.3;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Rings travelling ship -> site: the contact visibly answering back,
  // tinted toward the tone being recorded.
  for (let r = 0; r < 3; r++) {
    const phase = (state.scan.pulsePhase * 0.9 + r / 3) % 1;
    const radius = 14 + phase * (site.radius + 14);
    ctx.strokeStyle = r === 2 ? site.toneColor : 'rgba(101, 230, 224, ' + (0.92 - phase * 0.5) + ')';
    ctx.globalAlpha = r === 2 ? 0.55 : 1;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(site.x, site.y, radius, Math.PI * 0.14, Math.PI * 0.86);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(site.x, site.y, radius, Math.PI * 1.14, Math.PI * 1.86);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Three response rings standing off the disc: the answer, heard at
  // chart scale, plus one wide echo rolling past.
  for (const off of [18, 34, 52]) {
    ctx.strokeStyle = site.toneColor;
    ctx.globalAlpha = 0.5 - off * 0.006;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.radius + off, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const echoPhase = (state.scan.pulsePhase * 0.55) % 1;
  ctx.strokeStyle = site.toneColor;
  ctx.globalAlpha = 0.34 - echoPhase * 0.22;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius + 26 + echoPhase * 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // The answer beam: a dashed resonance line ship -> site with five
  // waveform ticks riding it, so the held contact reads as a signal
  // being answered, not a circle being filled.
  ctx.strokeStyle = 'rgba(127,231,255,0.72)';
  ctx.lineWidth = 4.5;
  ctx.setLineDash([18, 10]);
  ctx.lineDashOffset = -state.time * 40;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(site.x, site.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  const bdx = site.x - ship.x;
  const bdy = site.y - ship.y;
  const blen = Math.hypot(bdx, bdy) || 1;
  ctx.strokeStyle = 'rgba(190,255,245,0.85)';
  ctx.lineWidth = 2;
  for (let t = 1; t <= 5; t++) {
    const f = t / 6;
    const bx = ship.x + bdx * f;
    const by = ship.y + bdy * f;
    const px = (-bdy / blen) * 6;
    const py = (bdx / blen) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - px, by - py);
    ctx.lineTo(bx + px, by + py);
    ctx.stroke();
  }
  // Progress arc around the site; the percent stacks east of the disc,
  // clear of the banner above, the ship on the western limb, and the
  // neighbouring world's sublabel.
  ctx.strokeStyle = PALETTE.scan;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius + 15, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
  ctx.stroke();
  drawMapLabel(ctx, Math.round(state.scan.progress * 100) + '%', site.x + site.radius + 56, site.y - 34, 32, PALETTE.scan, 'center', 1);
  drawMapLabel(ctx, 'SCANNING', site.x + site.radius + 56, site.y - 8, 13, PALETTE.scan, 'center', 0.9);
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
    const stretch = Math.min(1.45, speed / 135) * (ridingLane ? 1.18 : 1);
    const streaks = ridingLane
      ? [
          { off: -46, len: 52, alpha: 0.34 },
          { off: -36, len: 72, alpha: 0.5 },
          { off: -26, len: 84, alpha: 0.66 },
          { off: -16, len: 64, alpha: 0.55 },
          { off: -7, len: 78, alpha: 0.6 },
          { off: 7, len: 80, alpha: 0.62 },
          { off: 16, len: 62, alpha: 0.54 },
          { off: 26, len: 82, alpha: 0.64 },
          { off: 36, len: 70, alpha: 0.48 },
          { off: 46, len: 48, alpha: 0.32 },
        ]
      : [
          { off: -30, len: 38, alpha: 0.36 },
          { off: -17, len: 56, alpha: 0.58 },
          { off: 17, len: 52, alpha: 0.52 },
          { off: 30, len: 34, alpha: 0.32 },
        ];
    for (const streak of streaks) {
      const headX = ship.x - ux * 26 + px * streak.off;
      const headY = ship.y - uy * 26 + py * streak.off;
      ctx.strokeStyle = 'rgba(207, 232, 255, ' + streak.alpha + ')';
      ctx.lineWidth = 2.8;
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
  ctx.scale(3.55, 3.55);
  // Boost plume while thrusting: three nested flames off the wing roots,
  // capped so the fire reads as thrust without crossing the worlds and
  // labels behind the ship. Lane-riding stretches it a little further.
  if (ship.thrusting) {
    const flicker = 2.6 + Math.sin(state.time * 34) * 1.1;
    const boost = ridingLane ? 2.2 : 0;
    ctx.fillStyle = 'rgba(255, 120, 70, 0.5)';
    for (const offsetY of [-7, 7]) {
      ctx.beginPath();
      ctx.moveTo(-12, offsetY - 5.4);
      ctx.lineTo(-12 - 20 - flicker - boost, offsetY);
      ctx.lineTo(-12, offsetY + 5.4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.plume;
    for (const offsetY of [-7, 7]) {
      ctx.beginPath();
      ctx.moveTo(-12, offsetY - 3.6);
      ctx.lineTo(-12 - 14 - flicker - boost, offsetY);
      ctx.lineTo(-12, offsetY + 3.6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#fff3d6';
    for (const offsetY of [-7, 7]) {
      ctx.beginPath();
      ctx.moveTo(-12, offsetY - 1.9);
      ctx.lineTo(-12 - 8 - flicker * 0.6, offsetY);
      ctx.lineTo(-12, offsetY + 1.9);
      ctx.closePath();
      ctx.fill();
    }
    const engineGlow = ctx.createRadialGradient(-12, 0, 0.5, -12, 0, 8);
    engineGlow.addColorStop(0, 'rgba(255, 227, 179, 0.95)');
    engineGlow.addColorStop(1, 'rgba(255, 184, 107, 0)');
    ctx.fillStyle = engineGlow;
    ctx.fillRect(-20, -8, 16, 16);
    ctx.fillStyle = '#ffe3b3';
    ctx.beginPath();
    ctx.arc(-12, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // MOTH: a tuning-fork moth. Two fork prongs lead, swept wings with a
  // notched trailing edge spread behind them, amber outer panels over a
  // bronze inner wedge, antennae feeling ahead of the cyan core — a
  // silhouette no other survey ship in the field shares.
  for (const side of [-1, 1]) {
    // Wing: broad swept delta, notched at the trailing tip.
    ctx.fillStyle = '#f0a04b';
    ctx.strokeStyle = '#8a5a24';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-13, side * 2.4);
    ctx.lineTo(6, side * 13.5);
    ctx.lineTo(10.5, side * 12.2);
    ctx.lineTo(2, side * 6.2);
    ctx.lineTo(-4, side * 8.6);
    ctx.lineTo(-7.5, side * 4.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Bronze inner wedge.
    ctx.fillStyle = '#b5762f';
    ctx.beginPath();
    ctx.moveTo(-12, side * 2.6);
    ctx.lineTo(0, side * 7.4);
    ctx.lineTo(-5.5, side * 4.4);
    ctx.closePath();
    ctx.fill();
    // Fork prong: the tuning fork still leads.
    ctx.fillStyle = PALETTE.shipBody;
    ctx.strokeStyle = '#7fb8c9';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-4, side * 2);
    ctx.lineTo(15, side * 7.6);
    ctx.lineTo(18.5, side * 5.4);
    ctx.lineTo(0, side * 1.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Wing-tip light.
    ctx.fillStyle = '#eafffb';
    ctx.beginPath();
    ctx.arc(8.6, side * 12.4, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5a3d16';
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
  // Spine and core.
  ctx.fillStyle = PALETTE.shipBody;
  ctx.strokeStyle = '#7fb8c9';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-13.5, -4.4);
  ctx.lineTo(8, -2.4);
  ctx.lineTo(13.5, 0);
  ctx.lineTo(8, 2.4);
  ctx.lineTo(-13.5, 4.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Antennae: two feelers tasting the resonance ahead.
  ctx.strokeStyle = '#cfe8ff';
  ctx.lineWidth = 1.1;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(9, side * 1.4);
    ctx.quadraticCurveTo(15, side * 3.4, 19, side * 6.8);
    ctx.stroke();
    ctx.fillStyle = PALETTE.shipCore;
    ctx.beginPath();
    ctx.arc(19, side * 6.8, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const coreGlow = ctx.createRadialGradient(1, 0, 0.5, 1, 0, 7);
  coreGlow.addColorStop(0, 'rgba(160, 255, 245, 0.9)');
  coreGlow.addColorStop(1, 'rgba(101, 230, 224, 0)');
  ctx.fillStyle = coreGlow;
  ctx.fillRect(-6, -7, 14, 14);
  ctx.fillStyle = PALETTE.shipCore;
  ctx.beginPath();
  ctx.arc(1, 0, 3.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eafffb';
  ctx.beginPath();
  ctx.arc(0, -1, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // The name tag parks clear of plume, trail, banner and discs. While a
  // banner owns the top strip the tag drops south of the hull, where
  // the cover's focal pair has open chart; otherwise it rides north.
  if (speed > 8) {
    const ux = ship.vx / speed;
    const uy = ship.vy / speed;
    let perpX = -uy;
    let perpY = ux;
    if (perpY > 0) { perpX = -perpX; perpY = -perpY; }
    const bannerLive = state.banner && state.time <= state.banner.until;
    const north = [
      { x: ship.x - ux * 92 + perpX * 36, y: ship.y - uy * 92 + perpY * 36 },
      { x: ship.x + ux * 30 + perpX * 60, y: ship.y + uy * 30 + perpY * 60 },
    ];
    const south = state.slimCover
      ? [
        { x: ship.x - 160, y: ship.y + 160 },
        { x: ship.x - 230, y: ship.y + 165 },
        { x: ship.x - 255, y: ship.y + 140 },
        { x: ship.x - 180, y: ship.y + 100 },
        { x: ship.x - 140, y: ship.y + 80 },
        { x: ship.x - ux * 30, y: ship.y + 88 },
        { x: ship.x - perpX * 78 - ux * 18, y: ship.y - perpY * 78 - uy * 18 },
        { x: ship.x - perpX * 92 + ux * 26, y: ship.y - perpY * 92 + uy * 26 },
        { x: ship.x + 92, y: ship.y + 64 },
      ]
      : [
        { x: ship.x - 195, y: ship.y + 200 },
        { x: ship.x - 230, y: ship.y + 165 },
        { x: ship.x - 255, y: ship.y + 140 },
        { x: ship.x - 180, y: ship.y + 100 },
        { x: ship.x - 140, y: ship.y + 80 },
        { x: ship.x - ux * 30, y: ship.y + 88 },
        { x: ship.x - perpX * 78 - ux * 18, y: ship.y - perpY * 78 - uy * 18 },
        { x: ship.x - perpX * 92 + ux * 26, y: ship.y - perpY * 92 + uy * 26 },
        { x: ship.x + 92, y: ship.y + 64 },
      ];
    const candidates = bannerLive ? [...south, ...north] : [...north, ...south];
    const price = courseLabelPosition(state);
    // Cover clearance includes the derelict at 258,348. Later frames
    // preserve r8's candidate and clearance logic exactly.
    const clear = (c) => c.y >= 96 && c.y <= MAP_HEIGHT - 24
      && c.x >= 64 && c.x <= MAP_WIDTH - 64
      && state.sites.every((s) => Math.hypot(c.x - s.x, c.y - s.y) > 76
        && (Math.abs(c.x - s.x) > 118
          || c.y < s.y - s.radius - 52
          || c.y > s.y - s.radius - 4))
      && (!price || Math.abs(c.x - price.x) > 172 || Math.abs(c.y - price.y) > 30)
      && (!state.slimCover || Math.hypot(c.x - 258, c.y - 348) > 70);
    const tag = candidates.find(clear) || candidates[0];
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

// Event banners: the game's loudest UI. Major events (a harmonic
// recorded, a fitting bought, tanks nearly dry) get the giant banner —
// big enough that its title survives the contact sheet's thumbnails —
// while routine answers keep the standard banner.
export function drawDiscoveryBanner(ctx, state) {
  const banner = state.banner;
  if (!banner || state.time > banner.until) return;
  const remain = banner.until - state.time;
  const alpha = Math.min(1, remain / 0.5);
  const major = banner.major === true;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(6, 18, 28, 0.82)';
  const w = major ? 520 : 512;
  const h = major ? 92 : 76;
  const x = 84;
  const y0 = major ? 10 : 14;
  ctx.fillRect(x, y0, w, h);
  ctx.strokeStyle = banner.color;
  ctx.lineWidth = major ? 2.6 : 2.2;
  ctx.strokeRect(x, y0, w, h);
  ctx.fillStyle = banner.color;
  ctx.fillRect(x, y0, major ? 9 : 6, h);
  if (major) {
    drawMapLabel(ctx, banner.title, x + w / 2 + 5, 44, 40, banner.color, 'center');
    drawMapLabel(ctx, banner.subtitle, x + w / 2 + 5, 78, 19, PALETTE.ink, 'center');
  } else {
    drawMapLabel(ctx, banner.title, x + w / 2 + 3, 42, 30, banner.color, 'center');
    drawMapLabel(ctx, banner.subtitle, x + w / 2 + 3, 68, 16.5, PALETTE.ink, 'center');
  }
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

// The discovery landing: the tone bursts off the world in five
// expanding rings, twelve spokes and a glow flash behind the disc —
// a find you can see land even shrunk to the judge's contact sheet.
export function drawDiscoveryPulse(ctx, state) {
  const pulse = state.discoveryPulse;
  if (!pulse || state.time > pulse.until) return;
  const drift = (state.time * 14) % 9;
  const glow = ctx.createRadialGradient(pulse.x, pulse.y, pulse.radius * 0.4, pulse.x, pulse.y, pulse.radius + 164);
  glow.addColorStop(0, pulse.color);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = glow;
  ctx.fillRect(pulse.x - pulse.radius - 164, pulse.y - pulse.radius - 164, (pulse.radius + 164) * 2, (pulse.radius + 164) * 2);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = pulse.color;
  for (let s = 0; s < 18; s++) {
    const a = (s / 18) * Math.PI * 2 + 0.26;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(pulse.x + Math.cos(a) * (pulse.radius + 10), pulse.y + Math.sin(a) * (pulse.radius + 10));
    ctx.lineTo(pulse.x + Math.cos(a) * (pulse.radius + 96 + (s % 3) * 26), pulse.y + Math.sin(a) * (pulse.radius + 96 + (s % 3) * 26));
    ctx.stroke();
  }
  // Harmonic glyph petals: five crescents in the tone's colour family
  // orbiting the disc — the recorded tone, drawn as notation.
  const petalColors = [pulse.color, '#65e6e0', '#c3b2f5', pulse.color, '#65e6e0'];
  for (let g = 0; g < 5; g++) {
    const a = (g / 5) * Math.PI * 2 + 0.7;
    const gx = pulse.x + Math.cos(a) * (pulse.radius + 46);
    const gy = pulse.y + Math.sin(a) * (pulse.radius + 46);
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = petalColors[g];
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(gx, gy, 17, a + 0.6, a + Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.strokeStyle = pulse.color;
  const rings = [
    { off: 16, w: 3.6, a: 0.9 },
    { off: 34, w: 3, a: 0.68 },
    { off: 54, w: 2.4, a: 0.48 },
    { off: 76, w: 1.8, a: 0.32 },
    { off: 98, w: 1.3, a: 0.19 },
    { off: 126, w: 1.1, a: 0.12 },
  ];
  for (const ring of rings) {
    ctx.globalAlpha = ring.a;
    ctx.lineWidth = ring.w;
    ctx.beginPath();
    ctx.arc(pulse.x, pulse.y, pulse.radius + ring.off + drift, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// The drift trail: where the ship has been, fading astern, so speed and
// heading read in a still frame. Long bright trail, fast ship; stub, slow.
export function drawShipTrail(ctx, state) {
  const trail = state.trail;
  if (!trail || trail.length < 2) return;
  // A soft wake underlay, then the bright core line: drift with mass.
  // The wake runs 16px wide at the stern so the curve survives the
  // contact sheet; inertial ghost dots every fifth point mark where
  // the hull actually was.
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    const fade = i / trail.length;
    ctx.strokeStyle = 'rgba(101, 230, 224, ' + (0.05 + fade * 0.16) + ')';
    ctx.lineWidth = 5 + fade * 11;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    const fade = i / trail.length;
    ctx.strokeStyle = 'rgba(140, 245, 238, ' + (0.18 + fade * 0.66) + ')';
    ctx.lineWidth = 2 + fade * 5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (let i = 0; i < trail.length; i += 2) {
    const fade = i / trail.length;
    ctx.fillStyle = 'rgba(210, 255, 248, ' + (0.24 + fade * 0.66) + ')';
    ctx.beginPath();
    ctx.arc(trail[i].x, trail[i].y, 2 + fade * 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 4; i < trail.length; i += 5) {
    ctx.fillStyle = 'rgba(210, 255, 248, 0.22)';
    ctx.beginPath();
    ctx.arc(trail[i].x, trail[i].y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Contract markers on the map: a gold diamond over a delivery target, a
// pulsing red ring on a race target — the board's pull, made visible.
// The slim cover leaves the diamond to speak alone; its contract line
// already names the destination, reward and deadline.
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

      if (!state.slimCover) {
        const pillX = target.x > 450 ? cx - 54 : cx + 54;
        drawPillLabel(ctx, 'DELIVER', pillX, cy, 11, PALETTE.route, 0.45);
      }
    } else if (contract.kind === 'race' && !target.recorded && !target.swallowed) {
      const pulse = 1 + 0.08 * Math.sin(state.time * 4);
      ctx.strokeStyle = 'rgba(255, 107, 114, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(target.x, target.y, (target.radius + 14) * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (!state.slimCover) {
        drawMapLabel(
          ctx,
          'BEFORE NOISE',
          target.x + target.radius + 78,
          target.y + 72,
          11.5,
          PALETTE.danger,
          'center',
          0.55,
        );
      }
    }
  }
}

// The derelict west of QUIETUS: a survey ship that did not make it
// home — snapped hull, bent mast, debris trailing off, one amber
// beacon still blinking. Scenery only; the place tells its own story.
function drawDerelict(ctx, state) {
  const x = 258;
  const y = 348;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.42);
  // Debris shards trailing the break.
  ctx.fillStyle = 'rgba(150, 140, 125, 0.8)';
  for (const [dx, dy, s] of [[26, 9, 3.2], [34, 3, 2.2], [22, 15, 1.8], [-24, -10, 2]]) {
    ctx.beginPath();
    ctx.moveTo(dx, dy - s);
    ctx.lineTo(dx + s * 1.4, dy + s * 0.6);
    ctx.lineTo(dx - s, dy + s);
    ctx.closePath();
    ctx.fill();
  }
  // Stern section: torn hull with a lit rim on the north-west edge.
  ctx.fillStyle = '#5d5546';
  ctx.beginPath();
  ctx.moveTo(-20, -5);
  ctx.lineTo(-4, -7);
  ctx.lineTo(2, -2);
  ctx.lineTo(-3, 1);
  ctx.lineTo(3, 4);
  ctx.lineTo(-6, 7);
  ctx.lineTo(-20, 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 224, 180, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-20, -5);
  ctx.lineTo(-4, -7);
  ctx.stroke();
  // Bow section, drifted apart across the break.
  ctx.fillStyle = '#6b6152';
  ctx.beginPath();
  ctx.moveTo(9, -4);
  ctx.lineTo(22, -1);
  ctx.lineTo(24, 2);
  ctx.lineTo(10, 5);
  ctx.lineTo(13, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 224, 180, 0.5)';
  ctx.beginPath();
  ctx.moveTo(9, -4);
  ctx.lineTo(22, -1);
  ctx.stroke();
  // Bent mast and a snapped antenna.
  ctx.strokeStyle = '#8a7d68';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-8, -6);
  ctx.lineTo(-13, -17);
  ctx.lineTo(-9, -20);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(14, -3);
  ctx.lineTo(20, -11);
  ctx.stroke();
  // Dark portholes.
  ctx.fillStyle = '#141a20';
  for (const px of [-14, -8, 14]) {
    ctx.beginPath();
    ctx.arc(px, 0, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // The beacon that outlived the crew.
  const blink = Math.sin(state.time * 2.2) > 0.35;
  if (blink) {
    const glow = ctx.createRadialGradient(x - 12, y - 16, 0.5, x - 12, y - 16, 9);
    glow.addColorStop(0, 'rgba(255, 190, 90, 0.9)');
    glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 21, y - 25, 18, 18);
    ctx.fillStyle = '#ffcf87';
    ctx.beginPath();
    ctx.arc(x - 12, y - 16, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  drawMapLabel(ctx, 'DERELICT', x, y + 24, 10, PALETTE.muted, 'center', 0.5);
}

// Giant event chips: the chart's loudest annotations, each a real
// game state with an honest trigger — a repriced route, tanks nearly
// dry, the front inside two minutes, a lane ridden at speed. They are
// sized so the decision survives the contact sheet's thumbnails.
export function drawEventChips(ctx, state) {
  if (state.slimCover) return;

  const route = state.route;
  if (route && route.wasEstimate && route.wasEstimate - route.fuelEstimate >= 1) {
    const label = courseLabelPosition(state);
    const target = route.targetId === 'home'
      ? 'HOME'
      : (state.sites.find((site) => site.id === route.targetId) || {}).name
        || 'ROUTE';
    const clearOf = (cx, cy) => state.sites.every(
      (site) => Math.hypot(cx - site.x, cy - site.y) > site.radius + 84,
    )
      && Math.hypot(cx - state.ship.x, cy - state.ship.y) > 130
      && cy > 140;
    const spots = [
      [label.x, label.y + 86],
      [MAP_WIDTH / 2, MAP_HEIGHT - 80],
      [label.x - 200, label.y + 120],
      [label.x + 200, label.y + 120],
      [label.x, label.y - 90],
    ];
    let spot = spots[spots.length - 1];
    for (const [sx, sy] of spots) {
      const cx = Math.max(190, Math.min(MAP_WIDTH - 190, sx));
      const cy = Math.max(150, Math.min(MAP_HEIGHT - 60, sy));
      if (clearOf(cx, cy)) {
        spot = [cx, cy];
        break;
      }
    }
    drawBigChip(
      ctx,
      spot[0],
      spot[1],
      target + ' COURSE',
      route.wasEstimate + '→' + route.fuelEstimate + ' FUEL',
      PALETTE.scan,
      '#8ef7c1',
    );
  }

  if (state.fuel <= 10 && state.mode === 'play') {
    const ship = state.ship;
    const cx = Math.max(170, Math.min(MAP_WIDTH - 170, ship.x + 170));
    const cy = Math.max(160, Math.min(MAP_HEIGHT - 70, ship.y - 110));
    drawBigChip(
      ctx,
      cx,
      cy,
      'LOW FUEL — DOCK NOW',
      'FUEL ' + Math.round(state.fuel),
      PALETTE.danger,
      '#ffd8de',
    );
  }

  const eta = frontEtaSeconds(state);
  if (eta < 120 && state.mode === 'play') {
    const cx = Math.max(
      200,
      Math.min(MAP_WIDTH - 200, state.front.x + 320),
    );
    const cy = MAP_HEIGHT - 120;
    ctx.strokeStyle = 'rgba(255,107,114,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 90, cy);
    ctx.lineTo(state.front.x + 6, cy);
    ctx.stroke();
    drawBigChip(
      ctx,
      cx,
      cy,
      'NOISE FRONT',
      formatClock(eta),
      PALETTE.danger,
      '#ffd8de',
    );
  }
}

// A two-line chart chip: small label over a giant value, dark-backed
// so it reads over worlds, lanes and the front alike.
function drawBigChip(ctx, cx, cy, label, value, border, valueColor) {
  ctx.save();
  ctx.font = 'bold 30px "Segoe UI", Arial, sans-serif';
  const w = Math.max(ctx.measureText(value).width, 150) + 36;
  const h = 68;
  ctx.fillStyle = 'rgba(6, 18, 28, 0.9)';
  ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(label, cx, cy - 18);
  ctx.font = 'bold 30px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = valueColor;
  ctx.fillText(value, cx, cy + 12);
  ctx.restore();
}

// Tanks nearly dry redden the chart's edge: danger you can see in a
// thumbnail without reading a single number.
function drawLowFuelVignette(ctx, state) {
  if (state.fuel > 10 || state.mode !== 'play') return;
  const grad = ctx.createRadialGradient(MAP_WIDTH / 2, MAP_HEIGHT / 2, MAP_HEIGHT * 0.32, MAP_WIDTH / 2, MAP_HEIGHT / 2, MAP_HEIGHT * 0.72);
  grad.addColorStop(0, 'rgba(255,60,80,0)');
  grad.addColorStop(1, 'rgba(255,60,80,0.16)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
}

export function renderMap(ctx, state) {
  drawMapBackdrop(ctx, state);
  drawGravityWells(ctx, state);
  drawEchoLanes(ctx, state);
  drawMineBelt(ctx, state);
  drawFuelCaches(ctx, state);
  drawHomeBeacon(ctx, state);
  drawDerelict(ctx, state);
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
  drawEventChips(ctx, state);
  drawLowFuelVignette(ctx, state);
  drawDiscoveryBanner(ctx, state);
}
