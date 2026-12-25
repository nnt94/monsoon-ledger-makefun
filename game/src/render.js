// MONSOON LEDGER rendering: full chart + live barge viewport +
// cargo / crew / contract panels on one 1280x720 canvas.
// Views: 'split' (chart left, world+panels right — the opening
// screen), 'world' (full viewport), 'chart' (full chart + panels).
import { BASINS, LANDMARKS, CONTRACTS, CREW, STATIONS, GOODS, GOOD_KEYS, PORTMASTERS, priceAt } from './data.js';
import { TERRAIN_SCALE, rng } from './world.js';

const INK = '#f4ead2', GOLD = '#d9a03c', MUTED = '#aec4be';
const PANEL = 'rgba(9,30,42,.94)', BORDER = 'rgba(217,160,60,.6)';
const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'Verdana, Geneva, sans-serif';

export function layoutFor(view) {
  if (view === 'world') return { view: { x: 6, y: 50, w: 1268, h: 638 }, scale: 0.85, chart: null };
  if (view === 'chart') return {
    chart: { x: 10, y: 54, w: 944, h: 629 }, view: null, scale: 0,
    contract: { x: 962, y: 54, w: 312, h: 168 },
    cargo: { x: 962, y: 228, w: 312, h: 196 },
    crew: { x: 962, y: 430, w: 312, h: 253 },
  };
  return {
    chartPanel: { x: 6, y: 50, w: 806, h: 638 },
    chart: { x: 14, y: 88, w: 790, h: 527 },
    view: { x: 820, y: 50, w: 454, h: 318 }, scale: 0.42,
    contract: { x: 820, y: 374, w: 454, h: 92 },
    cargo: { x: 820, y: 472, w: 223, h: 216 },
    crew: { x: 1051, y: 472, w: 223, h: 216 },
  };
}

function panel(ctx, r, title) {
  ctx.fillStyle = PANEL; ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = BORDER; ctx.lineWidth = 1.4; ctx.strokeRect(r.x + 0.7, r.y + 0.7, r.w - 1.4, r.h - 1.4);
  if (title) {
    ctx.fillStyle = GOLD; ctx.font = `bold 12.5px ${SANS}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(title, r.x + 10, r.y + 19);
    ctx.strokeStyle = 'rgba(217,160,60,.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(r.x + 10, r.y + 25); ctx.lineTo(r.x + r.w - 10, r.y + 25); ctx.stroke();
  }
}
function fit(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  while (text.length > 4 && ctx.measureText(text + '…').width > maxW) text = text.slice(0, -1);
  return text + '…';
}
function wrap(ctx, text, x, y, maxW, lh, maxLines = 3) {
  const words = text.split(' '); let line = '', lines = 0;
  for (const w of words) {
    if (ctx.measureText(line + ' ' + w).width > maxW && line) {
      ctx.fillText(line, x, y); y += lh; lines++; line = w;
      if (lines >= maxLines) return y;
    } else line = line ? line + ' ' + w : w;
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y); y += lh; }
  return y;
}
function haloText(ctx, text, x, y, font, color = INK, align = 'left') {
  ctx.font = font; ctx.textAlign = align;
  ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(8,26,34,.82)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}
const darkness = (phase) => phase === 'night' ? 1 : phase === 'dusk' ? 0.62 : phase === 'dawn' ? 0.38 : 0;
const tint = (phase) => phase === 'night' ? 'rgba(8,14,54,.62)'
  : phase === 'dusk' ? 'rgba(255,116,52,.13)'
  : phase === 'dawn' ? 'rgba(255,176,120,.10)' : null;

// ---------------------------------------------------------------- chart
function drawChart(ctx, S, terrain, r, phase, full) {
  const sx = r.w / 4800, sy = r.h / 3200;
  const X = (wx) => r.x + wx * sx, Y = (wy) => r.y + wy * sy;
  ctx.save();
  ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
  ctx.drawImage(terrain, r.x, r.y, r.w, r.h);
  const t = tint(phase);
  if (t) { ctx.fillStyle = t; ctx.fillRect(r.x, r.y, r.w, r.h); }
  // Route to the first active contract + waypoint marker.
  const focus = S.docked ? S.avatar : S.barge;
  if (S.active.length) {
    const dest = BASINS[CONTRACTS[S.active[0].id].to];
    ctx.strokeStyle = 'rgba(255,205,84,.95)'; ctx.lineWidth = 2.2; ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -S.t * 22;
    ctx.beginPath(); ctx.moveTo(X(focus.x), Y(focus.y)); ctx.lineTo(X(dest.px), Y(dest.py)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffd254'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(X(dest.px), Y(dest.py), 9 + Math.sin(S.t * 4) * 2, 0, 6.29); ctx.stroke();
  }
  if (S.waypoint) {
    ctx.strokeStyle = '#fff3c8'; ctx.lineWidth = 2;
    const wx = X(S.waypoint.x), wy = Y(S.waypoint.y);
    ctx.beginPath(); ctx.moveTo(wx - 6, wy - 6); ctx.lineTo(wx + 6, wy + 6);
    ctx.moveTo(wx + 6, wy - 6); ctx.lineTo(wx - 6, wy + 6); ctx.stroke();
  }
  // Landmarks: dots for all 36, labels for the great ones (and, on the
  // full chart, for everything already discovered).
  LANDMARKS.forEach((lm, i) => {
    const x = X(lm.x), y = Y(lm.y), found = S.discovered.has(i);
    ctx.fillStyle = found ? '#ffd254' : lm.great ? '#fff3c8' : 'rgba(244,234,210,.75)';
    ctx.strokeStyle = 'rgba(8,26,34,.9)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(x, y, lm.great ? 4 : 3, 0, 6.29); ctx.fill(); ctx.stroke();
    if (lm.great || (full && found)) {
      const align = (lm.x > 4250 || lm.x - BASINS[lm.basin].cx > 240) ? 'right' : 'left';
      haloText(ctx, lm.name, x + (align === 'right' ? -7 : 7), y + 3,
        `${lm.great ? 'bold ' : ''}${full ? 10.5 : 9.5}px ${SANS}`,
        found ? '#ffe9a8' : INK, align);
    }
  });
  // Basin names + port dots/labels + night lanterns.
  const dark = darkness(phase);
  for (const b of BASINS) {
    haloText(ctx, b.name.toUpperCase(), X(b.cx), Y(b.row * 1067 + 56),
      `bold ${full ? 14 : 12}px ${SERIF}`, 'rgba(255,243,200,.96)', 'center');
    const x = X(b.px), y = Y(b.py);
    if (dark > 0.1) {
      const g = ctx.createRadialGradient(x, y, 1, x, y, 26);
      g.addColorStop(0, `rgba(255,205,110,${0.55 * dark})`); g.addColorStop(1, 'rgba(255,205,110,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 26, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#c33d2e'; ctx.strokeStyle = '#fff3c8'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, 5, 0, 6.29); ctx.fill(); ctx.stroke();
    haloText(ctx, b.port, x, y + 17, `bold ${full ? 11 : 10}px ${SANS}`, '#ffe9a8', 'center');
  }
  // Storm fronts.
  for (const st of S.storms) {
    const x = X(st.x), y = Y(st.y), rad = st.r * sx;
    const g = ctx.createRadialGradient(x, y, rad * 0.1, x, y, rad);
    g.addColorStop(0, 'rgba(38,48,72,.62)'); g.addColorStop(0.75, 'rgba(48,62,92,.34)');
    g.addColorStop(1, 'rgba(48,62,92,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(220,232,245,.85)'; ctx.lineWidth = 2;
    for (let arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      for (let a = 0; a <= 4.4; a += 0.35) {
        const rr = 3 + a * rad * 0.13, ang = a + arm * 2.09 + S.t * 0.55;
        const px = x + Math.cos(ang) * rr, py = y + Math.sin(ang) * rr * 0.82;
        a === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    haloText(ctx, 'STORM', x, y + rad * 0.62, `bold 9.5px ${SANS}`, '#ffb0a0', 'center');
  }
  // Barge token.
  const bx = X(S.barge.x), by = Y(S.barge.y);
  ctx.strokeStyle = 'rgba(255,210,84,.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(bx, by, 10 + Math.sin(S.t * 3.4) * 2.4, 0, 6.29); ctx.stroke();
  ctx.save(); ctx.translate(bx, by); ctx.rotate(S.barge.heading);
  ctx.fillStyle = '#ffd254'; ctx.strokeStyle = '#5a3d10'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-8, -6.5); ctx.lineTo(-4.5, 0); ctx.lineTo(-8, 6.5);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  haloText(ctx, 'LEDGERLINE', bx, by + 27, `bold 9.5px ${SANS}`, '#ffd254', 'center');
  ctx.restore();
  ctx.strokeStyle = BORDER; ctx.lineWidth = 1.6; ctx.strokeRect(r.x, r.y, r.w, r.h);
}

// ------------------------------------------------------------- viewport
function drawBarge(ctx, S, x, y, scale) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(S.barge.heading); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(10,30,40,.3)';
  ctx.beginPath(); ctx.ellipse(2, 12, 46, 13, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#7a4a24'; ctx.strokeStyle = '#4a2c12'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(48, 0); ctx.lineTo(26, -17); ctx.lineTo(-38, -15);
  ctx.lineTo(-46, 0); ctx.lineTo(-38, 15); ctx.lineTo(26, 17); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#96622f'; ctx.fillRect(-36, -12, 66, 24);
  // Cargo crates coloured by what's actually in the hold.
  const goods = Object.entries(S.cargo).flatMap(([g, n]) => Array(n).fill(g));
  goods.slice(0, 8).forEach((g, i) => {
    ctx.fillStyle = GOODS[g].color;
    ctx.fillRect(-34 + (i % 4) * 13, i < 4 ? -11 : 1, 11, 10);
    ctx.strokeStyle = 'rgba(60,40,16,.7)'; ctx.lineWidth = 1.4;
    ctx.strokeRect(-34 + (i % 4) * 13, i < 4 ? -11 : 1, 11, 10);
  });
  // Cabin, roof, lantern, crew dots on deck.
  ctx.fillStyle = '#e8dcc0'; ctx.fillRect(8, -13, 24, 26);
  ctx.fillStyle = '#a8322e'; ctx.beginPath();
  ctx.moveTo(5, -15); ctx.lineTo(20, -24); ctx.lineTo(35, -15); ctx.lineTo(35, 15);
  ctx.lineTo(20, 24); ctx.lineTo(5, 15); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd977'; ctx.fillRect(16, -5, 9, 10);
  const crewCols = ['#c33d2e', '#2e7a8a', '#d9a03c', '#5c8a4a'];
  S.crewAssign.forEach((_, i) => {
    ctx.fillStyle = crewCols[i];
    ctx.beginPath(); ctx.arc(-6 + i * 4, -14 + (i % 2) * 28, 4.6, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f0c8a0';
    ctx.beginPath(); ctx.arc(-6 + i * 4, -14 + (i % 2) * 28, 2.2, 0, 6.29); ctx.fill();
  });
  ctx.strokeStyle = '#4a2c12'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(40, -30); ctx.stroke();
  ctx.fillStyle = '#ffd977'; ctx.beginPath(); ctx.arc(40, -33, 4.6, 0, 6.29); ctx.fill();
  ctx.restore();
}
function drawFigure(ctx, x, y, scale, cloak, hat, dir = 1, bob = 0, label = '') {
  ctx.save(); ctx.translate(x, y + bob); ctx.scale(scale * dir, scale);
  ctx.fillStyle = 'rgba(10,30,40,.3)';
  ctx.beginPath(); ctx.ellipse(0, 20, 13, 4.4, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = cloak; ctx.beginPath();
  ctx.moveTo(-9, 20); ctx.quadraticCurveTo(-11, -8, 0, -12);
  ctx.quadraticCurveTo(11, -8, 9, 20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(0, -17, 7.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = hat; ctx.beginPath(); ctx.ellipse(0, -21, 12, 4.2, 0, 0, 6.29); ctx.fill();
  ctx.fillRect(-6, -30, 12, 9);
  ctx.restore();
  if (label) haloText(ctx, label, x, y - 40 * scale, `bold 11px ${SANS}`, '#ffe9a8', 'center');
}
function drawViewport(ctx, S, terrain, L, phase, H) {
  const r = L.view, scale = L.scale, cam = H.camera(L);
  const X = (wx) => r.x + (wx - cam.x) * scale, Y = (wy) => r.y + (wy - cam.y) * scale;
  ctx.save();
  ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
  const shakeX = S.shake ? (Math.random() - 0.5) * S.shake : 0;
  const shakeY = S.shake ? (Math.random() - 0.5) * S.shake : 0;
  ctx.translate(shakeX, shakeY);
  ctx.drawImage(terrain,
    cam.x * TERRAIN_SCALE, cam.y * TERRAIN_SCALE,
    (r.w / scale) * TERRAIN_SCALE, (r.h / scale) * TERRAIN_SCALE,
    r.x, r.y, r.w, r.h);
  const terrainTint = tint(phase);
  if (terrainTint) { ctx.fillStyle = terrainTint; ctx.fillRect(r.x, r.y, r.w, r.h); }
  // Wake foam.
  for (const w of S.wake) {
    ctx.fillStyle = `rgba(235,250,252,${0.2 * w.life})`;
    ctx.beginPath(); ctx.ellipse(X(w.x), Y(w.y), 16 * scale * (2 - w.life), 6 * scale, S.barge.heading, 0, 6.29); ctx.fill();
  }
  // Route line + waypoint in the world.
  const focus = S.docked ? S.avatar : S.barge;
  if (S.active.length && !S.docked) {
    const dest = BASINS[CONTRACTS[S.active[0].id].to];
    ctx.strokeStyle = 'rgba(255,205,84,.75)'; ctx.lineWidth = 2.4; ctx.setLineDash([10, 9]);
    ctx.lineDashOffset = -S.t * 30;
    ctx.beginPath(); ctx.moveTo(X(S.barge.x), Y(S.barge.y)); ctx.lineTo(X(dest.px), Y(dest.py)); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (S.waypoint && !S.docked) {
    const wx = X(S.waypoint.x), wy = Y(S.waypoint.y);
    ctx.strokeStyle = '#fff3c8'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(wx, wy, 13 + Math.sin(S.t * 4) * 3, 0, 6.29); ctx.stroke();
    haloText(ctx, S.waypoint.label || '', wx, wy - 20, `bold 11px ${SANS}`, '#fff3c8', 'center');
  }
  const dark = darkness(phase);
  // Port lanterns + lighthouse beams after dark.
  if (dark > 0.08) {
    for (const b of BASINS) {
      if (b.px < cam.x - 300 || b.px > cam.x + r.w / scale + 300 ||
          b.py < cam.y - 300 || b.py > cam.y + r.h / scale + 300) continue;
      const rr = rng(b.col * 31 + b.row * 57 + 5);
      for (let i = 0; i < 12; i++) {
        const a = Math.PI * 1.2 + (i / 11) * Math.PI * 0.6, rad = 215 + (i % 3) * 55;
        const lx = X(b.px + Math.cos(a) * rad), ly = Y(b.py + Math.sin(a) * rad * 0.72 - 18);
        const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, 30 * scale + 12);
        g.addColorStop(0, `rgba(255,205,110,${0.85 * dark})`); g.addColorStop(1, 'rgba(255,205,110,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, 30 * scale + 12, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.arc(lx, ly, 2.4, 0, 6.29); ctx.fill();
      }
    }
    LANDMARKS.forEach((lm) => {
      if (lm.kind !== 'lighthouse') return;
      const lx = X(lm.x), ly = Y(lm.y) - 100 * scale;
      if (lx < r.x - 260 || lx > r.x + r.w + 260 || ly < r.y - 200 || ly > r.y + r.h + 200) return;
      const ang = S.t * 0.5;
      const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, 240 * scale + 60);
      g.addColorStop(0, `rgba(255,226,150,${0.5 * dark})`); g.addColorStop(1, 'rgba(255,226,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(lx, ly);
      ctx.arc(lx, ly, 240 * scale + 60, ang - 0.16, ang + 0.16); ctx.closePath(); ctx.fill();
    });
  }
  // Nearby landmark + port labels.
  LANDMARKS.forEach((lm, i) => {
    const d = Math.hypot(lm.x - focus.x, lm.y - focus.y);
    if (d < 640) {
      haloText(ctx, (S.discovered.has(i) ? '✓ ' : '') + lm.name,
        Math.max(r.x + 86, Math.min(r.x + r.w - 86, X(lm.x))), Y(lm.y) - 58 * scale - 8,
        `bold ${scale > 0.6 ? 13 : 11}px ${SERIF}`, S.discovered.has(i) ? '#ffe9a8' : INK, 'center');
    }
  });
  BASINS.forEach((b) => {
    const d = Math.hypot(b.px - focus.x, b.py - focus.y);
    if (d < 780) {
      haloText(ctx, `${b.port} · ${b.name}`,
        Math.max(r.x + 110, Math.min(r.x + r.w - 110, X(b.px))), Y(b.py) - 215 * scale,
        `bold ${scale > 0.6 ? 16 : 12.5}px ${SERIF}`, '#ffe9a8', 'center');
    }
  });
  // Townsfolk + portmaster in the docked town.
  if (S.docked) {
    const b = BASINS[S.dockedBasin];
    const cols = ['#2e7a8a', '#c47a45', '#5c8a4a', '#7a2e3a', '#4a6a8a'];
    for (let i = 0; i < 5; i++) {
      const wx = b.px - 170 + i * 82 + Math.sin(S.t * 0.35 + i * 1.7) * 46;
      const wy = b.py - 66 + (i % 3) * 34 + Math.cos(S.t * 0.27 + i) * 12;
      drawFigure(ctx, X(wx), Y(wy), scale * 0.92, cols[i], '#d8c690', Math.cos(S.t * 0.35 + i * 1.7) > 0 ? 1 : -1,
        Math.abs(Math.sin(S.t * 6 + i)) * -2.4);
    }
    drawFigure(ctx, X(b.px - 46), Y(b.py - 118), scale * 1.06, '#7a2e3a', GOLD, 1, 0,
      PORTMASTERS[S.dockedBasin][0] + ' · portmaster [E]');
  }
  // Barge + avatar.
  if (!S.docked) {
    ctx.strokeStyle = 'rgba(255,210,84,.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(X(S.barge.x), Y(S.barge.y), 58 * scale + 8, 30 * scale + 6, S.barge.heading, 0, 6.29); ctx.stroke();
    haloText(ctx, 'Ledgerline', X(S.barge.x), Y(S.barge.y) + 44 * scale + 14, `bold 11px ${SANS}`, '#ffd254', 'center');
  }
  drawBarge(ctx, S, X(S.barge.x), Y(S.barge.y), scale);
  if (S.docked) {
    const bob = S.avatar.moving ? Math.abs(Math.sin(S.t * 9)) * -3.4 : 0;
    drawFigure(ctx, X(S.avatar.x), Y(S.avatar.y), scale * 1.05, '#c33d2e', '#e8dcc0', S.avatar.dir, bob, 'you');
  } else if (dark > 0.1) {
    const g = ctx.createRadialGradient(X(S.barge.x), Y(S.barge.y), 4, X(S.barge.x), Y(S.barge.y), 120 * scale + 30);
    g.addColorStop(0, `rgba(255,214,130,${0.34 * dark})`); g.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X(S.barge.x), Y(S.barge.y), 120 * scale + 30, 0, 6.29); ctx.fill();
  }
  // Storm clouds over the water.
  for (const st of S.storms) {
    const x = X(st.x), y = Y(st.y), rad = st.r * scale;
    if (x < r.x - rad || x > r.x + r.w + rad || y < r.y - rad || y > r.y + r.h + rad) continue;
    const g = ctx.createRadialGradient(x, y, rad * 0.08, x, y, rad);
    g.addColorStop(0, 'rgba(30,40,62,.66)'); g.addColorStop(0.7, 'rgba(44,58,86,.4)');
    g.addColorStop(1, 'rgba(44,58,86,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.29); ctx.fill();
    const rr = rng(99);
    for (let i = 0; i < 15; i++) {
      const a = rr() * 6.29 + S.t * 0.12, d = rr() * rad * 0.72;
      ctx.fillStyle = `rgba(${34 + rr() * 22},${44 + rr() * 22},${66 + rr() * 24},.6)`;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 42 * scale + rr() * 60 * scale, 20 * scale + rr() * 24 * scale, a, 0, 6.29);
      ctx.fill();
    }
    if (Math.sin(S.t * 2.3 + st.phase * 7) > 0.965) {
      ctx.fillStyle = 'rgba(230,240,255,.34)'; ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 2.6;
      ctx.beginPath(); let lx = x + 30, ly = y - rad * 0.3; ctx.moveTo(lx, ly);
      for (let i = 0; i < 5; i++) { lx += (i % 2 ? -16 : 20); ly += 34; ctx.lineTo(lx, ly); }
      ctx.stroke();
    }
  }
  // Stars and celestial body (terrain already tinted above).
  if (phase === 'night') {
    const rr = rng(1234);
    ctx.fillStyle = 'rgba(255,250,225,.85)';
    for (let i = 0; i < 110; i++) {
      const x = r.x + rr() * r.w, y = r.y + rr() * r.h * 0.45;
      if (Math.sin(S.t * 2 + i * 1.3) > -0.4) ctx.fillRect(x, y, 1.8, 1.8);
    }
    const mx = r.x + r.w - 54, my = r.y + 48;
    const mg = ctx.createRadialGradient(mx, my, 4, mx, my, 58);
    mg.addColorStop(0, 'rgba(244,234,210,.55)'); mg.addColorStop(1, 'rgba(244,234,210,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 58, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f4ead2'; ctx.beginPath(); ctx.arc(mx, my, 19, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(180,170,150,.7)';
    ctx.beginPath(); ctx.arc(mx - 6, my - 4, 4.4, 0, 6.29); ctx.arc(mx + 7, my + 6, 3.4, 0, 6.29);
    ctx.arc(mx + 3, my - 9, 2.6, 0, 6.29); ctx.fill();
  } else if (phase === 'dawn' || phase === 'dusk') {
    const sxp = phase === 'dawn' ? r.x + 62 : r.x + r.w - 62;
    const g = ctx.createRadialGradient(sxp, r.y + 56, 4, sxp, r.y + 56, 92);
    g.addColorStop(0, 'rgba(255,190,110,.9)'); g.addColorStop(0.32, 'rgba(255,150,80,.45)');
    g.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sxp, r.y + 56, 92, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd9a0'; ctx.beginPath(); ctx.arc(sxp, r.y + 56, 21, 0, 6.29); ctx.fill();
  }
  // Rain streaks scaled by storm intensity.
  if (S.stormK > 0.04) {
    ctx.strokeStyle = `rgba(205,230,245,${0.16 + S.stormK * 0.5})`; ctx.lineWidth = 1.5;
    ctx.beginPath();
    const n = Math.floor(S.rain.length * Math.min(1, S.stormK + 0.15));
    for (let i = 0; i < n; i++) {
      const d = S.rain[i];
      const x = r.x + (d.x % r.w), y = r.y + (d.y % r.h);
      ctx.moveTo(x, y); ctx.lineTo(x - 7 * S.stormK, y + 15 * d.s);
    }
    ctx.stroke();
  }
  // Destination edge arrow.
  if (S.active.length && !S.docked) {
    const dest = BASINS[CONTRACTS[S.active[0].id].to];
    const dx = X(dest.px), dy = Y(dest.py);
    if (dx < r.x || dx > r.x + r.w || dy < r.y || dy > r.y + r.h) {
      const cxp = Math.max(r.x + 34, Math.min(r.x + r.w - 34, dx));
      const cyp = Math.max(r.y + 34, Math.min(r.y + r.h - 34, dy));
      const ang = Math.atan2(dy - cyp, dx - cxp);
      ctx.save(); ctx.translate(cxp, cyp); ctx.rotate(ang);
      ctx.fillStyle = '#ffd254';
      ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-9, -8); ctx.lineTo(-4, 0); ctx.lineTo(-9, 8);
      ctx.closePath(); ctx.fill(); ctx.restore();
      const dist = Math.round(Math.hypot(dest.px - S.barge.x, dest.py - S.barge.y));
      haloText(ctx, `${dest.port} ${dist}m`, Math.max(r.x + 52, Math.min(r.x + r.w - 52, cxp)), cyp + 24, `bold 10.5px ${SANS}`, '#ffd254', 'center');
    }
  }
  ctx.restore();
  ctx.strokeStyle = BORDER; ctx.lineWidth = 1.6; ctx.strokeRect(r.x, r.y, r.w, r.h);
  // Dock prompt.
  if (!S.docked) {
    let best = -1, bd = 1e9;
    BASINS.forEach((b, i) => { const d = Math.hypot(b.px - S.barge.x, b.py - S.barge.y); if (d < bd) { bd = d; best = i; } });
    if (bd < 240) {
      const label = `[E] Dock at ${BASINS[best].port}`;
      ctx.font = `bold 14px ${SANS}`;
      const w = ctx.measureText(label).width + 26;
      ctx.fillStyle = 'rgba(9,30,42,.92)'; ctx.fillRect(r.x + r.w / 2 - w / 2, r.y + r.h - 44, w, 32);
      ctx.strokeStyle = GOLD; ctx.strokeRect(r.x + r.w / 2 - w / 2, r.y + r.h - 44, w, 32);
      ctx.fillStyle = '#ffd254'; ctx.textAlign = 'center';
      ctx.fillText(label, r.x + r.w / 2, r.y + r.h - 23); ctx.textAlign = 'left';
    }
  }
}

// ---------------------------------------------------------------- panels
function contractPanel(ctx, S, r, H) {
  panel(ctx, r, `CONTRACT LEDGER · ${S.done.size}/24 done · stamps ${S.stamps.size}/12`);
  ctx.font = `12px ${SANS}`; ctx.fillStyle = MUTED;
  ctx.fillText(fit(ctx, S.stamps.size >= 12 ? 'Crown seal earned — sail free, captain.'
    : `Goal: 12 harbour stamps for the Crown seal (${12 - S.stamps.size} to go).`, r.w - 20),
    r.x + 10, r.y + 43);
  let y = r.y + 62;
  if (!S.active.length) {
    ctx.fillStyle = INK; ctx.font = `12.5px ${SANS}`;
    ctx.fillText('No active contract — dock (E) and talk to a portmaster.', r.x + 10, y);
    return;
  }
  for (const c of S.active) {
    const ct = CONTRACTS[c.id], dest = BASINS[ct.to];
    const dist = Math.round(Math.hypot(dest.px - S.barge.x, dest.py - S.barge.y));
    const left = c.deadline - H.dayFloat(S);
    ctx.fillStyle = '#ffd254'; ctx.font = `bold 12.5px ${SANS}`;
    ctx.fillText(fit(ctx, `▸ ${ct.title}`, r.w - 20), r.x + 10, y);
    ctx.font = `11.5px ${SANS}`;
    ctx.fillStyle = left < 0 ? '#ff9a8a' : MUTED;
    ctx.fillText(`${ct.qty}× ${GOODS[ct.good].label} → ${dest.port} · ${dist}m · ${ct.reward} coin · ` +
      (left < 0 ? 'LATE (60% pay)' : `${left.toFixed(1)}d left`), r.x + 24, y + 15);
    y += 34;
    if (y > r.y + r.h - 12) break;
  }
}
function cargoPanel(ctx, S, r, H) {
  const used = H.holdUsed(S);
  panel(ctx, r, `HOLD ${used}/${S.holdCap} · ${S.coin} coin`);
  // Slot grid: trade goods solid, contract cargo gold-ringed.
  const slots = [];
  for (const [g, n] of Object.entries(S.cargo)) for (let i = 0; i < n; i++) slots.push({ g, contract: false });
  for (const c of S.active) for (let i = 0; i < CONTRACTS[c.id].qty; i++) slots.push({ g: CONTRACTS[c.id].good, contract: true });
  const cell = Math.min(30, (r.w - 20) / 6 - 4);
  for (let i = 0; i < S.holdCap; i++) {
    const x = r.x + 10 + (i % 6) * (cell + 4), y = r.y + 34 + Math.floor(i / 6) * (cell + 4);
    ctx.fillStyle = slots[i] ? GOODS[slots[i].g].color : 'rgba(244,234,210,.13)';
    ctx.fillRect(x, y, cell, cell);
    ctx.strokeStyle = slots[i]?.contract ? '#ffd254' : 'rgba(244,234,210,.35)';
    ctx.lineWidth = slots[i]?.contract ? 2.2 : 1;
    ctx.strokeRect(x, y, cell, cell);
    if (slots[i]) {
      ctx.fillStyle = 'rgba(20,30,36,.85)'; ctx.font = `bold ${Math.max(9, cell * 0.42)}px ${SANS}`;
      ctx.textAlign = 'center';
      ctx.fillText(GOODS[slots[i].g].label[0], x + cell / 2, y + cell / 2 + cell * 0.16);
      ctx.textAlign = 'left';
    }
  }
  let y = r.y + 34 + 2 * (cell + 4) + 18;
  ctx.font = `11.5px ${SANS}`;
  const entries = Object.entries(S.cargo);
  if (!entries.length && !S.active.length) {
    ctx.fillStyle = MUTED; ctx.fillText('Hold empty — buy cheap, sell dear.', r.x + 10, y); y += 16;
  }
  for (const [g, n] of entries.slice(0, 4)) {
    ctx.fillStyle = GOODS[g].color; ctx.fillRect(r.x + 10, y - 9, 10, 10);
    ctx.fillStyle = INK;
    ctx.fillText(`${GOODS[g].label} ×${n}`, r.x + 26, y);
    const dear = BASINS.findIndex((b) => b.demand === g);
    ctx.fillStyle = MUTED;
    ctx.fillText(`dear at ${BASINS[dear].port}`, r.x + 104, y);
    y += 16;
  }
  if (S.active.length) {
    ctx.fillStyle = '#ffd254';
    ctx.fillText(fit(ctx, `▣ contract cargo: ${S.active.map((c) => `${CONTRACTS[c.id].qty}× ${GOODS[CONTRACTS[c.id].good].label}`).join(', ')}`, r.w - 20), r.x + 10, y + 2);
  }
}
function crewPanel(ctx, S, r, H) {
  const fx = H.effects(S);
  panel(ctx, r, 'CREW OF 8 · keys 1–4 / click station');
  const effectText = [
    `speed ×${fx.speedMult.toFixed(2)}${fx.helm >= 4 ? ', storm drift held' : ''}`,
    `storm dmg ×${fx.stormDmgMult.toFixed(2)}, repair ${fx.repairRate.toFixed(2)}/s`,
    `discovery ${fx.discoveryR}m, storm sight`,
    `sell +${Math.round((fx.sellBonus - 1) * 100)}%, buy −${Math.round((1 - fx.buyDiscount) * 100)}%`,
  ];
  const rowH = Math.min(38, (r.h - 66) / 4);
  S.crewAssign.forEach((crewIdx, station) => {
    const c = CREW[crewIdx], y = r.y + 32 + station * rowH;
    ctx.fillStyle = 'rgba(244,234,210,.07)'; ctx.fillRect(r.x + 7, y, r.w - 14, rowH - 4);
    ctx.fillStyle = GOLD; ctx.font = `bold 12px ${SANS}`;
    ctx.fillText(`${station + 1} ${STATIONS[station]}`, r.x + 12, y + 15);
    ctx.fillStyle = INK; ctx.font = `bold 12px ${SANS}`;
    ctx.fillText(fit(ctx, c.name, r.w - 150), r.x + 82, y + 15);
    // Skill pips for this station.
    for (let p = 0; p < 5; p++) {
      ctx.fillStyle = p < c.skills[station] ? '#ffd254' : 'rgba(244,234,210,.22)';
      ctx.beginPath(); ctx.arc(r.x + r.w - 52 + p * 10, y + 11, 3.4, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = MUTED; ctx.font = `10.5px ${SANS}`;
    ctx.fillText(fit(ctx, `${c.role} · ${effectText[station]}`, r.w - 24), r.x + 12, y + rowH - 9);
    S.hits.push({ x: r.x + 7, y, w: r.w - 14, h: rowH - 4, action: 'crew', data: station });
  });
  const resting = CREW.filter((_, i) => !S.crewAssign.includes(i));
  ctx.fillStyle = MUTED; ctx.font = `10.5px ${SANS}`;
  wrap(ctx, 'Resting: ' + resting.map((c) => `${c.name} (${c.role})`).join(' · ') +
    (fx.cook ? ' · Cook on duty: half rations' : '') + (fx.medic ? ' · Medic on duty: morale ↑' : ''),
    r.x + 10, r.y + 32 + 4 * rowH + 13, r.w - 20, 13, 2);
}

// ------------------------------------------------------------ port panel
function portPanel(ctx, S, H) {
  const r = { x: 824, y: 50, w: 450, h: 638 };
  const b = BASINS[S.dockedBasin], fx = H.effects(S);
  panel(ctx, r, `${b.port.toUpperCase()} · ${b.name.toUpperCase()}`);
  ctx.fillStyle = '#ffd254'; ctx.font = `bold 13px ${SERIF}`;
  ctx.fillText(`${PORTMASTERS[S.dockedBasin][0]}, portmaster`, r.x + 12, r.y + 44);
  ctx.fillStyle = INK; ctx.font = `italic 12.5px ${SERIF}`;
  let y = wrap(ctx, `“${PORTMASTERS[S.dockedBasin][1]}”`, r.x + 12, r.y + 62, r.w - 24, 16, 2);
  ctx.font = `11.5px ${SANS}`; ctx.fillStyle = MUTED;
  ctx.fillText(`Produces ${GOODS[b.produce].label} (cheap) · demands ${GOODS[b.demand].label} (dear) · ` +
    `hold ${H.holdUsed(S)}/${S.holdCap} · ${S.coin} coin`, r.x + 12, y + 4);
  y += 16;
  // Market table.
  ctx.fillStyle = GOLD; ctx.font = `bold 12px ${SANS}`;
  ctx.fillText('MARKET — click a row, [ ] choose, B buy, V sell', r.x + 12, y + 14);
  y += 22;
  ctx.fillStyle = MUTED; ctx.font = `10.5px ${SANS}`;
  ctx.fillText('GOOD', r.x + 34, y + 10); ctx.fillText('BUY', r.x + 196, y + 10);
  ctx.fillText('SELL', r.x + 252, y + 10); ctx.fillText('YOU HAVE', r.x + 312, y + 10);
  y += 26;
  GOOD_KEYS.forEach((g, i) => {
    const p = priceAt(S.dockedBasin, g);
    const buy = Math.max(1, Math.round(p.buy * fx.buyDiscount));
    const sell = Math.max(1, Math.round(p.sell * fx.sellBonus));
    const rowY = y + i * 25;
    if (i === S.selectedGood) {
      ctx.fillStyle = 'rgba(217,160,60,.22)'; ctx.fillRect(r.x + 8, rowY - 14, r.w - 16, 23);
      ctx.strokeStyle = GOLD; ctx.strokeRect(r.x + 8, rowY - 14, r.w - 16, 23);
    }
    ctx.fillStyle = GOODS[g].color; ctx.fillRect(r.x + 14, rowY - 10, 12, 12);
    ctx.fillStyle = INK; ctx.font = `12.5px ${SANS}`;
    ctx.fillText(GOODS[g].label + (b.produce === g ? '  ·cheap' : b.demand === g ? '  ·dear' : ''), r.x + 34, rowY);
    ctx.fillText(String(buy), r.x + 196, rowY);
    ctx.fillStyle = sell > buy ? '#8fd08a' : INK;
    ctx.fillText(String(sell), r.x + 252, rowY);
    ctx.fillStyle = MUTED; ctx.fillText(String(S.cargo[g] || 0), r.x + 330, rowY);
    S.hits.push({ x: r.x + 8, y: rowY - 14, w: r.w - 16, h: 23, action: 'good', data: i });
  });
  y += GOOD_KEYS.length * 25 + 8;
  const button = (bx, by, bw, label, action, data) => {
    ctx.fillStyle = 'rgba(217,160,60,.18)'; ctx.fillRect(bx, by, bw, 28);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.2; ctx.strokeRect(bx, by, bw, 28);
    ctx.fillStyle = '#ffe9a8'; ctx.font = `bold 12px ${SANS}`; ctx.textAlign = 'center';
    ctx.fillText(label, bx + bw / 2, by + 18); ctx.textAlign = 'left';
    S.hits.push({ x: bx, y: by, w: bw, h: 28, action, data });
  };
  const sel = GOOD_KEYS[S.selectedGood];
  button(r.x + 12, y, 132, `Buy 1 ${GOODS[sel].label} [B]`, 'buy');
  button(r.x + 154, y, 132, `Sell 1 ${GOODS[sel].label} [V]`, 'sell');
  button(r.x + 296, y, 142, 'Close [E]', 'closePanel');
  y += 40;
  // Contracts offered here.
  ctx.fillStyle = GOLD; ctx.font = `bold 12px ${SANS}`;
  ctx.fillText(`CONTRACTS FROM ${b.port.toUpperCase()} — keys 1–3 or click Accept (max 3 active)`, r.x + 12, y + 12);
  y += 20;
  const offered = CONTRACTS.filter((c) => c.from === S.dockedBasin);
  offered.forEach((ct, i) => {
    const done = S.done.has(ct.id), active = S.active.some((a) => a.id === ct.id);
    ctx.fillStyle = 'rgba(244,234,210,.06)'; ctx.fillRect(r.x + 8, y, r.w - 16, 40);
    ctx.fillStyle = done ? '#8fd08a' : active ? '#ffd254' : INK;
    ctx.font = `bold 12px ${SANS}`;
    ctx.fillText(fit(ctx, `${i + 1}. ${ct.title}${done ? ' ✓ delivered' : active ? ' · aboard' : ''}`, r.w - 130), r.x + 14, y + 16);
    ctx.fillStyle = MUTED; ctx.font = `11px ${SANS}`;
    ctx.fillText(fit(ctx, `${ct.qty}× ${GOODS[ct.good].label} → ${BASINS[ct.to].port} · ${ct.reward} coin · ${ct.days} days` +
      (S.stamps.has(ct.to) ? '' : ' · NEW STAMP'), r.w - (done || active ? 28 : 124)), r.x + 14, y + 32);
    if (!done && !active) button(r.x + r.w - 104, y + 6, 92, 'Accept', 'accept', ct.id);
    y += 46;
  });
  y += 2;
  const repairNeed = Math.min(25, Math.ceil(100 - S.hull));
  button(r.x + 12, y, 208, repairNeed > 0 ? `Repair hull +${repairNeed} [T] · ${Math.ceil(repairNeed / 2)}c` : 'Hull sound — no repair needed', 'repair');
  button(r.x + 230, y, 208, 'Provisions +12 food [G] · 16c', 'food');
  ctx.fillStyle = MUTED; ctx.font = `11px ${SANS}`;
  ctx.fillText(`Hull ${Math.round(S.hull)}/100 · food ${Math.round(S.food)} · morale ${Math.round(S.morale)} · ` +
    `stamps ${S.stamps.size}/12 · landmarks ${S.discovered.size}/36`, r.x + 12, y + 48);
}

// ------------------------------------------------------------------ HUD
function hud(ctx, S, phase) {
  ctx.fillStyle = 'rgba(7,24,34,.97)'; ctx.fillRect(0, 0, 1280, 46);
  ctx.strokeStyle = BORDER; ctx.beginPath(); ctx.moveTo(0, 46); ctx.lineTo(1280, 46); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.font = `bold 19px ${SERIF}`;
  ctx.fillText('MONSOON LEDGER', 14, 30);
  ctx.fillStyle = MUTED; ctx.font = `10.5px ${SANS}`;
  ctx.fillText('12 basins · 36 landmarks · 24 contracts', 14, 42);
  const hh = Math.floor(S.hour), mm = Math.floor((S.hour - hh) * 60);
  const chips = [
    [`Day ${S.day} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, phase],
    [BASINS[S.basin].name, S.docked ? `docked · ${BASINS[S.dockedBasin].port}` : 'under way'],
    [`${S.coin} coin`, `food ${Math.round(S.food)}`],
    [`hull ${Math.round(S.hull)}`, `morale ${Math.round(S.morale)}`],
    [`stamps ${S.stamps.size}/12`, `landmarks ${S.discovered.size}/36`],
    [`contracts ${S.done.size}/24`, S.stormK > 0.25 ? '⚠ IN THE STORM' : S.stormK > 0.05 ? 'storm near' : 'fair water'],
  ];
  let x = 238;
  chips.forEach(([main, sub], i) => {
    const w = [128, 196, 128, 128, 150, 150][i];
    ctx.fillStyle = 'rgba(244,234,210,.06)'; ctx.fillRect(x, 6, w - 8, 34);
    ctx.fillStyle = INK;
    ctx.font = `bold 13.5px ${SANS}`;
    ctx.fillText(fit(ctx, main, w - 18), x + 8, 22);
    ctx.fillStyle = i === 5 && S.stormK > 0.25 ? '#ff9a8a' : MUTED; ctx.font = `10.5px ${SANS}`;
    ctx.fillText(fit(ctx, sub, w - 18), x + 8, 36);
    x += w;
  });
  // Hull bar under its chip.
  ctx.fillStyle = 'rgba(244,234,210,.18)'; ctx.fillRect(238 + 128 + 196 + 128 + 8, 38, 104, 3);
  ctx.fillStyle = S.hull > 45 ? '#8fd08a' : S.hull > 20 ? '#ffd254' : '#ff9a8a';
  ctx.fillRect(238 + 128 + 196 + 128 + 8, 38, 104 * Math.max(0, S.hull) / 100, 3);
}
function bottomBar(ctx, S) {
  ctx.fillStyle = 'rgba(7,24,34,.97)'; ctx.fillRect(0, 692, 1280, 28);
  ctx.strokeStyle = BORDER; ctx.beginPath(); ctx.moveTo(0, 692); ctx.lineTo(1280, 692); ctx.stroke();
  ctx.fillStyle = MUTED; ctx.font = `12px ${SANS}`;
  const text = S.panel
    ? 'Port panel: 1–3 accept contract · [ ] choose good · B buy · V sell · T repair · G provisions · E close'
    : S.docked
      ? 'WASD walk the quay · E talk to the portmaster / board · F board the barge · 1–4 crew · M chart · H help'
      : 'WASD / arrows sail · click chart or water = waypoint (click a port to steer there) · E dock · 1–4 assign crew · M chart views · H help · P pause · R restart · N sound';
  ctx.fillText(text, 14, 710);
  ctx.fillStyle = GOLD; ctx.font = `bold 12px ${SANS}`; ctx.textAlign = 'right';
  ctx.fillText(S.view === 'split' ? 'chart + barge' : S.view === 'world' ? 'full world' : 'full chart', 1266, 710);
  ctx.textAlign = 'left';
}
function toastDraw(ctx, S) {
  if (S.t > S.toast.until || !S.toast.text) return;
  ctx.font = `bold 13.5px ${SANS}`;
  const w = Math.min(700, ctx.measureText(S.toast.text).width + 36);
  const x = 640 - w / 2, y = 54;
  ctx.fillStyle = 'rgba(9,30,42,.93)'; ctx.fillRect(x, y, w, 34);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.3; ctx.strokeRect(x, y, w, 34);
  ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center';
  ctx.fillText(fit(ctx, S.toast.text, w - 24), 640, y + 22);
  ctx.textAlign = 'left';
}
function overlays(ctx, S) {
  if (S.help) {
    ctx.fillStyle = 'rgba(5,16,24,.78)'; ctx.fillRect(0, 0, 1280, 720);
    const r = { x: 250, y: 84, w: 780, h: 552 };
    panel(ctx, r, 'HOW TO CAPTAIN THE LEDGERLINE — H or Esc closes');
    ctx.fillStyle = INK; ctx.font = `13.5px ${SANS}`;
    const lines = [
      ['THE GOAL', 'Deliver cargo contracts into all 12 flood basins to collect 12 harbour stamps and earn the Crown seal. 24 contracts exist — two bound for every basin. Discover all 36 landmarks along the way.'],
      ['SAILING', 'WASD/arrows sail; Shift is full canvas. Click the chart or the water to set a waypoint — click a port and the barge steers there. Deep channels are fast, shallows crawl, banks block. E docks at a port.'],
      ['IN PORT', 'Walk the quay with WASD. E by the portmaster opens the market + contract board: 1–3 accept, [ ] choose a good, B buy, V sell, T repair, G provisions. F boards and casts off. Delivery is automatic when you dock at the destination.'],
      ['CREW OF 8', 'Keys 1–4 (or clicking a station row) cycle who holds Helm, Engine, Lookout and Ledger. Helm = speed and storm drift, Engine = storm damage and repairs, Lookout = discovery range, Ledger = prices. Cook halves rations, Medic restores morale — if they hold a station.'],
      ['STORMS & NIGHT', 'Three storm fronts wander the chart. Inside one: hull damage, morale loss, sideways drift, rain. A good engineer and navigator blunt all of it. Days run dawn → day → dusk → night; ports light their lanterns after dark.'],
      ['TRADE', 'Eight goods, twelve markets. Each basin produces one good cheap and demands another dear — the hold panel tells you where your cargo sells best. Contract cargo shares your 12 hold slots.'],
    ];
    let y = r.y + 58;
    for (const [head, body] of lines) {
      ctx.fillStyle = GOLD; ctx.font = `bold 13px ${SANS}`; ctx.fillText(head, r.x + 22, y);
      ctx.fillStyle = INK; ctx.font = `13px ${SANS}`;
      y = wrap(ctx, body, r.x + 22, y + 19, r.w - 44, 17, 3) + 14;
    }
  }
  if (S.paused && !S.help) {
    ctx.fillStyle = 'rgba(5,16,24,.62)'; ctx.fillRect(0, 0, 1280, 720);
    haloText(ctx, 'PAUSED', 640, 350, `bold 44px ${SERIF}`, GOLD, 'center');
    haloText(ctx, 'P or Esc to resume · the monsoon waits for no one else', 640, 384, `14px ${SANS}`, INK, 'center');
  }
  if (S.winShown) {
    ctx.fillStyle = 'rgba(5,16,24,.72)'; ctx.fillRect(0, 0, 1280, 720);
    const r = { x: 340, y: 168, w: 600, h: 384 };
    panel(ctx, r, '');
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.strokeRect(r.x + 8, r.y + 8, r.w - 16, r.h - 16);
    haloText(ctx, '⚜ THE CROWN SEAL ⚜', 640, r.y + 76, `bold 40px ${SERIF}`, '#ffd254', 'center');
    ctx.fillStyle = INK; ctx.font = `16px ${SERIF}`; ctx.textAlign = 'center';
    ctx.fillText('Twelve basins stamped. Every port on the monsoon', 640, r.y + 118);
    ctx.fillText('knows the Ledgerline by her lantern.', 640, r.y + 142);
    ctx.font = `bold 15px ${SANS}`; ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`Day ${S.day} · contracts delivered ${S.done.size}/24 · landmarks ${S.discovered.size}/36`, 640, r.y + 192);
    ctx.fillText(`coin ${S.coin} · earned ${S.earned} · hull ${Math.round(S.hull)} · crew of 8, all singing`, 640, r.y + 220);
    // Stamp row.
    BASINS.forEach((b, i) => {
      const x = 640 - 11 * 24 + i * 48, y = r.y + 268;
      ctx.fillStyle = S.stamps.has(i) ? GOLD : 'rgba(244,234,210,.15)';
      ctx.beginPath(); ctx.arc(x, y, 19, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#20303a'; ctx.font = `bold 11px ${SANS}`;
      ctx.fillText(b.port.split(' ').map((w) => w[0]).join('').slice(0, 2), x, y + 4);
    });
    ctx.fillStyle = MUTED; ctx.font = `13.5px ${SANS}`;
    ctx.fillText('C — keep sailing the twelve basins    ·    R — new ledger', 640, r.y + 330);
    ctx.textAlign = 'left';
  }
}

export function draw(ctx, S, terrain, H) {
  S.hits = [];
  const phase = H.phaseName(S.hour);
  const L = layoutFor(S.view);
  ctx.fillStyle = '#0b2432'; ctx.fillRect(0, 0, 1280, 720);
  if (S.view === 'split') {
    panel(ctx, L.chartPanel, '');
    ctx.fillStyle = GOLD; ctx.font = `bold 15px ${SERIF}`;
    ctx.fillText('THE MONSOON CHART — 12 basins · 36 landmarks', L.chartPanel.x + 12, L.chartPanel.y + 24);
    ctx.fillStyle = MUTED; ctx.font = `11px ${SANS}`;
    ctx.fillText('gold route = contract · red dots = ports · click a port to steer',
      L.chartPanel.x + 12, L.chartPanel.y + 40);
    drawChart(ctx, S, terrain, L.chart, phase, false);
    // Stamp strip under the chart.
    const sy = L.chart.y + L.chart.h + 34;
    ctx.fillStyle = MUTED; ctx.font = `bold 11px ${SANS}`;
    ctx.fillText(`HARBOUR STAMPS ${S.stamps.size}/12`, L.chart.x + 2, sy - 14);
    BASINS.forEach((b, i) => {
      const x = L.chart.x + 128 + i * 54;
      ctx.fillStyle = S.stamps.has(i) ? GOLD : 'rgba(244,234,210,.14)';
      ctx.beginPath(); ctx.arc(x, sy - 4, 15, 0, 6.29); ctx.fill();
      ctx.strokeStyle = 'rgba(217,160,60,.7)'; ctx.stroke();
      ctx.fillStyle = S.stamps.has(i) ? '#20303a' : MUTED; ctx.font = `bold 9.5px ${SANS}`;
      ctx.textAlign = 'center';
      ctx.fillText(b.port.split(' ').map((w) => w[0]).join('').slice(0, 2), x, sy);
      ctx.font = `8.5px ${SANS}`; ctx.fillStyle = MUTED;
      ctx.fillText(fit(ctx, b.port, 52), x, sy + 24);
      ctx.textAlign = 'left';
    });
    drawViewport(ctx, S, terrain, L, phase, H);
    contractPanel(ctx, S, L.contract, H);
    cargoPanel(ctx, S, L.cargo, H);
    crewPanel(ctx, S, L.crew, H);
  } else if (S.view === 'world') {
    drawViewport(ctx, S, terrain, L, phase, H);
    if (!S.panel) {
      contractPanel(ctx, S, { x: 16, y: 60, w: 372, h: 118 }, H);
      crewPanel(ctx, S, { x: 16, y: 470, w: 340, h: 208 }, H);
      cargoPanel(ctx, S, { x: 1010, y: 470, w: 254, h: 208 }, H);
    }
  } else {
    drawChart(ctx, S, terrain, L.chart, phase, true);
    haloText(ctx, 'THE MONSOON CHART — all 12 basins, 36 landmarks, 3 storms', L.chart.x + 14, L.chart.y + 26,
      `bold 15px ${SERIF}`, '#ffe9a8');
    contractPanel(ctx, S, L.contract, H);
    cargoPanel(ctx, S, L.cargo, H);
    crewPanel(ctx, S, L.crew, H);
  }
  if (S.panel && S.docked) portPanel(ctx, S, H);
  hud(ctx, S, phase);
  bottomBar(ctx, S);
  toastDraw(ctx, S);
  overlays(ctx, S);
}
