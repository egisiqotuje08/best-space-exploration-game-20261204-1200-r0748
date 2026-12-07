// render-ship.js — the survey ship and its contact with a world: scan
// pulse rings answering ship-to-site, the moth hull, its drift trail,
// and burst particles.

import { PALETTE } from './render-palette.js';
import { drawMapLabel } from './render-labels.js';
import { scanRange } from './upgrades.js';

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
  drawMapLabel(ctx, Math.round(state.scan.progress * 100) + '%', site.x + site.radius + 64, site.y - 32, 26, PALETTE.scan, 'center', 1);
  drawMapLabel(ctx, 'SCANNING', site.x + site.radius + 64, site.y - 9, 12, PALETTE.scan, 'center', 0.9);
}

// The moth survey ship at 4.4x: long tuning-fork prongs with lit tips,
// translucent wing fins, a cyan core eye — a silhouette no rival dart
// shares. Halo, streaks and plumes make speed and thrust read still.
export function drawSurveyShip(ctx, state) {
  const ship = state.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  const ridingLane = state.laneProximity < 26;
  const glow = ctx.createRadialGradient(ship.x, ship.y, 2, ship.x, ship.y, 95);
  glow.addColorStop(0, 'rgba(101, 230, 224, 0.42)');
  glow.addColorStop(0.48, 'rgba(101, 230, 224, 0.16)');
  glow.addColorStop(1, 'rgba(101, 230, 224, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(ship.x - 95, ship.y - 95, 190, 190);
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
      const headX = ship.x - ux * 30 + px * streak.off;
      const headY = ship.y - uy * 30 + py * streak.off;
      ctx.strokeStyle = 'rgba(207, 232, 255, ' + streak.alpha + ')';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(headX, headY);
      ctx.lineTo(headX - ux * streak.len * stretch, headY - uy * streak.len * stretch);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(233, 242, 243, 0.65)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ship.x - ux * 22, ship.y - uy * 22);
    ctx.lineTo(ship.x - ux * (22 + speed * 0.3), ship.y - uy * (22 + speed * 0.3));
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(4.4, 4.4);
  if (ship.thrusting) {
    const flicker = 2 + Math.sin(state.time * 34) * 0.9 + (ridingLane ? 1.4 : 0);
    for (const side of [-1, 1]) {
      ctx.fillStyle = 'rgba(255, 120, 70, 0.55)';
      ctx.beginPath();
      ctx.moveTo(-9, side * 3.25 - 1.7);
      ctx.lineTo(-9 - 9 - flicker, side * 3.25);
      ctx.lineTo(-9, side * 3.25 + 1.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.plume;
      ctx.beginPath();
      ctx.moveTo(-9, side * 3.25 - 1.1);
      ctx.lineTo(-9 - 5.5 - flicker, side * 3.25);
      ctx.lineTo(-9, side * 3.25 + 1.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.moveTo(-9, side * 3.25 - 0.55);
      ctx.lineTo(-9 - 2.5 - flicker * 0.5, side * 3.25);
      ctx.lineTo(-9, side * 3.25 + 0.55);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ffe3b3';
    ctx.beginPath();
    ctx.arc(-9, 0, 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  // Moth wing fins: swept back, translucent, veined.
  ctx.fillStyle = 'rgba(101, 230, 224, 0.16)';
  ctx.strokeStyle = 'rgba(101, 230, 224, 0.75)';
  ctx.lineWidth = 0.5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-6, side * 2.5);
    ctx.lineTo(-9, side * 8.5);
    ctx.lineTo(-1, side * 6.1);
    ctx.lineTo(5, side * 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(210, 250, 240, 0.65)';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    ctx.moveTo(-7, side * 6.8);
    ctx.lineTo(1, side * 3.8);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(101, 230, 224, 0.75)';
    ctx.lineWidth = 0.5;
  }
  // Forked hull: twin prongs forward, notch between them.
  ctx.fillStyle = 'rgba(238, 250, 246, 0.97)';
  ctx.strokeStyle = 'rgba(101, 230, 224, 0.9)';
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(-4, -1.8);
  ctx.lineTo(4, -2.7);
  ctx.lineTo(7, -4.8);
  ctx.lineTo(11, -4.9);
  ctx.lineTo(8, -2.1);
  ctx.lineTo(5, 0);
  ctx.lineTo(8, 2.1);
  ctx.lineTo(11, 4.9);
  ctx.lineTo(7, 4.8);
  ctx.lineTo(4, 2.7);
  ctx.lineTo(-4, 1.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Prong spines with lit tips, twin engine pods astern.
  ctx.strokeStyle = PALETTE.scan;
  ctx.lineWidth = 0.6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(1, side * 1.7);
    ctx.lineTo(7, side * 5.1);
    ctx.lineTo(11.5, side * 5.1);
    ctx.stroke();
    ctx.fillStyle = PALETTE.scan;
    ctx.beginPath();
    ctx.arc(11.5, side * 5.1, 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(101, 230, 224, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-7, side * 3.25, 2.5, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(101, 230, 224, 0.85)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(8, 0);
  ctx.stroke();
  // Core eye.
  ctx.fillStyle = PALETTE.shipCore;
  ctx.beginPath();
  ctx.arc(1, 0, 2.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(1.7, -0.8, 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Name tag: first clear berth wins, never over a world or its name.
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
  const candidates = [];
  if (state.scan.active) candidates.push({ x: ship.x - 58, y: ship.y + 84 });
  candidates.push({ x: ship.x + sideX * 95, y: ship.y + sideY * 95 });
  candidates.push({ x: ship.x, y: ship.y + 66 });
  candidates.push({ x: ship.x - ux * 130, y: ship.y - uy * 130 });
  const tag = candidates.find((c) => c.y >= 96 && c.x >= 40 && c.x <= 860 &&
    state.sites.every((s) => Math.hypot(c.x - s.x, c.y - s.y) >= s.radius + 52)) ||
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
