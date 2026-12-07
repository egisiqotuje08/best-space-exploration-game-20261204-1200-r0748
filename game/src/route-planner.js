// route-planner.js — priced courses across the chart.
//
// Every course is priced before it is flown: 0.034 fuel per pixel of
// open space, discounted to 0.55 of that while the course rides an
// open echo lane the pilot can afford the toll for, and discounted
// again by the Cantus Drive. An unpaid toll buys no discount — the
// planner prices the broke pilot's ride at full burn, honestly. Once
// Bellwether charts the mine belt, courses whose direct line crosses
// the belt bend around it through a waypoint, and the bend is priced
// into the estimate like any other leg.

import { HOME_BEACON, distanceBetween, findSiteById } from './world-star-map.js';
import { laneToll } from './market.js';
import { driveFuelFactor } from './upgrades.js';

const FUEL_PER_PX = 0.034;
const LANE_FACTOR = 0.55;
const LANE_REACH = 26;
const TOLL_REACH = 30;
const BEND_REACH = 46;
const BEND_CLEARANCE = 56;
const LANE_SAMPLES = 40;

// ------------------------------------------------------------- lane geometry

function anchorPoint(state, anchorId) {
  if (anchorId === 'home') return { x: HOME_BEACON.x, y: HOME_BEACON.y };
  const site = findSiteById(state.sites, anchorId);
  return site ? { x: site.x, y: site.y } : { x: HOME_BEACON.x, y: HOME_BEACON.y };
}

// A lane's two anchors and its quadratic control point: the chord
// midpoint pushed sideways by the lane's bow.
export function laneEndpoints(state, lane) {
  const from = anchorPoint(state, lane.fromId);
  const to = anchorPoint(state, lane.toId);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const perpX = -dy / len;
  const perpY = dx / len;
  const control = {
    x: (from.x + to.x) / 2 + perpX * lane.bow,
    y: (from.y + to.y) / 2 + perpY * lane.bow,
  };
  return { from, to, control };
}

export function pointOnLane(state, lane, t) {
  const { from, to, control } = laneEndpoints(state, lane);
  const u = 1 - t;
  return {
    x: u * u * from.x + 2 * u * t * control.x + t * t * to.x,
    y: u * u * from.y + 2 * u * t * control.y + t * t * to.y,
  };
}

// Distance to the nearest open lane current, sampled along each curve.
// Infinity when no lane is open — the discount simply does not exist.
export function distanceToNearestLane(state, x, y) {
  let best = Infinity;
  for (const lane of state.lanes) {
    if (!lane.open) continue;
    for (let i = 0; i <= LANE_SAMPLES; i++) {
      const point = pointOnLane(state, lane, i / LANE_SAMPLES);
      const dist = distanceBetween(x, y, point.x, point.y);
      if (dist < best) best = dist;
    }
  }
  return best;
}

// ------------------------------------------------------------------- pricing

function segmentFuel(state, a, b) {
  const len = distanceBetween(a.x, a.y, b.x, b.y);
  if (len < 0.01) return 0;
  const steps = Math.max(1, Math.ceil(len / 6));
  const stepLen = len / steps;
  const tollAffordable = state.salvage >= laneToll(state);
  let cost = 0;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const sampleX = a.x + (b.x - a.x) * t;
    const sampleY = a.y + (b.y - a.y) * t;
    const riding = tollAffordable && distanceToNearestLane(state, sampleX, sampleY) <= LANE_REACH;
    cost += stepLen * FUEL_PER_PX * (riding ? LANE_FACTOR : 1);
  }
  return cost;
}

// The planner's quote for a polyline: lane discounts sampled leg by
// leg, the drive's factor over the whole course, rounded to whole
// fuel with a floor of one — no course is ever free.
export function estimateRouteFuel(state, points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += segmentFuel(state, points[i - 1], points[i]);
  }
  total *= driveFuelFactor(state);
  return Math.max(1, Math.round(total));
}

// ---------------------------------------------------------------- mine bends

function closestPointOnSegment(a, b, p) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.01) return { x: a.x, y: a.y };
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: a.x + dx * t, y: a.y + dy * t };
}

// When the direct line crosses the charted belt, the course bends to
// the far side of the mines: the waypoint sits beyond the belt's
// centroid, clear of the nearest mine by the bend clearance.
function bendAroundMines(state, a, b) {
  if (!state.minesRevealed) return null;
  const near = [];
  for (const mine of state.mines) {
    if (!mine.alive) continue;
    const closest = closestPointOnSegment(a, b, mine);
    if (distanceBetween(mine.x, mine.y, closest.x, closest.y) <= BEND_REACH) {
      near.push(mine);
    }
  }
  if (!near.length) return null;
  let cx = 0;
  let cy = 0;
  for (const mine of near) {
    cx += mine.x;
    cy += mine.y;
  }
  cx /= near.length;
  cy /= near.length;
  const foot = closestPointOnSegment(a, b, { x: cx, y: cy });
  const offsetX = cx - foot.x;
  const offsetY = cy - foot.y;
  const offsetLen = Math.sqrt(offsetX * offsetX + offsetY * offsetY);
  let normalX;
  let normalY;
  if (offsetLen < 0.5) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    normalX = -dy / len;
    normalY = dx / len;
    if (normalY < 0) {
      normalX = -normalX;
      normalY = -normalY;
    }
  } else {
    normalX = offsetX / offsetLen;
    normalY = offsetY / offsetLen;
  }
  const reach = offsetLen + BEND_CLEARANCE;
  return {
    x: foot.x + normalX * reach,
    y: foot.y + normalY * reach,
    waypoint: true,
  };
}

// ------------------------------------------------------------------- courses

// Plot a course from the ship to a world: direct unless the charted
// mines bend it, priced with the toll the ride will actually charge.
export function plotCourseToSite(state, site) {
  const start = { x: state.ship.x, y: state.ship.y };
  const end = { x: site.x, y: site.y };
  const points = [start];
  const waypoint = bendAroundMines(state, start, end);
  if (waypoint) points.push(waypoint);
  points.push(end);
  const midX = (start.x + end.x) / 2;
  const midY = (start.y + end.y) / 2;
  const toll = state.salvage >= laneToll(state) &&
    distanceToNearestLane(state, midX, midY) < TOLL_REACH
    ? laneToll(state)
    : 0;
  return {
    targetId: site.id,
    points,
    fuelEstimate: estimateRouteFuel(state, points),
    toll,
  };
}
