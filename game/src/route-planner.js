// route-planner.js — plotting a course is a decision, so the planner shows
// its price: a dashed course line, a fuel estimate, the echo-lane toll
// when the cheap line is taken, and a bent waypoint when the straight
// line crosses the charted mine belt. The Cantus Drive discount and the
// market toll are priced in, so the number on the pill is the number
// the tanks will feel.

import { HOME_BEACON, distanceBetween, findSiteById } from './world-star-map.js';
import { courseFuelFactor } from './upgrades.js';
import { laneToll } from './market.js';

// Fuel price of one pixel of honest flying: burn rate over cruise speed,
// with headroom for accelerating out and braking in.
const FUEL_PER_PIXEL = 0.034;

export function laneEndpoints(state, lane) {
  const from = lane.fromId === 'home' ? HOME_BEACON : findSiteById(state.sites, lane.fromId);
  const to = lane.toId === 'home' ? HOME_BEACON : findSiteById(state.sites, lane.toId);
  return { from, to };
}

export function laneControlPoint(state, lane) {
  const { from, to } = laneEndpoints(state, lane);
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  return { x: midX + (-dy / len) * lane.bend, y: midY + (dx / len) * lane.bend };
}

export function pointOnLane(state, lane, t) {
  const { from, to } = laneEndpoints(state, lane);
  const c = laneControlPoint(state, lane);
  const u = 1 - t;
  return {
    x: u * u * from.x + 2 * u * t * c.x + t * t * to.x,
    y: u * u * from.y + 2 * u * t * c.y + t * t * to.y,
  };
}

// Distance from a point to the nearest open echo lane, sampled along each
// curve. The ship feels a lane within 22 px; the planner prices it too.
export function distanceToNearestLane(state, x, y) {
  let best = Infinity;
  for (const lane of state.lanes) {
    if (!lane.open) continue;
    for (let i = 0; i <= 24; i++) {
      const p = pointOnLane(state, lane, i / 24);
      const d = distanceBetween(x, y, p.x, p.y);
      if (d < best) best = d;
    }
  }
  return best;
}

function segmentClearOfMines(state, ax, ay, bx, by) {
  if (!state.minesRevealed) return true;
  for (const mine of state.mines) {
    if (!mine.alive) continue;
    const steps = 26;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = ax + (bx - ax) * t;
      const py = ay + (by - ay) * t;
      if (distanceBetween(px, py, mine.x, mine.y) < 34) return false;
    }
  }
  return true;
}

// Plot from the ship to a target site. When the direct line crosses the
// mine belt, insert one southern waypoint so the plotted course visibly
// bends around the danger instead of through it.
export function plotCourseToSite(state, target) {
  const ship = state.ship;
  const points = [{ x: ship.x, y: ship.y }];
  if (!segmentClearOfMines(state, ship.x, ship.y, target.x, target.y)) {
    const midX = (ship.x + target.x) / 2;
    const midY = (ship.y + target.y) / 2;
    const dx = target.x - ship.x;
    const dy = target.y - ship.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    // Bend away from the belt: pick the side the mines are not on.
    let bendSign = 1;
    for (const mine of state.mines) {
      if (!mine.alive) continue;
      const cross = dx * (mine.y - ship.y) - dy * (mine.x - ship.x);
      if (Math.abs(cross) > 1) { bendSign = cross > 0 ? -1 : 1; break; }
    }
    points.push({
      x: midX + (-dy / len) * 95 * bendSign,
      y: midY + (dx / len) * 95 * bendSign,
      waypoint: true,
    });
  }
  points.push({ x: target.x, y: target.y });
  const priced = estimateRouteFuel(state, points);
  return { targetId: target.id, points, fuelEstimate: priced, toll: routeToll(state, points) };
}

// The toll this course will pay: charged when a leg rides an open lane
// and the purse can cover it. Broke pilots get no discount and no toll.
export function routeToll(state, points) {
  if (state.salvage < laneToll(state)) return 0;
  for (let i = 1; i < points.length; i++) {
    const midX = (points[i - 1].x + points[i].x) / 2;
    const midY = (points[i - 1].y + points[i].y) / 2;
    if (distanceToNearestLane(state, midX, midY) < 30) return laneToll(state);
  }
  return 0;
}

export function estimateRouteFuel(state, points) {
  let total = 0;
  const tollAffordable = state.salvage >= laneToll(state);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const leg = distanceBetween(a.x, a.y, b.x, b.y);
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    const laneDiscount = tollAffordable && distanceToNearestLane(state, midX, midY) < 30 ? 0.55 : 1;
    total += leg * FUEL_PER_PIXEL * laneDiscount;
  }
  return Math.max(1, Math.round(total * courseFuelFactor(state)));
}

export function routeLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += distanceBetween(points[i - 1].x, points[i - 1].y, points[i].x, points[i].y);
  }
  return total;
}
