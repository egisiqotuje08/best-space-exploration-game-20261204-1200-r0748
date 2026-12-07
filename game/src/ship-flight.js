// ship-flight.js — how MOTH moves.
//
// Thrust is honest: 98 px/s² of acceleration burning 1.6 fuel a
// second, halved while riding a paid echo lane, and drift is nearly
// free — momentum decays at 0.055/s, so a course is flown as much by
// letting go as by burning. Speed caps at 152 px/s in open space and
// 196 inside a lane current. Gravity wells bend a drift whether they
// are charted or not, world discs scrape the hull, and a ship with
// dry tanks and no way home is stranded.

import { HOME_BEACON, MAP_HEIGHT, MAP_WIDTH, distanceBetween } from './world-star-map.js';
import { laneToll } from './market.js';

export const SHIP = {
  fuel: 100,
  hull: 100,
  radius: 16,
};

const THRUST_ACCEL = 98;
const BURN_PER_SECOND = 1.6;
const LANE_BURN_PER_SECOND = 0.8;
const DRIFT_DAMPING = 0.055;
const OPEN_SPEED_CAP = 152;
const LANE_SPEED_CAP = 196;
const COLLISION_CLEARANCE = 10;
const STRANDED_SECONDS = 3;

export function createSurveyShip() {
  return {
    x: 120,
    y: 360,
    vx: 0,
    vy: 0,
    angle: 0,
    thrustAngle: 0,
    thrusting: false,
    strandedFor: 0,
  };
}

export function shipSpeed(ship) {
  return Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
}

function ridingPaidLane(state) {
  return Boolean(state.laneCharge && state.laneCharge.inside) &&
    state.salvage >= laneToll(state);
}

// Advance the ship one tick: thrust, gravity, drift damping, the
// speed cap, then integration against the chart's edge.
export function stepShipFlight(state, thrust, dt) {
  const ship = state.ship;
  const thrustMag = Math.sqrt(thrust.x * thrust.x + thrust.y * thrust.y);
  ship.thrusting = thrustMag > 0.01 && state.fuel > 0;
  if (ship.thrusting) {
    ship.vx += thrust.x * THRUST_ACCEL * dt;
    ship.vy += thrust.y * THRUST_ACCEL * dt;
    ship.thrustAngle = Math.atan2(thrust.y, thrust.x);
    const burn = ridingPaidLane(state) ? LANE_BURN_PER_SECOND : BURN_PER_SECOND;
    state.fuel = Math.max(0, state.fuel - burn * dt);
  }

  for (const well of state.wells) {
    const dist = distanceBetween(ship.x, ship.y, well.x, well.y);
    if (dist < well.radius && dist > 4) {
      const pull = well.strength / (dist * dist);
      ship.vx += ((well.x - ship.x) / dist) * pull * dt;
      ship.vy += ((well.y - ship.y) / dist) * pull * dt;
    }
  }

  const damping = Math.exp(-DRIFT_DAMPING * dt);
  ship.vx *= damping;
  ship.vy *= damping;

  const cap = ridingPaidLane(state) ? LANE_SPEED_CAP : OPEN_SPEED_CAP;
  const speed = shipSpeed(ship);
  if (speed > cap) {
    ship.vx = (ship.vx / speed) * cap;
    ship.vy = (ship.vy / speed) * cap;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < 18) { ship.x = 18; ship.vx = Math.max(0, ship.vx); }
  if (ship.x > MAP_WIDTH - 18) { ship.x = MAP_WIDTH - 18; ship.vx = Math.min(0, ship.vx); }
  if (ship.y < 18) { ship.y = 18; ship.vy = Math.max(0, ship.vy); }
  if (ship.y > MAP_HEIGHT - 18) { ship.y = MAP_HEIGHT - 18; ship.vy = Math.min(0, ship.vy); }

  if (shipSpeed(ship) > 8) {
    ship.angle = Math.atan2(ship.vy, ship.vx);
  }
}

// World discs are solid. The ship is pushed out along the contact
// normal and its inward velocity reflected, damped; the world it
// scraped is returned so the caller can charge the hull.
export function resolveSiteCollisions(state) {
  const ship = state.ship;
  for (const site of state.sites) {
    const dist = distanceBetween(ship.x, ship.y, site.x, site.y);
    const minDist = site.radius + COLLISION_CLEARANCE;
    if (dist >= minDist || dist < 0.01) continue;
    const nx = (ship.x - site.x) / dist;
    const ny = (ship.y - site.y) / dist;
    ship.x = site.x + nx * minDist;
    ship.y = site.y + ny * minDist;
    const inward = ship.vx * nx + ship.vy * ny;
    if (inward < 0) {
      ship.vx -= 1.4 * inward * nx;
      ship.vy -= 1.4 * inward * ny;
    }
    return site;
  }
  return null;
}

// Stranded means dry tanks, no momentum worth the name, and no beacon
// within reach — held for a few seconds so a coasting ship that can
// still drift home is never written off early.
export function updateStrandedWatch(state, dt) {
  const ship = state.ship;
  if (state.fuel > 0) {
    ship.strandedFor = 0;
    return false;
  }
  const homeDist = distanceBetween(ship.x, ship.y, HOME_BEACON.x, HOME_BEACON.y);
  const nearHome = homeDist <= HOME_BEACON.dockRadius + 16;
  if (shipSpeed(ship) < 6 && !nearHome) {
    ship.strandedFor += dt;
  } else {
    ship.strandedFor = 0;
  }
  return ship.strandedFor >= STRANDED_SECONDS;
}
