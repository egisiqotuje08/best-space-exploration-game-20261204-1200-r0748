// ship-flight.js — the survey vessel MOTH: thrust that costs fuel, drift
// that keeps its momentum, gravity that bends a course, and the bumps that
// remind a pilot the worlds are solid.

import { MAP_WIDTH, MAP_HEIGHT, distanceBetween } from './world-star-map.js';
import { courseFuelFactor } from './upgrades.js';

export const SHIP = {
  thrustAccel: 98,          // px/s^2 while a thruster key is held
  maxSpeed: 152,            // px/s in open space
  laneMaxSpeed: 196,        // px/s inside an echo lane
  driftDamping: 0.055,      // per-second exponential coast-down
  fuelBurnPerSecond: 1.6,   // fuel units while thrusting
  laneFuelFactor: 0.5,      // echo lanes halve the burn
  hull: 100,
  fuel: 100,
  radius: 13,
};

export function createSurveyShip() {
  return {
    x: 118,
    y: 360,
    vx: 0,
    vy: 0,
    angle: 0,               // radians; 0 points east, toward the system
    thrusting: false,
    thrustAngle: 0,
    bumpCooldown: 0,
    strandedTimer: 0,
  };
}

export function shipSpeed(ship) {
  return Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
}

// One physics step: thrust (paid in fuel), gravity from charted wells, a
// whisper of damping, then the speed cap — raised inside an echo lane.
export function stepShipFlight(state, thrustVector, dt) {
  const ship = state.ship;
  const inLane = state.laneProximity < 22;

  ship.thrusting = false;
  if ((thrustVector.x !== 0 || thrustVector.y !== 0) && state.fuel > 0) {
    // The Cantus Drive sips where the stock drive gulps: −20% burn.
    const burn = SHIP.fuelBurnPerSecond * (inLane ? SHIP.laneFuelFactor : 1) * courseFuelFactor(state) * dt;
    state.fuel = Math.max(0, state.fuel - burn);
    ship.vx += thrustVector.x * SHIP.thrustAccel * dt;
    ship.vy += thrustVector.y * SHIP.thrustAccel * dt;
    ship.thrusting = true;
    ship.thrustAngle = Math.atan2(thrustVector.y, thrustVector.x);
    ship.angle = ship.thrustAngle;
  }

  applyGravityWells(state, dt);

  const coast = Math.exp(-SHIP.driftDamping * dt);
  ship.vx *= coast;
  ship.vy *= coast;

  const cap = inLane ? SHIP.laneMaxSpeed : SHIP.maxSpeed;
  const speed = shipSpeed(ship);
  if (speed > cap) {
    ship.vx = (ship.vx / speed) * cap;
    ship.vy = (ship.vy / speed) * cap;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The map edge is a soft wall: the survey area ends, the ship slides.
  if (ship.x < 16) { ship.x = 16; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > MAP_WIDTH - 16) { ship.x = MAP_WIDTH - 16; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < 16) { ship.y = 16; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > MAP_HEIGHT - 16) { ship.y = MAP_HEIGHT - 16; ship.vy = -Math.abs(ship.vy) * 0.4; }

  if (!ship.thrusting && speed > 14) {
    ship.angle = Math.atan2(ship.vy, ship.vx);
  }
  if (ship.bumpCooldown > 0) ship.bumpCooldown -= dt;
}

export function applyGravityWells(state, dt) {
  const ship = state.ship;
  for (const well of state.wells) {
    if (!well.charted) continue;
    const dist = distanceBetween(ship.x, ship.y, well.x, well.y);
    if (dist >= well.radius || dist < 1) continue;
    const pull = Math.min(34, well.strength * (1 - dist / well.radius));
    ship.vx += ((well.x - ship.x) / dist) * pull * dt;
    ship.vy += ((well.y - ship.y) / dist) * pull * dt;
  }
}

// Worlds are solid: touching one bounces the ship off and costs hull, with
// a short grace period so one scrape is not three.
export function resolveSiteCollisions(state) {
  const ship = state.ship;
  if (ship.bumpCooldown > 0) return null;
  for (const site of state.sites) {
    const dist = distanceBetween(ship.x, ship.y, site.x, site.y);
    const touch = site.radius + SHIP.radius;
    if (dist < touch && dist > 0.01) {
      const nx = (ship.x - site.x) / dist;
      const ny = (ship.y - site.y) / dist;
      ship.x = site.x + nx * (touch + 2);
      ship.y = site.y + ny * (touch + 2);
      const dot = ship.vx * nx + ship.vy * ny;
      ship.vx = (ship.vx - 2 * dot * nx) * 0.45;
      ship.vy = (ship.vy - 2 * dot * ny) * 0.45;
      ship.bumpCooldown = 1.1;
      return site;
    }
  }
  return null;
}

// Stranded means: tanks dry, barely moving, and nothing left to scan for
// rescue. The pilot gets a few seconds of warning before the run ends.
export function updateStrandedWatch(state, dt) {
  const ship = state.ship;
  const canStillScan = state.sites.some(
    (s) => !s.recorded && !s.swallowed && distanceBetween(ship.x, ship.y, s.x, s.y) < 170
  );
  const nearCache = state.caches.some(
    (c) => !c.taken && distanceBetween(ship.x, ship.y, c.x, c.y) < 60
  );
  if (state.fuel <= 0 && shipSpeed(ship) < 7 && !canStillScan && !nearCache) {
    ship.strandedTimer += dt;
  } else {
    ship.strandedTimer = 0;
  }
  return ship.strandedTimer > 3;
}
