import { PALETTE, drawMapLabel, drawPillLabel } from './palette.js';
import { SCAN, siteScanPercent, partialToneName } from './scan-pulse.js';
import { scanRange } from './upgrades.js';
import { contractTargetSite } from './contracts.js';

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

export function drawContractMarkers(ctx, state) {
  const slots = state.contracts && state.contracts.slots;
  if (!slots) return;

  for (const contract of slots) {
    if (contract.status !== 'active') continue;
    const target = contractTargetSite(state, contract);
    if (!target) continue;

    if (contract.kind === 'deliver') {
      const bob = Math.sin(state.time * 2.4) * 3;
      const cx = target.x + target.radius + 16;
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
      drawMapLabel(ctx, 'DELIVER', cx, cy + 19, 12, PALETTE.route, 'center');
    } else if (contract.kind === 'race' && !target.recorded && !target.swallowed) {
      const pulse = 1 + 0.08 * Math.sin(state.time * 4);
      ctx.strokeStyle = PALETTE.danger;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(target.x, target.y, (target.radius + 14) * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      drawMapLabel(ctx, 'BEFORE NOISE', target.x, target.y + target.radius + 54, 12, PALETTE.danger, 'center');
    }
  }
}

export function drawScanEffects(ctx, state) {
  const ship = state.ship;

  // SCAN.range is the baseline; upgrades supply the fitted live range.
  ctx.strokeStyle = 'rgba(101, 230, 224, 0.3)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, scanRange(state) || SCAN.range, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Keep saved partial work visible even when the pilot is not scanning it.
  for (const site of state.sites) {
    const percent = siteScanPercent(site);
    if (percent <= 0 || site.recorded || site.swallowed) continue;
    if (state.scan.active && site.id === state.scan.siteId) continue;

    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = PALETTE.scan;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.radius + 16, -Math.PI / 2, -Math.PI / 2 + (percent / 100) * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    drawMapLabel(ctx, 'SCAN ' + percent + '%', site.x, site.y + site.radius + 38, 13, PALETTE.scan, 'center');
  }

  if (!state.scan.active) return;
  const site = state.sites.find((item) => item.id === state.scan.siteId);
  if (!site) return;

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

  ctx.strokeStyle = PALETTE.scan;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius + 16, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
  ctx.stroke();

  drawMapLabel(ctx, partialToneName(site), site.x, site.y - site.radius - 72, 17, site.toneColor, 'center');
  drawMapLabel(
    ctx,
    'SCANNING ' + Math.round(state.scan.progress * 100) + '%',
    site.x,
    site.y - site.radius - 52,
    18,
    PALETTE.scan,
    'center'
  );
}

export function drawSurveyShip(ctx, state) {
  const ship = state.ship;
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);

  if (speed > 8) {
    ctx.strokeStyle = 'rgba(233, 242, 243, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ship.x - (ship.vx / speed) * 14, ship.y - (ship.vy / speed) * 14);
    ctx.lineTo(
      ship.x - (ship.vx / speed) * (14 + speed * 0.22),
      ship.y - (ship.vy / speed) * (14 + speed * 0.22)
    );
    ctx.stroke();
  }

  const glow = ctx.createRadialGradient(ship.x, ship.y, 2, ship.x, ship.y, 48);
  glow.addColorStop(0, 'rgba(101, 230, 224, 0.32)');
  glow.addColorStop(1, 'rgba(101, 230, 224, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(ship.x - 48, ship.y - 48, 96, 96);

  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(2.05, 2.05);

  if (ship.thrusting) {
    const flicker = 13 + Math.min(14, speed * 0.06) + Math.sin(state.time * 34) * 3.5;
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

    // Short streaks peel away behind each prong as the ship gathers speed.
    ctx.strokeStyle = 'rgba(190, 255, 235, 0.72)';
    ctx.lineWidth = 1.3;
    for (const offsetY of [-8, 8]) {
      ctx.beginPath();
      ctx.moveTo(-14, offsetY);
      ctx.lineTo(-22 - Math.min(10, speed * 0.04), offsetY * 1.12);
      ctx.stroke();
    }
  }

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
  for (const particle of state.particles || []) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawDiscoveryPulse(ctx, state) {
  const pulse = state.discoveryPulse;
  if (!pulse || state.time > pulse.until) return;

  const age = Math.max(0, 1.8 - (pulse.until - state.time));
  const fade = Math.max(0, 1 - age / 1.8);
  const rings = [
    { offset: 10, alpha: 0.72 },
    { offset: 26, alpha: 0.5 },
    { offset: 44, alpha: 0.3 },
  ];

  for (const ring of rings) {
    ctx.save();
    ctx.globalAlpha = fade * ring.alpha;
    ctx.strokeStyle = pulse.color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(pulse.x, pulse.y, pulse.radius + ring.offset + age * 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawFloaters(ctx, state) {
  for (const floater of state.floaters || []) {
    if (!floater || floater.until === undefined) continue;
    const age = Math.max(0, 1.6 - (floater.until - state.time));
    const fade = Math.max(0, Math.min(1, (floater.until - state.time) / 0.4));

    ctx.save();
    ctx.globalAlpha = fade;
    ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
    drawMapLabel(ctx, floater.text, floater.x, floater.y - age * 26, 16, floater.color, 'center');
    ctx.restore();
  }
}

export function renderShipLayer(ctx, state) {
  drawScanEffects(ctx, state);
  drawShipTrail(ctx, state);
  drawSurveyShip(ctx, state);
  drawParticles(ctx, state);
  drawFloaters(ctx, state);
}
