// MONSOON LEDGER world geometry + pre-rendered terrain.
// The whole 4800x3200 world is painted once onto an offscreen canvas
// at half scale; the chart scales it down, the barge viewport crops
// it. Rivers connect neighbouring ports on the basin grid.
import { BASINS, LANDMARKS, WORLD } from './data.js';

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function basinAt(x, y) {
  const col = Math.max(0, Math.min(3, Math.floor(x / 1200)));
  const row = Math.max(0, Math.min(2, Math.floor(y / 1067)));
  return BASINS.findIndex((b) => b.col === col && b.row === row);
}

// River network: one curved channel between each pair of neighbouring
// ports, sampled into points for drawing and for water-distance tests.
export const RIVER_SEGMENTS = [];
for (let i = 0; i < BASINS.length; i++) {
  for (let j = i + 1; j < BASINS.length; j++) {
    const a = BASINS[i], b = BASINS[j];
    if (Math.abs(a.col - b.col) + Math.abs(a.row - b.row) !== 1) continue;
    const mx = (a.px + b.px) / 2, my = (a.py + b.py) / 2;
    const dx = b.px - a.px, dy = b.py - a.py;
    const len = Math.hypot(dx, dy) || 1;
    const bend = ((i * 37 + j * 17) % 5 - 2) * 88;
    const cx = mx - (dy / len) * bend, cy = my + (dx / len) * bend;
    const pts = [];
    for (let t = 0; t <= 1.0001; t += 0.04) {
      const u = 1 - t;
      pts.push([u * u * a.px + 2 * u * t * cx + t * t * b.px,
                u * u * a.py + 2 * u * t * cy + t * t * b.py]);
    }
    RIVER_SEGMENTS.push({ a: i, b: j, cx, cy, pts });
  }
}
const WATER_PTS = RIVER_SEGMENTS.flatMap((s) => s.pts);

// Distance to the nearest navigable water centreline (or port lake).
export function waterDist(x, y) {
  let best = 1e9;
  for (const [px, py] of WATER_PTS) {
    const d = (px - x) * (px - x) + (py - y) * (py - y);
    if (d < best) best = d;
  }
  for (const b of BASINS) {
    const d = Math.hypot(b.px - x, b.py - y) - 150;
    if (d * d < best && d > 0) best = d * d;
    else if (d <= 0) return 0;
  }
  return Math.sqrt(best);
}
// 1.15 deep channel, 1.0 normal, 0.5 shallows, 0 = bank (blocked).
export function waterSpeed(x, y) {
  const d = waterDist(x, y);
  if (d < 42) return 1.15;
  if (d < 80) return 1.0;
  if (d < 108) return 0.5;
  return 0;
}

const TS = 0.5; // terrain pre-render scale
export const TERRAIN_SCALE = TS;

function basinQuad(b) {
  // Jittered shared grid corners so basin borders wander like watersheds.
  const corner = (gx, gy) => {
    const r = rng(gx * 131 + gy * 977 + 7);
    const jx = gx === 0 || gx === 4 ? 0 : (r() - 0.5) * 220;
    const jy = gy === 0 || gy === 3 ? 0 : (r() - 0.5) * 200;
    return [gx * 1200 + jx, gy * 1067 + jy];
  };
  return [corner(b.col, b.row), corner(b.col + 1, b.row),
          corner(b.col + 1, b.row + 1), corner(b.col, b.row + 1)];
}

function texture(ctx, b, quad) {
  const r = rng(b.col * 1000 + b.row * 100 + 42);
  ctx.save();
  ctx.beginPath();
  quad.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath(); ctx.clip();
  const X = () => b.col * 1200 + r() * 1200;
  const Y = () => b.row * 1067 + r() * 1067;
  const blob = (x, y, rad, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.29); ctx.fill(); };
  switch (b.terrain) {
    case 'terraces':
      for (let i = 9; i > 0; i--) {
        ctx.strokeStyle = i % 2 ? 'rgba(70,110,50,.55)' : 'rgba(230,209,137,.6)';
        ctx.lineWidth = 26;
        ctx.beginPath(); ctx.arc(b.cx - 150, b.cy - 100, i * 78, 0.3, 3.4); ctx.stroke();
      }
      for (let i = 0; i < 130; i++) blob(X(), Y(), 3 + r() * 6, 'rgba(60,100,45,.5)');
      break;
    case 'gorge':
      for (let i = 0; i < 46; i++) {
        ctx.strokeStyle = `rgba(${90 + r() * 60},${45 + r() * 30},25,.45)`;
        ctx.lineWidth = 5 + r() * 14;
        const y = b.row * 1067 + i * 24 + r() * 10;
        ctx.beginPath(); ctx.moveTo(b.col * 1200, y);
        ctx.bezierCurveTo(b.col * 1200 + 400, y - 40, b.col * 1200 + 800, y + 40, b.col * 1200 + 1200, y - 20);
        ctx.stroke();
      }
      for (let i = 0; i < 60; i++) blob(X(), Y(), 4 + r() * 9, 'rgba(94,143,123,.55)');
      break;
    case 'karst':
      for (let i = 0; i < 42; i++) {
        const x = X(), y = Y(), h = 70 + r() * 150, w = 34 + r() * 44;
        ctx.fillStyle = 'rgba(84,110,92,.9)';
        ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x - w * 0.3, y - h);
        ctx.lineTo(x + w * 0.35, y - h * 0.92); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(190,215,190,.5)';
        ctx.beginPath(); ctx.moveTo(x - w * 0.3, y - h); ctx.lineTo(x + w * 0.35, y - h * 0.92);
        ctx.lineTo(x + w * 0.1, y); ctx.lineTo(x - w * 0.45, y); ctx.closePath(); ctx.fill();
      }
      for (let i = 0; i < 26; i++) blob(X(), Y(), 30 + r() * 70, 'rgba(240,248,240,.16)');
      break;
    case 'teak': case 'mangrove':
      for (let i = 0; i < 340; i++) {
        const x = X(), y = Y(), s = 12 + r() * 26;
        ctx.fillStyle = b.terrain === 'teak' ? `rgba(${34 + r() * 30},${84 + r() * 40},40,.85)`
                                             : `rgba(${26 + r() * 26},${92 + r() * 44},62,.9)`;
        ctx.beginPath(); ctx.arc(x, y, s, 0, 6.29); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,220,.14)';
        ctx.beginPath(); ctx.arc(x - s * 0.3, y - s * 0.35, s * 0.45, 0, 6.29); ctx.fill();
      }
      break;
    case 'reed':
      for (let i = 0; i < 420; i++) {
        const x = X(), y = Y();
        ctx.strokeStyle = `rgba(${120 + r() * 60},${150 + r() * 50},70,.7)`;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 8, y - 16 - r() * 22); ctx.stroke();
      }
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = 'rgba(232,220,170,.8)';
        ctx.fillRect(X(), Y(), 44 + r() * 50, 16 + r() * 12);
      }
      break;
    case 'glasswater':
      for (let i = 0; i < 60; i++) blob(X(), Y(), 40 + r() * 110, 'rgba(214,238,230,.5)');
      for (let i = 0; i < 200; i++) blob(X(), Y(), 1.6 + r() * 2.6, 'rgba(255,255,255,.85)');
      for (let i = 0; i < 50; i++) blob(X(), Y(), 8 + r() * 20, 'rgba(120,180,170,.4)');
      break;
    case 'lotus':
      for (let i = 0; i < 90; i++) blob(X(), Y(), 26 + r() * 70, 'rgba(140,190,160,.45)');
      for (let i = 0; i < 260; i++) {
        const x = X(), y = Y();
        blob(x, y, 7 + r() * 10, 'rgba(70,140,90,.8)');
        if (r() < 0.55) blob(x, y - 4, 4.5 + r() * 4, 'rgba(231,158,192,.95)');
      }
      break;
    case 'basalt':
      for (let i = 0; i < 130; i++) {
        const x = X(), y = Y(), w = 10 + r() * 20, h = 24 + r() * 58;
        ctx.fillStyle = `rgba(${52 + r() * 30},${60 + r() * 30},${68 + r() * 30},.92)`;
        ctx.fillRect(x - w / 2, y - h, w, h);
        ctx.fillStyle = 'rgba(210,225,230,.35)'; ctx.fillRect(x - w / 2, y - h, w, 5);
      }
      break;
    case 'amber':
      for (let i = 0; i < 30; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(224,191,114,.55)' : 'rgba(170,125,55,.4)';
        ctx.fillRect(b.col * 1200, b.row * 1067 + i * 36, 1200, 18);
      }
      for (let i = 0; i < 300; i++) blob(X(), Y(), 2 + r() * 3.4, 'rgba(255,230,160,.8)');
      break;
    case 'thunder':
      for (let i = 0; i < 380; i++) {
        const x = X(), y = Y();
        ctx.strokeStyle = `rgba(${90 + r() * 50},${120 + r() * 40},60,.75)`;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 6, y - 14, x + 14, y - 20 - r() * 14); ctx.stroke();
      }
      for (let i = 0; i < 16; i++) blob(X(), Y(), 60 + r() * 120, 'rgba(70,84,110,.20)');
      break;
    case 'crown': {
      const g = ctx.createRadialGradient(b.px, b.py, 60, b.px, b.py, 760);
      g.addColorStop(0, 'rgba(255,226,150,.75)'); g.addColorStop(1, 'rgba(255,226,150,0)');
      ctx.fillStyle = g; ctx.fillRect(b.col * 1200, b.row * 1067, 1200, 1067);
      for (let i = 0; i < 120; i++) blob(X(), Y(), 3 + r() * 6, 'rgba(122,46,58,.35)');
      break;
    }
  }
  ctx.restore();
}

// One landmark structure, drawn in world units at (x, y), ~90px tall.
export function drawStructure(ctx, kind, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(20,40,40,.28)';
  ctx.beginPath(); ctx.ellipse(0, 26, 44, 11, 0, 0, 6.29); ctx.fill();
  const box = (bx, by, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(bx, by, w, h); };
  const roof = (bx, by, w, h, c) => { ctx.fillStyle = c; ctx.beginPath();
    ctx.moveTo(bx - 4, by); ctx.lineTo(bx + w / 2, by - h); ctx.lineTo(bx + w + 4, by); ctx.closePath(); ctx.fill(); };
  switch (kind) {
    case 'lighthouse':
      box(-13, -78, 26, 104, '#e8e2d2'); box(-13, -58, 26, 16, '#c33d2e'); box(-13, -26, 26, 16, '#c33d2e');
      box(-10, -96, 20, 18, '#2e3a44'); roof(-12, -96, 24, 14, '#c33d2e');
      ctx.fillStyle = '#ffd977'; ctx.beginPath(); ctx.arc(0, -87, 6, 0, 6.29); ctx.fill(); break;
    case 'crane':
      ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(-30, 26); ctx.lineTo(0, -70); ctx.lineTo(30, 26);
      ctx.moveTo(0, -70); ctx.lineTo(58, -52); ctx.moveTo(0, -70); ctx.lineTo(-40, -40); ctx.stroke();
      ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(52, -54); ctx.lineTo(52, -14); ctx.stroke();
      box(38, -14, 28, 24, '#a8743c'); box(38, -14, 28, 6, '#7a5228'); break;
    case 'market':
      for (let i = -1; i <= 1; i++) {
        box(i * 36 - 15, -6, 30, 32, '#8a6a44');
        roof(i * 36 - 17, -6, 34, 18, ['#c33d2e', '#2e7a8a', '#d9a03c'][i + 1]);
        box(i * 36 - 11, 6, 22, 8, '#e8dcc0');
      } break;
    case 'dam':
      box(-62, -34, 124, 58, '#7b8791'); box(-62, -34, 124, 10, '#9aa7b1');
      box(-16, -24, 32, 48, '#4a5a66');
      ctx.fillStyle = 'rgba(190,230,240,.9)';
      ctx.beginPath(); ctx.moveTo(-14, 24); ctx.lineTo(14, 24); ctx.lineTo(30, 52); ctx.lineTo(-30, 52); ctx.closePath(); ctx.fill();
      box(-56, -58, 22, 24, '#5c6670'); roof(-58, -58, 26, 12, '#3a4650');
      box(34, -58, 22, 24, '#5c6670'); roof(32, -58, 26, 12, '#3a4650'); break;
    case 'observatory':
      box(-30, -16, 60, 42, '#d8d2c2');
      ctx.fillStyle = '#3e6a7a'; ctx.beginPath(); ctx.arc(0, -16, 32, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#2e3a44'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(4, -34); ctx.lineTo(38, -62); ctx.stroke();
      ctx.fillStyle = '#ffd977'; ctx.beginPath(); ctx.arc(40, -64, 5, 0, 6.29); ctx.fill(); break;
    case 'wreck':
      ctx.save(); ctx.rotate(-0.16);
      ctx.fillStyle = '#6a4a30'; ctx.beginPath();
      ctx.moveTo(-58, 10); ctx.lineTo(58, 10); ctx.lineTo(36, 32); ctx.lineTo(-40, 32); ctx.closePath(); ctx.fill();
      box(-4, -64, 7, 74, '#5a3d26');
      ctx.fillStyle = 'rgba(232,220,192,.9)'; ctx.beginPath();
      ctx.moveTo(3, -60); ctx.lineTo(38, -8); ctx.lineTo(3, -8); ctx.closePath(); ctx.fill();
      ctx.restore(); break;
    case 'shrine':
      box(-34, -52, 10, 78, '#a8322e'); box(24, -52, 10, 78, '#a8322e');
      box(-48, -66, 96, 12, '#c33d2e'); box(-38, -40, 76, 8, '#c33d2e');
      box(-14, -8, 28, 34, '#e8dcc0'); roof(-18, -8, 36, 16, '#7a2e3a');
      ctx.fillStyle = '#ffd977'; ctx.beginPath(); ctx.arc(0, 6, 5, 0, 6.29); ctx.fill(); break;
    case 'mill':
      box(-18, -52, 36, 78, '#c9b48a');
      roof(-22, -52, 44, 20, '#8a5a33');
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 6;
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + 0.6;
        ctx.beginPath(); ctx.moveTo(0, -58); ctx.lineTo(Math.cos(a) * 44, -58 + Math.sin(a) * 44); ctx.stroke();
      }
      ctx.fillStyle = '#6a4a2a'; ctx.beginPath(); ctx.arc(0, -58, 6, 0, 6.29); ctx.fill(); break;
    case 'tower':
      box(-17, -84, 34, 110, '#8a7a62'); box(-22, -96, 44, 14, '#6a5a44');
      box(-8, -70, 16, 20, '#ffd977'); roof(-22, -96, 44, 18, '#7a2e3a'); break;
    case 'bridge':
      ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(0, 34, 66, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = '#6a4a2a';
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 26, 26 - Math.abs(i) * -6); ctx.lineTo(i * 26, -6 - (2 - Math.abs(i)) * 12); ctx.stroke(); }
      box(-72, 8, 14, 30, '#7b8791'); box(58, 8, 14, 30, '#7b8791'); break;
    case 'statue':
      box(-30, 2, 60, 24, '#9aa7b1'); box(-20, -18, 40, 20, '#b7c2ca');
      ctx.fillStyle = '#d9a03c'; ctx.beginPath(); ctx.arc(0, -58, 13, 0, 6.29); ctx.fill();
      box(-9, -46, 18, 30, '#d9a03c');
      ctx.strokeStyle = '#d9a03c'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(-8, -40); ctx.lineTo(-34, -62); ctx.moveTo(8, -40); ctx.lineTo(36, -30); ctx.stroke();
      box(30, -44, 26, 16, '#7a2e3a'); break;
    case 'falls':
      ctx.fillStyle = '#6a7a72'; ctx.beginPath();
      ctx.moveTo(-52, 26); ctx.lineTo(-30, -66); ctx.lineTo(30, -66); ctx.lineTo(52, 26); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(200,235,245,.95)';
      ctx.beginPath(); ctx.moveTo(-13, -66); ctx.lineTo(13, -66); ctx.lineTo(20, 30); ctx.lineTo(-20, 30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      ctx.beginPath(); ctx.ellipse(0, 34, 36, 9, 0, 0, 6.29); ctx.fill(); break;
    case 'grove':
      box(-7, -30, 14, 56, '#5a3d26');
      for (const [ox, oy, rad, c] of [[0, -62, 44, '#2e6a44'], [-34, -38, 30, '#3a7d50'], [34, -40, 32, '#35734a'], [0, -84, 28, '#478a58']]) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(ox, oy, rad, 0, 6.29); ctx.fill();
      }
      ctx.fillStyle = '#ffd977';
      for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(-30 + i * 10, -52 + (i % 3) * 14, 3.4, 0, 6.29); ctx.fill(); }
      break;
    case 'kiln':
      ctx.fillStyle = '#a85f3f'; ctx.beginPath(); ctx.arc(0, 24, 40, Math.PI, 0); ctx.fill();
      box(22, -62, 15, 52, '#8a4a30');
      ctx.fillStyle = 'rgba(240,240,240,.55)';
      ctx.beginPath(); ctx.arc(34, -76, 11, 0, 6.29); ctx.arc(46, -92, 15, 0, 6.29); ctx.fill();
      box(-13, -2, 26, 28, '#3a2620');
      ctx.fillStyle = '#ffb84d'; ctx.beginPath(); ctx.arc(0, 16, 8, 0, 6.29); ctx.fill(); break;
    case 'bell':
      box(-16, -80, 32, 106, '#b8a888'); roof(-22, -80, 44, 22, '#7a2e3a');
      box(-12, -72, 24, 34, '#4a3d2e');
      ctx.fillStyle = '#d9a03c'; ctx.beginPath();
      ctx.moveTo(-11, -44); ctx.quadraticCurveTo(0, -74, 11, -44); ctx.closePath(); ctx.fill();
      box(-5, -16, 10, 42, '#5a4632'); break;
    case 'beacon':
      ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(0, -84); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        ctx.lineWidth = 3.4; ctx.strokeStyle = '#c47a45';
        ctx.beginPath(); ctx.moveTo(-20 + i * 4, -30 - i * 22); ctx.lineTo(20 - i * 4, -30 - i * 22); ctx.stroke();
      }
      ctx.fillStyle = '#bfe3ff'; ctx.beginPath(); ctx.arc(0, -92, 10, 0, 6.29); ctx.fill();
      ctx.strokeStyle = 'rgba(160,210,255,.8)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, -92, 17, 0, 6.29); ctx.stroke(); break;
    case 'terraces':
      for (let i = 0; i < 5; i++) {
        box(-64 + i * 9, 14 - i * 17, 128 - i * 18, 15, i % 2 ? '#8fb45e' : '#a8c46a');
        box(-64 + i * 9, 14 - i * 17, 128 - i * 18, 4, 'rgba(150,210,220,.75)');
      } break;
    case 'mine':
      ctx.fillStyle = '#7a5a40'; ctx.beginPath();
      ctx.moveTo(-56, 26); ctx.lineTo(-26, -52); ctx.lineTo(30, -52); ctx.lineTo(56, 26); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e2018'; ctx.beginPath(); ctx.arc(0, 26, 24, Math.PI, 0); ctx.fill();
      box(28, 8, 30, 18, '#6a4a2a');
      ctx.fillStyle = '#5e8f7b'; ctx.beginPath(); ctx.arc(36, 6, 7, 0, 6.29); ctx.arc(48, 4, 8, 0, 6.29); ctx.fill(); break;
    case 'garden':
      for (let i = 0; i < 5; i++) box(-58, -34 + i * 15, 116, 9, i % 2 ? '#5c9c5a' : '#7ab56a');
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = i % 3 ? '#c45a6a' : '#ffd977';
        ctx.beginPath(); ctx.arc(-50 + (i * 37) % 104, -30 + (i % 5) * 15, 3.6, 0, 6.29); ctx.fill();
      } break;
    case 'arch':
      box(-46, -58, 16, 84, '#c9b07d'); box(30, -58, 16, 84, '#c9b07d');
      box(-58, -78, 116, 20, '#d9a03c'); box(-58, -58, 116, 7, '#7a2e3a');
      ctx.fillStyle = '#7a2e3a'; ctx.beginPath(); ctx.arc(0, -68, 8, 0, 6.29); ctx.fill(); break;
    default:
      box(-20, -40, 40, 66, '#c9b48a'); roof(-24, -40, 48, 20, '#8a5a33');
  }
  ctx.restore();
}

function drawPortTown(ctx, b, idx) {
  const r = rng(idx * 733 + 19);
  // Dock planks reaching into the lake.
  ctx.strokeStyle = '#7a5a38'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(b.px - 130, b.py + 58); ctx.lineTo(b.px + 130, b.py + 58); ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(60,40,20,.6)';
  for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(b.px + i * 20, b.py + 50); ctx.lineTo(b.px + i * 20, b.py + 66); ctx.stroke(); }
  // Houses on the bank arc north of the dock.
  const roofs = ['#a8322e', '#2e7a8a', '#d9a03c', '#7a2e3a', '#4a6a8a'];
  for (let i = 0; i < 15; i++) {
    const a = Math.PI * 1.2 + (i / 14) * Math.PI * 0.6 + (r() - 0.5) * 0.1;
    const rad = 215 + (i % 3) * 55 + r() * 26;
    const x = b.px + Math.cos(a) * rad, y = b.py + Math.sin(a) * rad * 0.72 - 18;
    const w = 34 + r() * 22, h = 26 + r() * 18;
    ctx.fillStyle = 'rgba(20,40,40,.25)';
    ctx.beginPath(); ctx.ellipse(x, y + h / 2 + 4, w * 0.62, 7, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = ['#e8dcc0', '#dfcfae', '#d4c096'][i % 3];
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = roofs[(idx + i) % roofs.length];
    ctx.beginPath(); ctx.moveTo(x - w / 2 - 5, y - h / 2); ctx.lineTo(x, y - h / 2 - 17);
    ctx.lineTo(x + w / 2 + 5, y - h / 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd977'; ctx.fillRect(x - 4, y - 3, 8, 10);
  }
  // Moored skiffs.
  for (let i = 0; i < 4; i++) {
    const x = b.px - 105 + i * 68 + r() * 18, y = b.py + 92 + r() * 26;
    ctx.fillStyle = ['#8a5a33', '#2e7a8a', '#a8322e', '#5c8a4a'][i];
    ctx.beginPath(); ctx.moveTo(x - 24, y); ctx.lineTo(x + 24, y); ctx.lineTo(x + 15, y + 11);
    ctx.lineTo(x - 15, y + 11); ctx.closePath(); ctx.fill();
  }
}

export function buildTerrain() {
  const cv = document.createElement('canvas');
  cv.width = WORLD.w * TS; cv.height = WORLD.h * TS;
  const ctx = cv.getContext('2d');
  ctx.scale(TS, TS);
  ctx.fillStyle = '#1d5a6e'; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  for (const b of BASINS) {
    const quad = basinQuad(b);
    const g = ctx.createLinearGradient(b.col * 1200, b.row * 1067, b.col * 1200 + 1200, b.row * 1067 + 1067);
    g.addColorStop(0, b.land2); g.addColorStop(1, b.land);
    ctx.fillStyle = g;
    ctx.beginPath();
    quad.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath(); ctx.fill();
    texture(ctx, b, quad);
  }
  // Basin borders: soft watershed lines.
  ctx.strokeStyle = 'rgba(255,246,220,.35)'; ctx.lineWidth = 3; ctx.setLineDash([14, 10]);
  for (const b of BASINS) {
    const quad = basinQuad(b);
    ctx.beginPath();
    quad.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath(); ctx.stroke();
  }
  ctx.setLineDash([]);
  // Rivers: sandy bank, deep channel, bright flow line.
  const strokeRiver = (width, style) => {
    ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const s of RIVER_SEGMENTS) {
      const a = BASINS[s.a], b = BASINS[s.b];
      ctx.beginPath(); ctx.moveTo(a.px, a.py);
      ctx.quadraticCurveTo(s.cx, s.cy, b.px, b.py); ctx.stroke();
    }
    for (const b of BASINS) {
      ctx.fillStyle = style;
      ctx.beginPath(); ctx.ellipse(b.px, b.py, width * 0.95, width * 0.7, 0, 0, 6.29); ctx.fill();
    }
  };
  strokeRiver(216, '#d8c690');
  strokeRiver(186, '#2a7a94');
  strokeRiver(142, '#3593ad');
  strokeRiver(84, '#47a8c2');
  ctx.strokeStyle = 'rgba(220,245,250,.5)'; ctx.lineWidth = 5; ctx.setLineDash([26, 34]);
  for (const s of RIVER_SEGMENTS) {
    const a = BASINS[s.a], b = BASINS[s.b];
    ctx.beginPath(); ctx.moveTo(a.px, a.py);
    ctx.quadraticCurveTo(s.cx, s.cy, b.px, b.py); ctx.stroke();
  }
  ctx.setLineDash([]);
  // Landmarks then port towns on top.
  for (const lm of LANDMARKS) drawStructure(ctx, lm.kind, lm.x, lm.y, lm.great ? 1.15 : 0.92);
  BASINS.forEach((b, i) => drawPortTown(ctx, b, i));
  return cv;
}
