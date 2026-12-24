// world.js — Definisi kota Yogyakarta: simpul jalan, ruas jalan, bangunan,
// pepohonan, dan rute GPS (Dijkstra di atas graf jalan) + horizon Merapi.
// Semua koordinat dunia (WORLD_W x WORLD_H) — peta di map.js menggambar data
// yang sama, jadi peta selalu cocok dengan dunia.
import { DISTRICTS, LANDMARKS, WORLD_W, WORLD_H } from './config.js';

// Simpul jalan (graf). Setiap pesanan menunjuk ke satu simpul tujuan.
export const ROAD_NODES = {
  pangkalan: { x: 900, y: 1420, label: 'Pangkalan Ojek' },
  alunTimur: { x: 1240, y: 1300, label: 'Alun-alun Timur' },
  pasarGerbang: { x: 1500, y: 980, label: 'Gerbang Pasar' },
  pasar: { x: 1500, y: 700, label: 'Pasar Beringharjo' },
  masjid: { x: 1690, y: 620, label: 'Masjid Agung' },
  kaumanGerbang: { x: 2080, y: 1200, label: 'Gerbang Kauman' },
  kauman: { x: 2400, y: 1200, label: 'Kampung Kauman' },
  gang: { x: 2380, y: 1180, label: 'Gang Kauman' },
  stasiun: { x: 2620, y: 880, label: 'Stasiun Tugu' },
  candiGerbang: { x: 2980, y: 700, label: 'Gerbang Candi' },
  candi: { x: 3200, y: 620, label: 'Candi Prambanan' },
  sawahJunction: { x: 900, y: 1820, label: 'Simpang Sawah' },
  sawah: { x: 760, y: 2080, label: 'Warung Sawah' },
  spbu: { x: 640, y: 1960, label: 'SPBU Sawah' },
  pantaiJunction: { x: 2050, y: 1820, label: 'Simpang Pantai' },
  pantai: { x: 2050, y: 2260, label: 'Pantai Parangtritis' },
  pelabuhan: { x: 2500, y: 2300, label: 'Pelabuhan' },
  selatan: { x: 1500, y: 2100, label: 'Jalan Selatan' },
};

// Ruas jalan antar simpul (graf tak berarah). 'alley' = gang sempit (jalan pintas).
export const ROAD_EDGES = [
  ['pangkalan', 'alunTimur'], ['alunTimur', 'pasarGerbang'], ['pasarGerbang', 'pasar'],
  ['pasar', 'masjid'], ['pasarGerbang', 'kaumanGerbang'], ['kaumanGerbang', 'kauman'],
  ['kauman', 'gang', 'alley'], ['kauman', 'stasiun'], ['stasiun', 'candiGerbang'],
  ['candiGerbang', 'candi'], ['pangkalan', 'sawahJunction'], ['sawahJunction', 'sawah'],
  ['sawahJunction', 'spbu'], ['sawahJunction', 'selatan'], ['selatan', 'pantaiJunction'],
  ['pantaiJunction', 'pantai'], ['pantaiJunction', 'pelabuhan'], ['pantai', 'pelabuhan'],
  ['alunTimur', 'pantaiJunction'], ['kaumanGerbang', 'pantaiJunction'],
];

export function roadGraph() {
  const graph = new Map();
  for (const id of Object.keys(ROAD_NODES)) graph.set(id, []);
  for (const [a, b, kind] of ROAD_EDGES) {
    const na = ROAD_NODES[a]; const nb = ROAD_NODES[b];
    const dist = Math.hypot(nb.x - na.x, nb.y - na.y);
    graph.get(a).push({ to: b, dist, kind: kind || 'main' });
    graph.get(b).push({ to: a, dist, kind: kind || 'main' });
  }
  return graph;
}

// Rute GPS: jalur terpendek (Dijkstra) dari simpul terdekat posisi ke simpul tujuan.
// Mengembalikan daftar titik dunia [x, y] — digambar kuning di jalan + minimap + peta.
export function gpsRoute(fromX, fromY, toNodeId) {
  const graph = roadGraph();
  let startId = null; let best = Infinity;
  for (const [id, n] of Object.entries(ROAD_NODES)) {
    const d = Math.hypot(n.x - fromX, n.y - fromY);
    if (d < best) { best = d; startId = id; }
  }
  const dist = new Map(); const prev = new Map(); const done = new Set();
  for (const id of graph.keys()) dist.set(id, Infinity);
  dist.set(startId, 0);
  while (true) {
    let cur = null; let curD = Infinity;
    for (const [id, d] of dist) if (!done.has(id) && d < curD) { cur = id; curD = d; }
    if (cur === null) break;
    done.add(cur);
    if (cur === toNodeId) break;
    for (const e of graph.get(cur)) {
      const nd = curD + e.dist;
      if (nd < dist.get(e.to)) { dist.set(e.to, nd); prev.set(e.to, cur); }
    }
  }
  const path = [];
  let cur = toNodeId;
  while (cur !== undefined) { path.unshift(cur); cur = prev.get(cur); if (cur === startId) { path.unshift(cur); break; } }
  if (path[0] !== startId) path.unshift(startId);
  const points = [{ x: fromX, y: fromY }];
  for (const id of path) points.push({ x: ROAD_NODES[id].x, y: ROAD_NODES[id].y });
  return points;
}

// Jarak rute GPS (dipakai bonus ketepatan + estimasi waktu).
export function gpsRouteLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return total;
}

// Bangunan dunia: kotak tabrakan + gambar. 'kind' menentukan cara render menggambarnya.
export const BUILDINGS = [
  // Alun-alun: pendopo + warung sekitar lapangan
  { x: 640, y: 1080, w: 120, h: 90, hgt: 46, kind: 'pendopo', color: '#8a5a33', roof: '#b3402f', name: 'Pendopo Alun-alun' },
  { x: 1120, y: 1080, w: 90, h: 70, hgt: 34, kind: 'house', color: '#f2e7c9', roof: '#b3402f', name: 'Warung Alun-alun' },
  { x: 700, y: 1460, w: 100, h: 80, hgt: 36, kind: 'house', color: '#f7f3e8', roof: '#8a5a33', name: 'Rumah Warga' },
  { x: 1150, y: 1480, w: 110, h: 80, hgt: 38, kind: 'house', color: '#f2e7c9', roof: '#b3402f', name: 'Rumah Warga' },
  // Pasar Beringharjo: los pasar (deretan kios warna-warni)
  { x: 1300, y: 520, w: 90, h: 70, hgt: 30, kind: 'stall', color: '#e26d8d', roof: '#2fa8a0', name: 'Los Batik' },
  { x: 1420, y: 520, w: 90, h: 70, hgt: 30, kind: 'stall', color: '#ef8f3c', roof: '#e26d8d', name: 'Los Buah' },
  { x: 1540, y: 520, w: 90, h: 70, hgt: 30, kind: 'stall', color: '#2fa8a0', roof: '#ef8f3c', name: 'Los Sayur' },
  { x: 1300, y: 800, w: 90, h: 70, hgt: 30, kind: 'stall', color: '#d9a441', roof: '#e26d8d', name: 'Los Jajanan' },
  { x: 1540, y: 800, w: 90, h: 70, hgt: 30, kind: 'stall', color: '#e26d8d', roof: '#d9a441', name: 'Los Gudeg' },
  // Masjid Agung (landmark — digambar khusus di render.js)
  { x: 1640, y: 560, w: 110, h: 90, hgt: 90, kind: 'mosque', color: '#f7f3e8', roof: '#2e7d5b', name: 'Masjid Agung' },
  // Kampung Kauman: rumah genteng merah berderet di gang
  { x: 2140, y: 1000, w: 100, h: 80, hgt: 40, kind: 'house', color: '#f2e7c9', roof: '#b3402f', name: 'Rumah Kauman' },
  { x: 2280, y: 1000, w: 100, h: 80, hgt: 40, kind: 'house', color: '#f7f3e8', roof: '#b3402f', name: 'Rumah Kauman' },
  { x: 2140, y: 1340, w: 100, h: 80, hgt: 40, kind: 'house', color: '#f2e7c9', roof: '#8a5a33', name: 'Rumah Kauman' },
  { x: 2280, y: 1340, w: 100, h: 80, hgt: 40, kind: 'house', color: '#f7f3e8', roof: '#b3402f', name: 'Rumah Kauman' },
  { x: 2500, y: 1080, w: 120, h: 90, hgt: 44, kind: 'house', color: '#f2e7c9', roof: '#b3402f', name: 'Rumah Pak Seno' },
  // Stasiun Tugu
  { x: 2540, y: 800, w: 170, h: 90, hgt: 52, kind: 'station', color: '#f7f3e8', roof: '#2e7d5b', name: 'Stasiun Tugu' },
  // Sawah: warung + rumah petani
  { x: 700, y: 2000, w: 110, h: 80, hgt: 36, kind: 'warung', color: '#f2e7c9', roof: '#b3402f', name: 'Warung Mbak Yuni' },
  { x: 900, y: 2160, w: 100, h: 80, hgt: 36, kind: 'house', color: '#f7f3e8', roof: '#8a5a33', name: 'Rumah Petani' },
  { x: 560, y: 1880, w: 100, h: 70, hgt: 40, kind: 'spbu', color: '#f7f3e8', roof: '#d93a2e', name: 'SPBU Sawah' },
  // Pantai: warung ikan + rumah nelayan
  { x: 1900, y: 2160, w: 110, h: 80, hgt: 34, kind: 'warung', color: '#f2e7c9', roof: '#2fa8a0', name: 'Warung Ikan Bakar' },
  { x: 2220, y: 2200, w: 100, h: 80, hgt: 34, kind: 'house', color: '#f7f3e8', roof: '#b3402f', name: 'Rumah Nelayan' },
  // Kota Tua / Candi (landmark — digambar khusus)
  { x: 3120, y: 420, w: 170, h: 130, hgt: 150, kind: 'temple', color: '#9a8f80', roof: '#6e6258', name: 'Candi Prambanan' },
  { x: 2920, y: 640, w: 100, h: 80, hgt: 36, kind: 'house', color: '#f2e7c9', roof: '#b3402f', name: 'Rumah Kota Tua' },
];

// Pohon beringin kembar + pohon jalan (posisi tetap, seed deterministik).
export const TREES = [
  { x: 830, y: 1240, r: 46, kind: 'beringin' }, { x: 970, y: 1240, r: 46, kind: 'beringin' },
  { x: 700, y: 1180, r: 20, kind: 'palm' }, { x: 1100, y: 1180, r: 20, kind: 'palm' },
  { x: 1400, y: 1120, r: 18, kind: 'palm' }, { x: 1700, y: 1120, r: 18, kind: 'palm' },
  { x: 2000, y: 1360, r: 18, kind: 'palm' }, { x: 2600, y: 1400, r: 20, kind: 'palm' },
  { x: 800, y: 1700, r: 20, kind: 'palm' }, { x: 1200, y: 1900, r: 18, kind: 'palm' },
  { x: 1800, y: 2000, r: 18, kind: 'palm' }, { x: 2300, y: 2000, r: 20, kind: 'palm' },
  { x: 2900, y: 500, r: 20, kind: 'palm' }, { x: 3300, y: 640, r: 18, kind: 'palm' },
];

// Petak sawah berlapis (terasering) — digambar sebagai strip hijau bertingkat.
export const SAWAH_TERRACES = [
  { x: 420, y: 1900, w: 420, h: 70 }, { x: 420, y: 1980, w: 460, h: 70 },
  { x: 420, y: 2060, w: 500, h: 70 }, { x: 420, y: 2140, w: 540, h: 70 },
  { x: 420, y: 2220, w: 580, h: 70 }, { x: 1000, y: 2000, w: 300, h: 60 },
  { x: 1000, y: 2080, w: 340, h: 60 }, { x: 1000, y: 2160, w: 380, h: 60 },
];

// Perahu di pantai + pelabuhan.
export const BOATS = [
  { x: 2100, y: 2400, angle: 0.3 }, { x: 2260, y: 2420, angle: -0.2 },
  { x: 2440, y: 2380, angle: 0.5 }, { x: 1960, y: 2420, angle: 0.1 },
];

// Garis pantai (laut mulai dari y ini ke selatan).
export const SEA_Y = 2340;
// Siluet Gunung Merapi di horizon (titik-titik relatif lebar layar).
export const MERAPI_PEAKS = [0.18, 0.30, 0.42, 0.55, 0.62, 0.74, 0.86];

// Apakah titik (x,y) berada di jalan (dipakai: kecepatan offroad + GPS snap)?
export function isOnRoad(x, y) {
  for (const [a, b] of ROAD_EDGES) {
    const na = ROAD_NODES[a]; const nb = ROAD_NODES[b];
    const dx = nb.x - na.x; const dy = nb.y - na.y;
    const len2 = dx * dx + dy * dy;
    let t = ((x - na.x) * dx + (y - na.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = na.x + t * dx; const py = na.y + t * dy;
    if (Math.hypot(x - px, y - py) < 46) return true;
  }
  return false;
}

// Apakah titik berada di zona jalan kaki (motor dilarang)?
export function walkZoneAt(x, y, zones) {
  for (const z of zones) if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z;
  return null;
}

// Tabrakan lingkaran vs bangunan: dorong keluar, kembalikan true bila menabrak.
export function collideBuildings(x, y, r) {
  for (const b of BUILDINGS) {
    const cx = Math.max(b.x, Math.min(x, b.x + b.w));
    const cy = Math.max(b.y, Math.min(y, b.y + b.h));
    const dx = x - cx; const dy = y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < r * r) {
      const d = Math.sqrt(d2) || 1;
      return { x: cx + (dx / d) * r, y: cy + (dy / d) * r, hit: true, name: b.name };
    }
  }
  return { x, y, hit: false };
}

export function clampToWorld(x, y, margin = 30) {
  return {
    x: Math.max(margin, Math.min(WORLD_W - margin, x)),
    y: Math.max(margin, Math.min(WORLD_H - margin, y)),
  };
}

export { DISTRICTS, LANDMARKS };
