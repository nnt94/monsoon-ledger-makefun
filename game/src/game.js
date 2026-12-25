// MONSOON LEDGER — game state, simulation, input and synth audio.
// Twelve flood basins, 36 landmarks, 24 cargo contracts, 8 crew,
// 3 living storm fronts, one barge. Rendering lives in render.js.
import { BASINS, LANDMARKS, CONTRACTS, CREW, STATIONS, GOODS, GOOD_KEYS, priceAt } from './data.js';
import { buildTerrain, basinAt, waterSpeed, waterDist } from './world.js';
import { draw, layoutFor } from './render.js';

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const statusEl = document.getElementById('status');
const terrain = buildTerrain();
const START_BASIN = 4; // Reed Delta / Reedhaven

function freshState() {
  const home = BASINS[START_BASIN];
  return {
    view: 'split', paused: false, help: false, won: false, winShown: false,
    muted: false, t: 0, day: 1, hour: 7.5,
    barge: { x: home.px + 30, y: home.py + 120, vx: 0, vy: 0, heading: Math.PI / 2 },
    avatar: { x: home.px, y: home.py + 40, dir: 1, moving: false },
    docked: false, dockedBasin: -1, panel: false, dialogue: '',
    coin: 260, food: 42, hull: 100, morale: 78,
    cargo: { rice: 2, tea: 2 }, holdCap: 12, selectedGood: 0,
    active: [{ id: 0, deadline: 1 + CONTRACTS[0].days }], // Auntie Rue loaded you at dawn
    done: new Set(), failed: new Set(),
    stamps: new Set([START_BASIN]),
    discovered: new Set([12]), // Reedhaven Lighthouse, home water
    crewAssign: [0, 1, 3, 2], // Helm Mara, Engine Tobin, Lookout Juno, Ledger Sefina
    storms: [
      { x: 3350, y: 2350, r: 470, heading: 2.6, speed: 26, phase: 0 },
      { x: 4550, y: 1380, r: 400, heading: 3.6, speed: 22, phase: 2.1 },
      { x: 330, y: 290, r: 360, heading: 0.7, speed: 19, phase: 4.2 },
    ],
    waypoint: { x: BASINS[5].px, y: BASINS[5].py, label: 'Glassport' },
    toast: { text: 'Dawn at Reedhaven — rice for Glassport. Follow the gold route.', until: 9 },
    basin: START_BASIN, hits: [], shake: 0, earned: 0, delivered: 0,
    rain: Array.from({ length: 130 }, (_, i) => ({ x: (i * 173) % 1280, y: (i * 97) % 720, s: 0.6 + (i % 7) / 9 })),
    wake: [],
  };
}
let S = freshState();

// ---- derived crew effects -------------------------------------------
export function effects(s = S) {
  const skill = (station) => CREW[s.crewAssign[station]].skills[station];
  const assigned = new Set(s.crewAssign);
  const cook = assigned.has(4), medic = assigned.has(5);
  return {
    helm: skill(0), engine: skill(1), lookout: skill(2), ledger: skill(3),
    speedMult: 0.85 + skill(0) * 0.07,
    stormDmgMult: 1.25 - skill(1) * 0.13,
    repairRate: skill(1) * 0.05,
    discoveryR: 190 + skill(2) * 38,
    sellBonus: 1 + (skill(3) - 2) * 0.04,
    buyDiscount: 1 - (skill(3) - 2) * 0.03,
    foodMult: cook ? 0.55 : 1,
    moraleRegen: (cook ? 0.05 : 0) + (medic ? 0.11 : 0),
    cook, medic,
  };
}
export const dayFloat = (s = S) => s.day + s.hour / 24;
export const holdUsed = (s = S) =>
  Object.values(s.cargo).reduce((a, n) => a + n, 0) +
  s.active.reduce((a, c) => a + CONTRACTS[c.id].qty, 0);
export function phaseName(hour) {
  if (hour >= 5.5 && hour < 8.5) return 'dawn';
  if (hour >= 8.5 && hour < 17.5) return 'day';
  if (hour >= 17.5 && hour < 20) return 'dusk';
  return 'night';
}
function toast(text, secs = 5) {
  S.toast = { text, until: S.t + secs };
  if (statusEl) statusEl.textContent = text;
}

// ---- audio: tiny WebAudio synth, starts on first interaction -------
let AC = null, master = null, rainGain = null;
function audio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = S.muted ? 0 : 0.5; master.connect(AC.destination);
    const len = AC.sampleRate * 2, buf = AC.createBuffer(1, len, AC.sampleRate);
    const d = buf.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.03 * w) / 1.03; d[i] = last * 2.6; }
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
    const filt = AC.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 900;
    rainGain = AC.createGain(); rainGain.gain.value = 0.015;
    src.connect(filt).connect(rainGain).connect(master); src.start();
  } catch { AC = null; }
}
function tone(freq, dur = 0.18, type = 'sine', vol = 0.16, when = 0) {
  if (!AC || S.muted) return;
  const o = AC.createOscillator(), g = AC.createGain(), t0 = AC.currentTime + when;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g).connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
const sfx = {
  click: () => tone(660, 0.07, 'triangle', 0.08),
  coin: () => { tone(988, 0.12, 'triangle', 0.14); tone(1319, 0.2, 'triangle', 0.14, 0.09); },
  bell: () => { tone(784, 0.5, 'sine', 0.16); tone(1175, 0.4, 'sine', 0.08, 0.02); },
  horn: () => tone(196, 0.55, 'sawtooth', 0.07),
  thud: () => tone(82, 0.25, 'sine', 0.22),
  discover: () => { tone(880, 0.16, 'sine', 0.12); tone(1175, 0.24, 'sine', 0.12, 0.12); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.16, i * 0.16)),
};

// ---- actions ---------------------------------------------------------
function cycleCrew(station) {
  const cur = S.crewAssign[station];
  for (let step = 1; step <= CREW.length; step++) {
    const next = (cur + step) % CREW.length;
    const other = S.crewAssign.indexOf(next);
    if (other === -1) { S.crewAssign[station] = next; break; }
    if (step === CREW.length) break;
    // swap with the station that crew currently holds, but only when
    // cycling would otherwise be blocked for a full loop: skip instead
    if (next === cur) break;
    continue;
  }
  // If every other crew is assigned (never with 8 crew / 4 stations),
  // fall back to a swap so the key always does something visible.
  if (S.crewAssign[station] === cur) {
    const next = (cur + 1) % CREW.length;
    const other = S.crewAssign.indexOf(next);
    if (other !== -1) S.crewAssign[other] = cur;
    S.crewAssign[station] = next;
  }
  const c = CREW[S.crewAssign[station]];
  toast(`${STATIONS[station]}: ${c.name} (${c.role}) — ${c.trait}.`, 3.5);
  sfx.click();
}
function nearestPort(x, y) {
  let best = -1, bd = 1e9;
  BASINS.forEach((b, i) => { const d = Math.hypot(b.px - x, b.py - y); if (d < bd) { bd = d; best = i; } });
  return { idx: best, dist: bd };
}
function dock(basinIdx) {
  const b = BASINS[basinIdx];
  S.docked = true; S.dockedBasin = basinIdx; S.panel = false;
  S.barge.x = b.px + 40; S.barge.y = b.py + 105; S.barge.vx = S.barge.vy = 0;
  S.avatar.x = b.px - 30; S.avatar.y = b.py + 34;
  S.waypoint = null;
  sfx.horn();
  // Deliver any contracts bound here.
  const arriving = S.active.filter((c) => CONTRACTS[c.id].to === basinIdx);
  for (const c of arriving) {
    const ct = CONTRACTS[c.id];
    S.active = S.active.filter((a) => a.id !== c.id);
    S.done.add(c.id); S.delivered++;
    const late = dayFloat() > c.deadline;
    const pay = late ? Math.round(ct.reward * 0.6) : ct.reward;
    S.coin += pay; S.earned += pay; S.morale = Math.min(100, S.morale + 6);
    const newStamp = !S.stamps.has(basinIdx);
    S.stamps.add(basinIdx);
    toast(`Delivered “${ct.title}” at ${b.port}: +${pay} coin${late ? ' (late, 60%)' : ''}` +
          `${newStamp ? ` · ${b.name} stamp ${S.stamps.size}/12` : ''}.`, 7);
    sfx.coin();
  }
  if (!arriving.length) toast(`Docked at ${b.port}, ${b.name}. Walk the quay — E talks to the portmaster, F boards.`, 5);
  if (S.stamps.size >= 12 && !S.won) {
    S.won = true; S.winShown = true; sfx.win();
    toast('Twelve harbour stamps — the Crown seal is yours, captain!', 10);
  }
}
function undock() {
  S.docked = false; S.panel = false; S.dockedBasin = -1;
  S.barge.y += 46; S.barge.heading = Math.PI / 2;
  toast('Cast off. WASD sails, click sets a waypoint, M changes the chart.', 4);
  sfx.horn();
}
export function acceptContract(id) {
  const ct = CONTRACTS[id];
  if (!S.docked || ct.from !== S.dockedBasin) return false;
  if (S.done.has(id) || S.active.some((c) => c.id === id)) return false;
  if (S.active.length >= 3) { toast('Ledger full — three contracts at a time, captain.', 4); return false; }
  if (holdUsed() + ct.qty > S.holdCap) { toast(`Hold too full: “${ct.title}” needs ${ct.qty} free slots.`, 4); return false; }
  S.active.push({ id, deadline: dayFloat() + ct.days });
  S.waypoint = { x: BASINS[ct.to].px, y: BASINS[ct.to].py, label: BASINS[ct.to].port };
  toast(`Contract taken: ${ct.qty}× ${GOODS[ct.good].label} to ${BASINS[ct.to].port} — ${ct.reward} coin, ${ct.days} days.`, 6);
  sfx.bell();
  return true;
}
function trade(kind) {
  if (!S.docked || S.dockedBasin < 0) return;
  const good = GOOD_KEYS[S.selectedGood];
  const p = priceAt(S.dockedBasin, good), fx = effects();
  if (kind === 'buy') {
    const cost = Math.max(1, Math.round(p.buy * fx.buyDiscount));
    if (S.coin < cost) { toast(`Not enough coin for ${GOODS[good].label} (${cost}).`, 3.5); return; }
    if (holdUsed() >= S.holdCap) { toast('Hold is full — sell something first.', 3.5); return; }
    S.coin -= cost; S.cargo[good] = (S.cargo[good] || 0) + 1;
    toast(`Bought 1× ${GOODS[good].label} for ${cost} coin at ${BASINS[S.dockedBasin].port}.`, 3);
  } else {
    if (!S.cargo[good]) { toast(`No ${GOODS[good].label} in the hold to sell.`, 3.5); return; }
    const gain = Math.max(1, Math.round(p.sell * fx.sellBonus));
    S.cargo[good]--; if (!S.cargo[good]) delete S.cargo[good];
    S.coin += gain;
    toast(`Sold 1× ${GOODS[good].label} for ${gain} coin at ${BASINS[S.dockedBasin].port}.`, 3);
  }
  sfx.coin();
}
function service(kind) {
  if (!S.docked) return;
  if (kind === 'repair') {
    const need = Math.min(25, Math.ceil(100 - S.hull));
    const cost = Math.ceil(need / 2);
    if (need <= 0) { toast('Hull is sound already.', 3); return; }
    if (S.coin < cost) { toast(`Repairs need ${cost} coin.`, 3.5); return; }
    S.coin -= cost; S.hull = Math.min(100, S.hull + need);
    toast(`Shipwrights patch the hull +${need} for ${cost} coin.`, 4);
  } else {
    if (S.coin < 16) { toast('Provisions cost 16 coin.', 3.5); return; }
    S.coin -= 16; S.food += 12;
    toast('Loaded 12 food. Old Bako approves of the salt pork.', 4);
  }
  sfx.click();
}

// ---- simulation ------------------------------------------------------
const keys = new Set();
function stormAt(x, y) {
  let worst = 0, storm = null;
  for (const st of S.storms) {
    const d = Math.hypot(st.x - x, st.y - y);
    const k = Math.max(0, 1 - d / st.r);
    if (k > worst) { worst = k; storm = st; }
  }
  return { k: worst, storm };
}
function update(dt) {
  S.t += dt;
  S.hour += dt / 12; // one game hour = 12 seconds
  while (S.hour >= 24) { S.hour -= 24; S.day++; toast(`Day ${S.day} on the monsoon ledger.`, 4); }
  const fx = effects();
  // Storms wander and bounce off the world edge.
  for (const st of S.storms) {
    st.heading += Math.sin(S.t * 0.05 + st.phase) * 0.11 * dt;
    st.x += Math.cos(st.heading) * st.speed * dt;
    st.y += Math.sin(st.heading) * st.speed * dt;
    if (st.x < 320 || st.x > 4480) st.heading = Math.PI - st.heading;
    if (st.y < 300 || st.y > 2900) st.heading = -st.heading;
    st.x = Math.max(200, Math.min(4600, st.x));
    st.y = Math.max(180, Math.min(3020, st.y));
  }
  // Food & morale.
  S.food = Math.max(0, S.food - dt * 0.055 * fx.foodMult);
  if (S.food <= 0) S.morale = Math.max(0, S.morale - dt * 0.3);
  else S.morale = Math.min(96, S.morale + dt * fx.moraleRegen);
  // Contract deadlines (soft: late delivery pays 60%, shown in tracker).
  const here = S.docked ? S.avatar : S.barge;
  const newBasin = basinAt(here.x, here.y);
  if (newBasin !== S.basin) {
    S.basin = newBasin;
    toast(`${BASINS[newBasin].name} — ${BASINS[newBasin].blurb}`, 4.5);
  }
  // Landmark discovery.
  LANDMARKS.forEach((lm, i) => {
    if (!S.discovered.has(i) && Math.hypot(lm.x - here.x, lm.y - here.y) < fx.discoveryR) {
      S.discovered.add(i); S.coin += 5;
      toast(`Landmark discovered: ${lm.name} (${S.discovered.size}/36) · +5 coin chart fee.`, 5);
      sfx.discover();
    }
  });
  const storm = stormAt(S.barge.x, S.barge.y);
  S.stormK = S.docked ? storm.k * 0.4 : storm.k;
  if (rainGain) rainGain.gain.value += ((0.012 + S.stormK * 0.16) - rainGain.gain.value) * 0.04;
  S.shake = S.stormK > 0.25 && !S.docked ? S.stormK * 5 : 0;

  if (!S.docked) {
    const b = S.barge;
    let ax = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    let ay = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    if ((ax || ay) && S.waypoint) S.waypoint = null;
    if (!ax && !ay && S.waypoint) {
      const dx = S.waypoint.x - b.x, dy = S.waypoint.y - b.y, d = Math.hypot(dx, dy);
      if (d < 56) { toast(`Reached ${S.waypoint.label || 'waypoint'}. E docks at a port.`, 4); S.waypoint = null; }
      else { ax = dx / d; ay = dy / d; }
    }
    const boost = keys.has('shift') ? 1.3 : 1;
    const moraleMult = S.morale < 25 ? 0.78 : 1;
    const maxSpeed = 248 * fx.speedMult * moraleMult * boost * (1 - storm.k * 0.28);
    b.vx += ax * 300 * dt; b.vy += ay * 300 * dt;
    // Storm drift pushes the barge sideways off its heading.
    if (storm.storm && storm.k > 0) {
      const drift = storm.k * 62 * (1.15 - fx.helm * 0.11);
      b.vx += Math.cos(storm.storm.heading + Math.PI / 2) * drift * dt;
      b.vy += Math.sin(storm.storm.heading + Math.PI / 2) * drift * dt;
      S.hull = Math.max(0, S.hull - dt * 0.95 * storm.k * fx.stormDmgMult);
      S.morale = Math.max(0, S.morale - dt * 0.45 * storm.k);
      if (Math.random() < dt * 0.5) sfx.thud();
    } else if (S.hull < 100 && S.food > 0) {
      S.hull = Math.min(100, S.hull + dt * fx.repairRate);
    }
    b.vx *= Math.pow(0.42, dt); b.vy *= Math.pow(0.42, dt);
    const sp = Math.hypot(b.vx, b.vy);
    const water = waterSpeed(b.x, b.y);
    const cap = maxSpeed * Math.max(0.35, water);
    if (sp > cap) { b.vx *= cap / sp; b.vy *= cap / sp; }
    // Move, sliding along banks: deep water only, shallows crawl.
    const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
    if (waterSpeed(nx, ny) > 0) { b.x = nx; b.y = ny; }
    else if (waterSpeed(nx, b.y) > 0) { b.x = nx; b.vy *= 0.4; }
    else if (waterSpeed(b.x, ny) > 0) { b.y = ny; b.vx *= 0.4; }
    else { b.vx *= 0.5; b.vy *= 0.5; }
    b.x = Math.max(40, Math.min(4760, b.x));
    b.y = Math.max(40, Math.min(3160, b.y));
    if (sp > 14) b.heading = Math.atan2(b.vy, b.vx);
    if (sp > 40 && Math.random() < 0.7) {
      S.wake.push({ x: b.x - Math.cos(b.heading) * 34, y: b.y - Math.sin(b.heading) * 34, life: 1 });
    }
    if (S.hull <= 0) {
      const port = nearestPort(b.x, b.y);
      S.coin = Math.max(0, S.coin - 60); S.hull = 42; S.morale = Math.max(0, S.morale - 10);
      toast(`Hull stove in! Towed to ${BASINS[port.idx].port}, −60 coin salvage.`, 8);
      dock(port.idx);
    }
  } else {
    // Walking the quay.
    const a = S.avatar;
    let ax = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    let ay = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    if (S.panel) { ax = 0; ay = 0; }
    const len = Math.hypot(ax, ay) || 1;
    const speed = keys.has('shift') ? 300 : 205;
    a.moving = !!(ax || ay);
    if (a.moving) {
      a.x += (ax / len) * speed * dt; a.y += (ay / len) * speed * dt;
      if (ax) a.dir = Math.sign(ax);
      const port = BASINS[S.dockedBasin];
      const d = Math.hypot(a.x - port.px, a.y - port.py);
      if (d > 360) { a.x = port.px + (a.x - port.px) / d * 360; a.y = port.py + (a.y - port.py) / d * 360; }
    }
  }
  S.wake = S.wake.filter((w) => (w.life -= dt * 0.7) > 0);
  for (const drop of S.rain) {
    drop.y += (520 + drop.s * 380) * dt * (0.25 + S.stormK);
    drop.x -= 190 * dt * S.stormK;
    if (drop.y > 730) { drop.y = -8; drop.x = Math.random() * 1320; }
    if (drop.x < -10) drop.x = 1290;
  }
}

// ---- input -----------------------------------------------------------
function pressE() {
  audio();
  if (S.help) { S.help = false; return; }
  if (!S.docked) {
    const port = nearestPort(S.barge.x, S.barge.y);
    if (port.dist < 240) dock(port.idx);
    else toast(`No port in reach — nearest is ${BASINS[port.idx].port}, ${Math.round(port.dist)}m off. Click it on the chart.`, 4);
    return;
  }
  if (S.panel) { S.panel = false; return; }
  const port = BASINS[S.dockedBasin];
  const npcDist = Math.hypot(S.avatar.x - (port.px - 46), S.avatar.y - (port.py - 118));
  const bargeDist = Math.hypot(S.avatar.x - S.barge.x, S.avatar.y - S.barge.y);
  if (npcDist < 150) {
    S.panel = true;
    sfx.bell();
  } else if (bargeDist < 130) undock();
  else toast(`Walk to the portmaster by the houses (E), or to your barge (E/F to board).`, 4);
}
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) { keys.add(k); return; }
  keys.add(k); audio();
  if (k === 'm') { S.view = S.view === 'split' ? 'world' : S.view === 'world' ? 'chart' : 'split'; sfx.click(); }
  else if (k === 'h') S.help = !S.help;
  else if (k === 'p') S.paused = !S.paused;
  else if (k === 'escape') { if (S.panel) S.panel = false; else if (S.help) S.help = false; else S.paused = !S.paused; }
  else if (k === 'n') { S.muted = !S.muted; if (master) master.gain.value = S.muted ? 0 : 0.5; toast(S.muted ? 'Sound off.' : 'Sound on.', 2.5); }
  else if (k === 'r') { const view = S.view; S = freshState(); S.view = view; toast('New ledger, new dawn at Reedhaven.', 4); }
  else if (k === 'c' && S.winShown) S.winShown = false;
  else if (k === 'e') pressE();
  else if (k === 'f' && S.docked && !S.panel) undock();
  else if (['1', '2', '3', '4'].includes(k)) {
    if (S.panel && S.docked) {
      const here = CONTRACTS.filter((c) => c.from === S.dockedBasin && !S.done.has(c.id) &&
        !S.active.some((a) => a.id === c.id));
      const pick = here[Number(k) - 1];
      if (pick) acceptContract(pick.id);
    } else cycleCrew(Number(k) - 1);
  }
  else if (S.panel && k === '[') S.selectedGood = (S.selectedGood + GOOD_KEYS.length - 1) % GOOD_KEYS.length;
  else if (S.panel && k === ']') S.selectedGood = (S.selectedGood + 1) % GOOD_KEYS.length;
  else if (S.panel && k === 'b') trade('buy');
  else if (S.panel && k === 'v') trade('sell');
  else if (S.panel && k === 't') service('repair');
  else if (S.panel && k === 'g') service('food');
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
cv.addEventListener('pointerdown', (e) => {
  audio();
  const rect = cv.getBoundingClientRect();
  const x = (e.clientX - rect.left) * 1280 / rect.width;
  const y = (e.clientY - rect.top) * 720 / rect.height;
  for (const hit of S.hits) {
    if (x >= hit.x && x <= hit.x + hit.w && y >= hit.y && y <= hit.y + hit.h) {
      if (hit.action === 'crew') cycleCrew(hit.data);
      else if (hit.action === 'accept') acceptContract(hit.data);
      else if (hit.action === 'good') { S.selectedGood = hit.data; sfx.click(); }
      else if (hit.action === 'buy') trade('buy');
      else if (hit.action === 'sell') trade('sell');
      else if (hit.action === 'repair') service('repair');
      else if (hit.action === 'food') service('food');
      else if (hit.action === 'closePanel') S.panel = false;
      return;
    }
  }
  if (S.docked || S.paused || S.help) return;
  const L = layoutFor(S.view);
  const toWorld = (r, scale, camX, camY) => ({
    x: camX + (x - r.x) / scale, y: camY + (y - r.y) / scale,
  });
  let target = null;
  if (L.chart && x >= L.chart.x && x <= L.chart.x + L.chart.w && y >= L.chart.y && y <= L.chart.y + L.chart.h) {
    target = { x: (x - L.chart.x) / L.chart.w * 4800, y: (y - L.chart.y) / L.chart.h * 3200 };
  } else if (L.view && x >= L.view.x && x <= L.view.x + L.view.w && y >= L.view.y && y <= L.view.y + L.view.h) {
    const cam = camera(L);
    target = toWorld(L.view, L.scale, cam.x, cam.y);
  }
  if (!target) return;
  const port = nearestPort(target.x, target.y);
  if (port.dist < 210) {
    S.waypoint = { x: BASINS[port.idx].px, y: BASINS[port.idx].py + 70, label: BASINS[port.idx].port };
    toast(`Steering for ${BASINS[port.idx].port}, ${BASINS[port.idx].name}.`, 3.5);
  } else if (waterDist(target.x, target.y) < 150) {
    S.waypoint = { x: target.x, y: target.y, label: 'waypoint' };
  } else toast('That is dry land, captain — pick water or a port.', 3.5);
  sfx.click();
});
export function camera(L) {
  const focus = S.docked ? S.avatar : S.barge;
  const vw = L.view.w / L.scale, vh = L.view.h / L.scale;
  return {
    x: Math.max(0, Math.min(4800 - vw, focus.x - vw / 2)),
    y: Math.max(0, Math.min(3200 - vh, focus.y - vh / 2)),
  };
}

// ---- screenshot presets (?shot=1..4, used for the dossier renders) --
function applyShot(n) {
  if (n === 1) { /* default dawn split chart, storm on the horizon */ }
  if (n === 2) {
    S.view = 'world'; S.hour = 18.35; S.day = 3; S.hull = 81; S.coin = 512;
    S.barge.x = BASINS[7].px - 290; S.barge.y = BASINS[7].py + 62; S.barge.heading = -0.42; S.basin = 7;
    S.storms[0].x = S.barge.x + 260; S.storms[0].y = S.barge.y - 190;
    S.active = [{ id: 11, deadline: 3 + 4.2 }];
    S.cargo = { copper: 2, silk: 1, tea: 2 };
    S.stamps = new Set([4, 5, 6, 9, 10]);
    S.discovered = new Set([0, 3, 6, 9, 12, 13, 15, 16, 18, 21, 22, 27, 28, 30]);
    S.waypoint = { x: BASINS[11].px, y: BASINS[11].py, label: 'Crown Quay' };
    S.toast = { text: 'Storm front over the Basalt Channels — hold her steady!', until: 99 };
  }
  if (n === 3) {
    S.view = 'world'; S.hour = 10.2; S.day = 2; S.coin = 438;
    dock(5); S.panel = true;
    S.avatar.x = BASINS[5].px - 20; S.avatar.y = BASINS[5].py - 84;
    S.cargo = { rice: 1, tea: 2, silk: 1 };
    S.active = [{ id: 3, deadline: 2 + 2.6 }];
    S.stamps = new Set([4, 5, 8]);
    S.discovered = new Set([12, 13, 15, 16, 17, 24, 25]); S.basin = 5;
    S.selectedGood = 5; // glass, cheap here
    S.toast = { text: '', until: 0 };
  }
  if (n === 4) {
    S.view = 'world'; S.hour = 21.6; S.day = 6; S.coin = 894; S.hull = 88;
    S.barge.x = BASINS[11].px - 370; S.barge.y = BASINS[11].py + 52; S.barge.heading = -0.3; S.basin = 11;
    S.storms[0].x = 1500; S.storms[0].y = 2600;
    S.active = [{ id: 9, deadline: 6 + 1.8 }];
    S.cargo = { iron: 1, silk: 2, medicine: 1 };
    S.stamps = new Set([0, 1, 2, 3, 4, 5, 6, 7, 9]);
    S.discovered = new Set(Array.from({ length: 36 }, (_, i) => i).filter((i) => ![2, 5, 8].includes(i)));
    S.waypoint = { x: BASINS[11].px, y: BASINS[11].py, label: 'Crown Quay' };
    S.toast = { text: 'Night approach to Crown Quay — nine stamps in, three basins to go.', until: 99 };
  }
}
const shot = Number(new URLSearchParams(location.search).get('shot') || 0);
if (shot >= 1 && shot <= 4) applyShot(shot);

// ---- main loop -------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!S.paused && !S.help && !S.winShown) update(dt);
  else S.t += dt * 0.2;
  draw(ctx, S, terrain, { effects, holdUsed, phaseName, dayFloat, camera });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Playtest / inspection surface (not advertised in-game).
window.__game = {
  counts: { basins: BASINS.length, landmarks: LANDMARKS.length,
            contracts: CONTRACTS.length, crew: CREW.length, goods: GOOD_KEYS.length },
  summary: () => ({
    view: S.view, docked: S.docked, dockedBasin: S.dockedBasin, panel: S.panel,
    barge: { x: Math.round(S.barge.x), y: Math.round(S.barge.y) },
    avatar: { x: Math.round(S.avatar.x), y: Math.round(S.avatar.y) },
    coin: S.coin, food: Math.round(S.food), hull: Math.round(S.hull * 10) / 10,
    morale: Math.round(S.morale), day: S.day, hour: Math.round(S.hour * 100) / 100,
    phase: phaseName(S.hour), basin: BASINS[S.basin].name,
    cargo: { ...S.cargo }, holdUsed: holdUsed(), holdCap: S.holdCap,
    active: S.active.map((c) => c.id), done: [...S.done],
    stamps: S.stamps.size, discovered: S.discovered.size,
    crewAssign: [...S.crewAssign], effects: effects(),
    stormK: Math.round((S.stormK || 0) * 100) / 100,
    waypoint: S.waypoint ? S.waypoint.label : null,
    won: S.won, toast: S.toast.text,
  }),
  state: () => S,
  teleport: (x, y) => { S.barge.x = x; S.barge.y = y; S.barge.vx = S.barge.vy = 0; },
  setHour: (h) => { S.hour = h; },
  setView: (v) => { S.view = v; },
  acceptContract,
  priceAt,
  stormOnBarge: () => { S.storms[0].x = S.barge.x; S.storms[0].y = S.barge.y; S.storms[0].speed = 0; },
  stormAway: () => { S.storms.forEach((st, i) => { st.x = 400 + i * 300; st.y = 300; st.speed = 0; }); },
};
