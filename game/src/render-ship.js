// render-ship.js — the survey ship and its contact with a world: sonar
// scan rings answering ship-to-site in the tone's own colour, the moth
// hull, its drift trail, and burst particles.

import { HOME_BEACON } from './world-star-map.js';
import { PALETTE } from './render-palette.js';
import { drawMapLabel } from './render-labels.js';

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
          { off: -38, len: 42, alpha: 0.4 },
          { off: -24, len: 64, alpha: 0.62 },
          { off: -11, len: 50, alpha: 0.5 },
          { off: 11, len: 54, alpha: 0.55 },
          { off: 24, len: 66, alpha: 0.6 },
          { off: 38, len: 38, alpha: 0.38 },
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
  const glow = ctx.createRadialGradient(ship.x, ship.y, 2, ship.x, ship.y, 95);
  glow.addColorStop(0, 'rgba(101, 230, 224, 0.4)');
  glow.addColorStop(0.48, 'rgba(101, 230, 224, 0.16)');
  glow.addColorStop(1, 'rgba(101, 230, 224, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(ship.x - 95, ship.y - 95, 190, 190);
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(3.9, 3.9);
  // Boost plume while thrusting: three nested flames off the wing roots,
  // capped so the fire reads as thrust without crossing the worlds and
  // labels behind the ship. Lane-riding stretches it a little further.
  if (ship.thrusting) {
    const flicker = 2.6 + Math.sin(state.time * 34) * 1.1;
    const boost = ridingLane ? 2.2 : 0;
    ctx.fillStyle = 'rgba(255, 120, 70, 0.5)';
    for (const offsetY of [-7, 7]) {
      ctx.beginPath();
      ctx.moveTo(-12, offsetY - 4.4);
      ctx.lineTo(-12 - 13 - flicker - boost, offsetY);
      ctx.lineTo(-12, offsetY + 4.4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.plume;
    for (const offsetY of [-7, 7]) {
      ctx.beginPath();
      ctx.moveTo(-12, offsetY - 3);
      ctx.lineTo(-12 - 9 - flicker - boost, offsetY);
      ctx.lineTo(-12, offsetY + 3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#fff3d6';
    for (const offsetY of [-7, 7]) {
      ctx.beginPath();
      ctx.moveTo(-12, offsetY - 1.6);
      ctx.lineTo(-12 - 5 - flicker * 0.6, offsetY);
      ctx.lineTo(-12, offsetY + 1.6);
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
  // The name tag parks clear of plume, trail, banner and discs: while
  // a banner owns the top strip it drops south-west of the hull into
  // open chart; otherwise it rides the side away from the nearest
  // world. First berth with real clearance wins.
  let nearest = null;
  let nearestD = Infinity;
  for (const site of state.sites) {
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < nearestD) { nearestD = d; nearest = site; }
  }
  const ux = speed > 8 ? ship.vx / speed : Math.cos(ship.angle);
  const uy = speed > 8 ? ship.vy / speed : Math.sin(ship.angle);
  let sideX = -uy;
  let sideY = ux;
  if (nearest && (ship.x - nearest.x) * sideX + (ship.y - nearest.y) * sideY < 0) {
    sideX = -sideX;
    sideY = -sideY;
  }
  const bannerLive = state.banner && state.time <= state.banner.until;
  const south = [
    { x: ship.x - 96, y: ship.y + 92 },
    { x: ship.x - 72, y: ship.y + 80 },
    { x: ship.x - 58, y: ship.y + 84 },
    { x: ship.x + 72, y: ship.y + 80 },
    { x: ship.x - 20, y: ship.y + 104 },
    { x: ship.x, y: ship.y + 66 },
  ];
  const side = [
    { x: ship.x + sideX * 95, y: ship.y + sideY * 95 },
    { x: ship.x - ux * 130, y: ship.y - uy * 130 },
  ];
  const candidates = bannerLive || state.scan.active ? [...south, ...side] : [...side, ...south];
  const tag = candidates.find((c) => c.y >= 96 && c.x >= 40 && c.x <= 860 &&
    Math.hypot(c.x - HOME_BEACON.x, c.y - HOME_BEACON.y) >= 95 &&
    state.caches.every((cache) => cache.taken ||
      Math.abs(c.x - cache.x) > 123 || c.y < cache.y - 59 || c.y > cache.y - 17) &&
    state.sites.every((s) => Math.hypot(c.x - s.x, c.y - s.y) >= s.radius + 40)) ||
    { x: ship.x, y: Math.max(96, ship.y + 66) };
  drawMapLabel(ctx, 'MOTH', tag.x, tag.y, 16, PALETTE.scan, 'center', 1);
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
