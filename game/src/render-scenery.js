// render-scenery.js — the system's story told in scenery: the
// derelict west of QUIETUS with its beacon still blinking, and the
// discovery banner/pulse that announce a find when a tone lands.

import { PALETTE } from './render-palette.js';
import { drawMapLabel } from './render-labels.js';

// The derelict west of QUIETUS: a survey ship that did not make it
// home — snapped hull, bent mast, debris trailing off, one amber
// beacon still blinking. Scenery only; the place tells its own story.
export function drawDerelict(ctx, state) {
  const x = 268;
  const y = 362;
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
  drawMapLabel(ctx, 'DERELICT', x, y + 34, 10, PALETTE.muted, 'center', 0.5);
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

// The derelict west of QUIETUS: a survey ship that did not make it
// home — snapped hull, bent mast, debris trailing off, one amber
// beacon still blinking. Scenery only; the place tells its own story.
