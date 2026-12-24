// traffic.js — Lalu lintas kota: becak, angkot, pejalan kaki, kucing kampung,
// dan kereta yang lewat di perlintasan Stasiun Tugu. Semua bergerak di atas
// graf jalan (world.js) atau mengembara di distriknya; tabrakan = melambat.
import { ROAD_NODES, ROAD_EDGES } from './world.js';
import { makeRng } from './random.js';

export function createTraffic(seed) {
  const rng = makeRng(seed);
  const traffic = { becak: [], angkot: [], walkers: [], cats: [], train: null, time: 0 };
  const edgeList = ROAD_EDGES.filter((e) => e[2] !== 'alley');

  // Becak: lambat, mengayuh di jalan utama.
  for (let i = 0; i < 5; i++) {
    const [a, b] = edgeList[rng.int(0, edgeList.length - 1)];
    traffic.becak.push(makeRoadMover(rng, a, b, rng.range(26, 40), 20, 'becak'));
  }
  // Angkot: sedang, bolak-balik trayek.
  for (let i = 0; i < 4; i++) {
    const [a, b] = edgeList[rng.int(0, edgeList.length - 1)];
    traffic.angkot.push(makeRoadMover(rng, a, b, rng.range(70, 95), 26, 'angkot'));
  }
  // Pejalan kaki: mengembara di sekitar pasar + kauman + alun-alun.
  const walkSpots = [
    { x: 1500, y: 700, r: 220 }, { x: 2400, y: 1200, r: 200 }, { x: 900, y: 1300, r: 240 },
  ];
  for (let i = 0; i < 10; i++) {
    const spot = walkSpots[i % walkSpots.length];
    traffic.walkers.push({
      x: spot.x + rng.range(-spot.r, spot.r), y: spot.y + rng.range(-spot.r, spot.r),
      angle: rng.range(0, Math.PI * 2), speed: rng.range(18, 34),
      homeX: spot.x, homeY: spot.y, homeR: spot.r,
      color: rng.pick(['#e26d8d', '#2fa8a0', '#ef8f3c', '#d9a441', '#7fae56', '#8a5a33']),
      pause: 0,
    });
  }
  // Kucing kampung: mengembara pelan di Kauman + pasar, kadang duduk.
  for (let i = 0; i < 4; i++) {
    const spot = i < 2 ? { x: 2400, y: 1200, r: 180 } : { x: 1500, y: 700, r: 200 };
    traffic.cats.push({
      x: spot.x + rng.range(-spot.r, spot.r), y: spot.y + rng.range(-spot.r, spot.r),
      angle: rng.range(0, Math.PI * 2), speed: rng.range(10, 22),
      homeX: spot.x, homeY: spot.y, homeR: spot.r,
      color: rng.pick(['#222222', '#e8a34c', '#f2f2f2', '#8a5a33']),
      pause: rng.range(0, 3), sitting: rng.chance(0.4),
    });
  }
  // Kereta: lewat perlintasan Stasiun Tugu tiap ~26 detik.
  traffic.train = { x: 2620, y: 300, dir: 1, speed: 420, active: false, timer: 6, warn: 0 };
  return traffic;
}

function makeRoadMover(rng, a, b, speed, radius, kind) {
  return {
    from: a, to: b, t: rng.next(), speed, radius, kind,
    x: 0, y: 0, angle: 0, color: kind === 'angkot' ? rng.pick(['#2fa8a0', '#ef8f3c', '#e26d8d']) : '#7a5230',
  };
}

// Gerakkan satu kendaraan di ruas jalannya; di ujung, pilih ruas lanjut acak.
function stepRoadMover(m, dt, rng) {
  const a = ROAD_NODES[m.from]; const b = ROAD_NODES[m.to];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  m.t += (m.speed * dt) / len;
  if (m.t >= 1) {
    // Sampai simpul: pilih ruas keluar (bukan ruas yang baru dilewati).
    const exits = ROAD_EDGES.filter((e) => (e[0] === m.to || e[1] === m.to) && e[2] !== 'alley');
    const next = exits.length ? exits[Math.floor(rng.next() * exits.length)] : [m.to, m.from];
    m.from = m.to;
    m.to = next[0] === m.to ? next[1] : next[0];
    m.t = 0;
  }
  const na = ROAD_NODES[m.from]; const nb = ROAD_NODES[m.to];
  m.x = na.x + (nb.x - na.x) * m.t;
  m.y = na.y + (nb.y - na.y) * m.t;
  m.angle = Math.atan2(nb.y - na.y, nb.x - na.x);
}

function stepWanderer(w, dt, rng) {
  if (w.pause > 0) { w.pause -= dt; return; }
  w.x += Math.cos(w.angle) * w.speed * dt;
  w.y += Math.sin(w.angle) * w.speed * dt;
  if (Math.hypot(w.x - w.homeX, w.y - w.homeY) > w.homeR) {
    w.angle = Math.atan2(w.homeY - w.y, w.homeX - w.x);
  }
  if (rng.next() < dt * 0.25) w.angle += rng.range(-1.2, 1.2);
  if (rng.next() < dt * 0.08) w.pause = rng.range(1, 4);
}

export function updateTraffic(traffic, dt, rng) {
  traffic.time += dt;
  for (const m of [...traffic.becak, ...traffic.angkot]) stepRoadMover(m, dt, rng);
  for (const w of traffic.walkers) stepWanderer(w, dt, rng);
  for (const c of traffic.cats) {
    if (c.sitting) {
      if (rng.next() < dt * 0.1) { c.sitting = false; c.pause = 0; }
    } else {
      stepWanderer(c, dt, rng);
      if (rng.next() < dt * 0.06) c.sitting = true;
    }
  }
  // Kereta: hitung mundur, bunyi peringatan, lalu melintas vertikal di x=2620.
  const train = traffic.train;
  if (!train.active) {
    train.timer -= dt;
    if (train.timer <= 3 && train.timer > 0) train.warn = 3 - train.timer;
    if (train.timer <= 0) {
      train.active = true;
      train.y = train.dir > 0 ? 200 : 1700;
      train.warn = 0;
    }
  } else {
    train.y += train.speed * train.dir * dt;
    if (train.dir > 0 && train.y > 1750) { train.active = false; train.timer = 26; train.dir = -1; }
    if (train.dir < 0 && train.y < 150) { train.active = false; train.timer = 26; train.dir = 1; }
  }
}

// Tabrakan driver vs lalu lintas: kembalikan objek yang ditabrak (atau null).
// Pejalan kaki/kucing tidak "menabrak" keras — driver melambat + mereka menghindar.
export function trafficCollision(traffic, x, y, r) {
  for (const m of [...traffic.becak, ...traffic.angkot]) {
    if (Math.hypot(x - m.x, y - m.y) < r + m.radius) return { kind: m.kind, x: m.x, y: m.y, hard: true };
  }
  for (const w of traffic.walkers) {
    if (Math.hypot(x - w.x, y - w.y) < r + 14) return { kind: 'walker', x: w.x, y: w.y, hard: false };
  }
  for (const c of traffic.cats) {
    if (!c.sitting && Math.hypot(x - c.x, y - c.y) < r + 12) return { kind: 'cat', x: c.x, y: c.y, hard: false };
  }
  return null;
}

// Apakah kereta sedang melintas di perlintasan (zona bahaya)?
export function trainAtCrossing(traffic) {
  const t = traffic.train;
  return t.active && Math.abs(t.y - 980) < 320;
}
