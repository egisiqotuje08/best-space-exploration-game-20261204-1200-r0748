// render-worlds.js — the ten worlds as places: shaded discs under one
// north-west light, a surface signature per kind (bands, craters,
// aurora, facets), Bellwether's ring front/back/shadow with its
// moonlet, and the label hierarchy that keeps the focal pair dominant.

import { PALETTE, WORLD_COLORS } from './render-palette.js';
import { drawMapLabel } from './render-labels.js';
import { siteSwallowEta, formatClock } from './dissonance-front.js';
import { siteToneIsNamed } from './discoveries.js';
import { traceWorldDisc, drawWorldSurface, drawTerminator, drawShardSpires } from './render-surfaces.js';

export function drawWorlds(ctx, state) {
  for (const site of state.sites) {
    drawOneWorld(ctx, state, site);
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

// A moonlet on a faint orbit arc: the giant has company, so it is a
// place with weather and moons, not a disc with a ring sticker.

// A moonlet on a faint orbit arc: the giant has company, so it is a
// place with weather and moons, not a disc with a ring sticker.
function drawMoonlet(ctx, site) {
  const mx = site.x + site.radius * 1.55;
  const my = site.y - site.radius * 1.12;
  ctx.strokeStyle = 'rgba(233, 242, 243, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.arc(site.x, site.y, Math.hypot(mx - site.x, my - site.y), -0.95, -0.35);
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

function focalSiteId(state) {
  return state.scan.active ? state.scan.siteId : state.selectedId;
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

// One typographic hierarchy for the whole chart: the focal world speaks
// loudest, recorded and near-decision worlds next, and the far
// unvisited dark stays a dim name with no sublabel. Within 215px of
// the focal pair, minor sublabels fall silent entirely, so the ship
// and its world own the frame.
function drawWorldLabels(ctx, state, site) {
  const focalId = focalSiteId(state);
  const focal = focalId ? state.sites.find((s) => s.id === focalId) : null;
  const isFocal = focal && focal.id === site.id;
  const farFromFocal = !focal || Math.hypot(site.x - focal.x, site.y - focal.y) > 215;
  const near = isFocal || site.recorded || siteNearDecision(state, site);
  const nameSize = isFocal ? 27 : site.recorded ? 16 : near ? 14.5 : 13;
  const nameAlpha = isFocal ? 1 : site.recorded ? 0.85 : near ? 0.65 : 0.42;
  const labelY = site.y - site.radius - (isFocal ? 30 : 19);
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
  if (site.recorded) {
    drawMapLabel(ctx, 'TONE: ' + site.tone, site.x, site.y + site.radius + 19, 12.5, site.toneColor, 'center', 0.85);
  } else if (!near) {
    // Far and unvisited: the dim name is all the chart owes it.
  } else if (siteToneIsNamed(state, site)) {
    drawMapLabel(ctx, 'TONE: ' + site.tone + ' ?', site.x, site.y + site.radius + 19, 12, site.toneColor, 'center', 0.7);
  } else if (farFromFocal && site.id !== state.selectedId) {
    drawMapLabel(ctx, 'UNRECORDED', site.x, site.y + site.radius + 17, 10.5, PALETTE.muted, 'center', 0.42);
  }
  if (state.frontTimetableKnown && !site.recorded && farFromFocal && (near || siteSwallowEta(state, site) < 45)) {
    drawMapLabel(ctx, 'NOISE IN ' + formatClock(siteSwallowEta(state, site)), site.x, site.y + site.radius + 34, 11, PALETTE.danger, 'center', 0.65);
  }
}
