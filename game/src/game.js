// MONSOON LEDGER — skeleton build: chart + barge movement.
// Full world (12 basins / 36 landmarks / 24 contracts / 8 crew) lands
// in data.js + world.js + render.js in the next commits.
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const barge = { x: 640, y: 430, vx: 0, vy: 0, heading: -Math.PI / 2 };
const keys = new Set();
addEventListener('keydown', (e) => keys.add(e.key.toLowerCase()));
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const ax = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  const ay = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
  barge.vx += ax * 260 * dt; barge.vy += ay * 260 * dt;
  barge.vx *= 0.92; barge.vy *= 0.92;
  barge.x = Math.max(30, Math.min(1250, barge.x + barge.vx * dt));
  barge.y = Math.max(60, Math.min(680, barge.y + barge.vy * dt));
  if (Math.abs(barge.vx) + Math.abs(barge.vy) > 4) barge.heading = Math.atan2(barge.vy, barge.vx);
  ctx.fillStyle = '#17556b'; ctx.fillRect(0, 0, 1280, 720);
  ctx.strokeStyle = 'rgba(255,255,255,.08)';
  for (let i = 0; i < 40; i++) {
    ctx.beginPath();
    ctx.arc((i * 173) % 1280, 80 + (i * 97) % 600, 26 + (i % 5) * 9, 0, 6.29);
    ctx.stroke();
  }
  ctx.save(); ctx.translate(barge.x, barge.y); ctx.rotate(barge.heading);
  ctx.fillStyle = '#7a4a24'; ctx.beginPath();
  ctx.moveTo(26, 0); ctx.lineTo(-20, -11); ctx.lineTo(-26, 0); ctx.lineTo(-20, 11);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8dcc0'; ctx.fillRect(-12, -8, 18, 16);
  ctx.fillStyle = '#c33d2e'; ctx.fillRect(2, -3, 16, 6);
  ctx.restore();
  ctx.fillStyle = '#f4ead2'; ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('MONSOON LEDGER — 12 flood basins · 36 landmarks · 24 cargo contracts', 28, 40);
  ctx.font = '15px Georgia, serif';
  ctx.fillText('WASD / arrows sail the barge · full chart, crew, cargo and storms loading in the next build', 28, 66);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__game = { summary: () => ({ x: barge.x, y: barge.y }), counts: { basins: 12, landmarks: 36, contracts: 24, crew: 8 } };
