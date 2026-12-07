// render-lanes.js — movement priced on the chart: echo lanes with their
// flow streaks and toll tags, and the plotted course with its fuel pill.

import { PALETTE } from './render-palette.js';
import { drawPillLabel } from './render-labels.js';
import { pointOnLane, laneEndpoints } from './route-planner.js';
import { marketQuotes } from './market.js';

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
      ? [[shipT + 0.10, 56], [shipT + 0.16, 66], [shipT + 0.04, 68], [shipT + 0.02, 48], [shipT + 0.08, 48], [shipT - 0.04, 48], [shipT + 0.02, 60], [shipT + 0.12, 74]]
      : [[0.42, 52], [0.55, 52], [0.64, 52], [0.72, 52], [0.78, 52], [0.80, 54], [0.86, 58], [0.42, 64], [0.55, 64], [0.34, 52]];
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
      // Last resort still honours clearance: walk south until a berth fits.
      for (const [t, offset] of [[0.5, 72], [0.58, 80], [0.5, 92], [0.42, 88]]) {
        const anchor = pointOnLane(state, lane, t);
        if (lanePillClear(state, anchor.x, anchor.y + offset, pillW, pillH)) {
          placed = { cx: anchor.x, cy: anchor.y + offset };
          break;
        }
      }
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

// A lane pill may sit on a disc's edge (chart annotations do), but never
// over a world's name, tone line, cache tag, the beacon's labels, or
// the ship's hull ellipse (wings and plume included).
function lanePillClear(state, cx, cy, w, h) {
  const shipDx = (cx - state.ship.x) / 86;
  const shipDy = (cy - state.ship.y) / 64;
  if (shipDx * shipDx + shipDy * shipDy < 1) return false;
  const rect = { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
  const hits = (x0, y0, x1, y1) => rect.x0 < x1 && rect.x1 > x0 && rect.y0 < y1 && rect.y1 > y0;
  for (const site of state.sites) {
    if (hits(site.x - 76, site.y - site.radius - 36, site.x + 76, site.y - site.radius - 6)) return false;
    if (hits(site.x - 58, site.y + site.radius + 4, site.x + 58, site.y + site.radius + 34)) return false;
    if (Math.hypot(cx - site.x, cy - site.y) < site.radius + 10) return false;
  }
  for (const cache of state.caches) {
    if (!cache.taken && hits(cache.x - 95, cache.y - 48, cache.x + 95, cache.y - 20)) return false;
  }
  if (hits(0, 292, 145, 312)) return false;
  if (hits(10, 416, 130, 436)) return false;
  // A live banner owns the top strip; no pill slides under it.
  if (state.banner && state.time <= state.banner.until && hits(84, 10, 556, 86)) return false;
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
  // During an active scan on this course's destination, the price pill
  // parks south-east of the disc — clear of the scan percent, the lane
  // pill by the ship, and the focal name. Both prices stay readable.
  if (state.scan.active && route.targetId === state.scan.siteId) {
    const end = route.points[route.points.length - 1];
    labelX = end.x + 98;
    labelY = end.y + 68;
  }
  const tollText = route.toll ? ' · TOLL ◆' + route.toll : '';
  const priceText = (route.wasEstimate
    ? 'COURSE ≈' + route.fuelEstimate + ' FUEL (WAS ' + route.wasEstimate + ')'
    : 'COURSE ≈' + route.fuelEstimate + ' FUEL') + tollText;
  drawPillLabel(ctx, priceText, labelX, labelY, 15.5, PALETTE.route, 0.96);
}
