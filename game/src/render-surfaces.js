// render-surfaces.js — what each world's face says: a signature per
// kind (continents and aurora, bands and storm ovals, lava cracks,
// crater rims, facets and sparkles), plus the one north-west light
// whose terminator shades every south-east limb.

// The disc outline: a smooth circle for every world but THORN, whose
// shard rim is a jagged polygon — the silhouette itself says "shard".
export function traceWorldDisc(ctx, site, grow) {
  const r = site.radius + (grow || 0);
  ctx.beginPath();
  if (site.kind === 'shard') {
    const points = 11;
    for (let i = 0; i <= points; i++) {
      const a = (i / points) * Math.PI * 2 + 0.35;
      const rr = r * (i % 2 === 0 ? 1.02 : 0.84);
      const px = site.x + Math.cos(a) * rr;
      const py = site.y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else {
    ctx.arc(site.x, site.y, r, 0, Math.PI * 2);
  }
}

export function drawWorldSurface(ctx, site) {
  const r = site.radius;
  ctx.save();
  traceWorldDisc(ctx, site, 0);
  ctx.clip();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (site.kind) {
    case 'ocean': {
      ctx.fillStyle = 'rgba(137,230,210,0.78)';
      [[-0.34,-0.2,0.35,0.22], [0.28,-0.29,0.24,0.16], [0.12,0.34,0.31,0.13]].forEach(([x,y,w,h]) => {
        ctx.beginPath(); ctx.ellipse(site.x+x*r, site.y+y*r, w*r, h*r, -0.3, 0, Math.PI*2); ctx.fill();
      });
      ctx.strokeStyle = 'rgba(245,255,249,0.8)'; ctx.lineWidth = Math.max(1, r*0.035);
      [-0.48,-0.25,0.1,0.38].forEach((y,i) => {
        ctx.beginPath(); ctx.ellipse(site.x+(i%2 ? 0.1 : -0.12)*r, site.y+y*r, r*0.62, r*0.13, 0.08, 0.12, Math.PI-0.12); ctx.stroke();
      });
      ctx.strokeStyle = 'rgba(95,232,200,0.85)'; ctx.lineWidth = Math.max(1.5, r*0.055);
      ctx.beginPath(); ctx.ellipse(site.x, site.y+r*0.02, r*0.88, r*0.65, 0, Math.PI*1.12, Math.PI*1.88); ctx.stroke();
      break;
    }
    case 'ringed': {
      for (let i=0; i<5; i++) {
        ctx.fillStyle = i%2 ? 'rgba(236,216,165,0.8)' : 'rgba(172,130,76,0.72)';
        ctx.fillRect(site.x-r, site.y-r*0.72+i*r*0.3, r*2, r*0.19);
      }
      ctx.fillStyle = 'rgba(112,76,53,0.95)'; ctx.strokeStyle = 'rgba(246,224,178,0.9)'; ctx.lineWidth = Math.max(1, r*0.045);
      ctx.beginPath(); ctx.ellipse(site.x+r*0.27, site.y-r*0.12, r*0.29, r*0.17, -0.2, 0, Math.PI*2); ctx.fill(); ctx.stroke();
      break;
    }
    case 'gasgiant': {
      const bands = ['rgba(179,225,236,0.88)','rgba(71,143,184,0.92)','rgba(224,239,230,0.84)','rgba(52,111,157,0.92)'];
      for (let i=0; i<4; i++) { ctx.fillStyle=bands[i]; ctx.fillRect(site.x-r,site.y-r*0.72+i*r*0.39,r*2,r*0.25); }
      ctx.fillStyle = 'rgba(31,84,125,0.95)'; ctx.strokeStyle = 'rgba(205,238,239,0.9)'; ctx.lineWidth = Math.max(1, r*0.04);
      ctx.beginPath(); ctx.ellipse(site.x-r*0.24,site.y+r*0.12,r*0.34,r*0.2,0.18,0,Math.PI*2); ctx.fill(); ctx.stroke();
      break;
    }
    case 'volcanic': {
      ctx.fillStyle = 'rgba(44,39,48,0.95)';
      [[-0.35,-0.27,0.48,0.38],[0.36,-0.23,0.43,0.34],[-0.15,0.38,0.6,0.32],[0.52,0.35,0.25,0.25]].forEach(([x,y,w,h]) => {
        ctx.beginPath(); ctx.ellipse(site.x+x*r,site.y+y*r,w*r,h*r,-0.2,0,Math.PI*2); ctx.fill();
      });
      ctx.shadowColor = '#ff6b36'; ctx.shadowBlur = r*0.4; ctx.strokeStyle = '#ff743c'; ctx.lineWidth = Math.max(1.5,r*0.07);
      [[-0.15,-0.82,0.04,-0.25],[0.04,-0.25,-0.3,0.04],[0.04,-0.25,0.34,0.14],[-0.3,0.04,-0.14,0.62],[0.34,0.14,0.17,0.72]].forEach(([x1,y1,x2,y2]) => {
        ctx.beginPath(); ctx.moveTo(site.x+x1*r,site.y+y1*r); ctx.lineTo(site.x+x2*r,site.y+y2*r); ctx.stroke();
      });
      ctx.fillStyle = '#fff0a5'; ctx.beginPath(); ctx.arc(site.x+r*0.04,site.y-r*0.25,r*0.11,0,Math.PI*2); ctx.fill();
      break;
    }
    case 'ice': {
      ctx.fillStyle = 'rgba(239,251,255,0.95)'; ctx.beginPath(); ctx.ellipse(site.x,site.y-r*0.58,r*0.73,r*0.38,0,Math.PI,Math.PI*2); ctx.fill();
      ctx.strokeStyle = 'rgba(119,209,242,0.9)'; ctx.lineWidth = Math.max(1,r*0.05);
      [[-0.65,0.05,-0.18,0.42],[-0.18,0.42,0.12,0.08],[0.12,0.08,0.55,0.48],[0.1,0.1,-0.04,0.7]].forEach(([x1,y1,x2,y2]) => {
        ctx.beginPath(); ctx.moveTo(site.x+x1*r,site.y+y1*r); ctx.lineTo(site.x+x2*r,site.y+y2*r); ctx.stroke();
      });
      ctx.strokeStyle = 'rgba(115,255,215,0.8)'; ctx.lineWidth = Math.max(1.5,r*0.06);
      ctx.beginPath(); ctx.ellipse(site.x,site.y+r*0.02,r*0.86,r*0.68,0,Math.PI*1.12,Math.PI*1.88); ctx.stroke();
      ctx.strokeStyle = 'rgba(199,148,255,0.7)'; ctx.lineWidth = Math.max(1,r*0.035);
      ctx.beginPath(); ctx.ellipse(site.x,site.y+r*0.02,r*0.72,r*0.56,0,Math.PI*1.16,Math.PI*1.84); ctx.stroke();
      break;
    }
    case 'barren': {
      [[-0.35,-0.3,0.25],[0.36,-0.08,0.18],[-0.08,0.42,0.31]].forEach(([x,y,s]) => {
        ctx.fillStyle='rgba(47,48,53,0.72)'; ctx.beginPath(); ctx.ellipse(site.x+x*r,site.y+y*r,s*r,s*r*0.68,0.1,0,Math.PI*2); ctx.fill();
        ctx.strokeStyle='rgba(219,194,151,0.82)'; ctx.lineWidth=Math.max(1,r*0.045);
        ctx.beginPath(); ctx.ellipse(site.x+x*r,site.y+y*r-r*0.025,s*r,s*r*0.68,0.1,Math.PI*1.08,Math.PI*1.92); ctx.stroke();
      });
      break;
    }
    case 'dark': {
      ctx.fillStyle='rgba(3,7,17,0.78)'; ctx.beginPath(); ctx.ellipse(site.x+r*0.48,site.y,r*0.78,r*1.04,0,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle='rgba(196,137,255,0.78)'; ctx.lineWidth=Math.max(1,r*0.045);
      ctx.beginPath(); ctx.ellipse(site.x-r*0.06,site.y,r*0.96,r*0.98,0,Math.PI*0.58,Math.PI*1.42); ctx.stroke();
      [[-0.35,-0.18],[-0.62,0.14],[-0.16,0.48],[0.08,-0.55]].forEach(([x,y],i) => {
        ctx.fillStyle=`rgba(190,205,255,${0.28+i*0.08})`; ctx.beginPath(); ctx.arc(site.x+x*r,site.y+y*r,Math.max(0.7,r*0.025),0,Math.PI*2); ctx.fill();
      });
      break;
    }
    case 'nebula': {
      [[-0.23,-0.18,0.57,0.39,'rgba(255,105,174,0.42)'],[0.24,0.03,0.53,0.4,'rgba(160,101,255,0.48)'],[-0.02,0.29,0.52,0.31,'rgba(255,145,208,0.36)']].forEach(([x,y,w,h,c]) => {
        ctx.fillStyle=c; ctx.beginPath(); ctx.ellipse(site.x+x*r,site.y+y*r,w*r,h*r,-0.35,0,Math.PI*2); ctx.fill();
      });
      ctx.fillStyle='rgba(255,230,248,0.95)'; ctx.shadowColor='#ff9ad9'; ctx.shadowBlur=r*0.35;
      ctx.beginPath(); ctx.arc(site.x,site.y,r*0.13,0,Math.PI*2); ctx.fill();
      break;
    }
    case 'shard': {
      const pts=[[0,-0.88],[0.78,-0.48],[0.84,0.2],[0.28,0.82],[-0.66,0.58],[-0.82,-0.22]];
      for (let i=0;i<pts.length;i++) {
        const a=pts[i], b=pts[(i+1)%pts.length]; ctx.fillStyle=i%2?'rgba(80,148,183,0.88)':'rgba(174,228,238,0.9)';
        ctx.beginPath(); ctx.moveTo(site.x,site.y); ctx.lineTo(site.x+a[0]*r,site.y+a[1]*r); ctx.lineTo(site.x+b[0]*r,site.y+b[1]*r); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'crystal': {
      const p=[[0,-0.9],[0.72,-0.48],[0.86,0.38],[0,0.82],[-0.76,0.42],[-0.68,-0.46]];
      for (let i=0;i<p.length;i++) {
        const a=p[i], b=p[(i+1)%p.length]; ctx.fillStyle=i%2?'rgba(48,158,120,0.9)':'rgba(119,232,172,0.88)';
        ctx.beginPath(); ctx.moveTo(site.x,site.y); ctx.lineTo(site.x+a[0]*r,site.y+a[1]*r); ctx.lineTo(site.x+b[0]*r,site.y+b[1]*r); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle='#eaffd9';
      [[-0.42,-0.38,0.1],[0.5,-0.17,0.075],[0.28,0.55,0.065]].forEach(([x,y,s]) => {
        const px=site.x+x*r, py=site.y+y*r; ctx.beginPath(); ctx.moveTo(px,py-s*r); ctx.lineTo(px+s*r*0.28,py); ctx.lineTo(px,py+s*r); ctx.lineTo(px-s*r*0.28,py); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(px-s*r,py); ctx.lineTo(px+s*r,py); ctx.strokeStyle='#eaffd9'; ctx.lineWidth=Math.max(1,r*0.025); ctx.stroke();
      });
      break;
    }
  }
  ctx.restore();
}

// One light for the whole system: north-west. The south-east limb falls
// into shade on every disc, so ten different surfaces still read as ten
// places under the same sun.
export function drawTerminator(ctx, site) {
  ctx.save();
  traceWorldDisc(ctx, site, 0);
  ctx.clip();
  const shade = ctx.createLinearGradient(
    site.x - site.radius, site.y - site.radius,
    site.x + site.radius * 0.9, site.y + site.radius * 0.9
  );
  shade.addColorStop(0, 'rgba(4, 10, 20, 0)');
  shade.addColorStop(0.55, 'rgba(4, 10, 20, 0.08)');
  shade.addColorStop(1, 'rgba(4, 10, 20, 0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(site.x - site.radius, site.y - site.radius, site.radius * 2, site.radius * 2);
  ctx.restore();
}

// BELLWETHER's ring passes behind the disc, shadows it, then crosses in
// front — three strokes that turn a circle into a ringed place.

// BELLWETHER's ring passes behind the disc, shadows it, then crosses in
// front — three strokes that turn a circle into a ringed place.
