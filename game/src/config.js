// config.js — Konstanta tuning, palet warna, dan data statis OJEK NUSANTARA:
// 5 distrik bernama, 8 landmark, 6 pesanan. Satu-satunya tempat angka-angka
// dunia tinggal, supaya tuning tidak tersebar di file lain.
export const GAME_TITLE = 'OJEK NUSANTARA';
export const GAME_SUBTITLE = '6 Pesanan, 5 Distrik, 8 Landmark — Antar Kotanya Yogyakarta';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const HORIZON_H = 118; // strip langit di atas layar (siluet Merapi + awan)
export const WORLD_W = 3600;
export const WORLD_H = 2600;

// Palet pagi -> siang -> sore (dipilih per jam di render.js).
export const SKY_STOPS = {
  morning: ['#ffd9a0', '#ffeecf', '#bfe3f2'],
  noon: ['#7ec3ee', '#a8d8f5', '#d8f0fb'],
  evening: ['#ff9e5e', '#ffc98a', '#7e8fc7'],
};
export const PALETTE = {
  road: '#4a4a52',
  roadEdge: '#f2c14e',
  sidewalk: '#b9b3a4',
  grass: '#7fae56',
  grassDark: '#6b9a48',
  sawah: '#8fc25e',
  sawahWater: '#7fc4d6',
  sand: '#ecd9a0',
  sea: '#3f8fc4',
  seaDeep: '#2c6ea6',
  roofRed: '#b3402f',
  roofBrown: '#8a5a33',
  wallCream: '#f2e7c9',
  wallWhite: '#f7f3e8',
  wood: '#7a5230',
  bamboo: '#9aa85a',
  mosqueGreen: '#2e7d5b',
  mosqueGold: '#d9a441',
  candiStone: '#9a8f80',
  candiDark: '#6e6258',
  marketPink: '#e26d8d',
  marketTeal: '#2fa8a0',
  marketOrange: '#ef8f3c',
  gps: '#ffd21f',
  gpsGlow: 'rgba(255, 210, 31, 0.35)',
  hudPanel: 'rgba(18, 24, 38, 0.82)',
  hudText: '#ffffff',
  hudAccent: '#ffd21f',
  fuelLow: '#ff5a4e',
};

// 5 distrik bernama + Kota Tua (tujuan akhir). rect dipakai minimap + peta + label dunia.
export const DISTRICTS = [
  { id: 'alun', name: 'Alun-alun', short: 'ALUN-ALUN', x: 560, y: 1020, w: 700, h: 560, color: '#8fbf6a', label: 'Alun-alun' },
  { id: 'pasar', name: 'Pasar Beringharjo', short: 'PASAR', x: 1180, y: 420, w: 640, h: 560, color: '#e26d8d', label: 'Pasar Beringharjo' },
  { id: 'kauman', name: 'Kampung Kauman', short: 'KAUMAN', x: 2060, y: 880, w: 740, h: 620, color: '#d9a441', label: 'Kampung Kauman' },
  { id: 'sawah', name: 'Sawah Terasering', short: 'SAWAH', x: 380, y: 1780, w: 900, h: 620, color: '#7fae56', label: 'Sawah Terasering' },
  { id: 'pantai', name: 'Pantai Parangtritis', short: 'PANTAI', x: 1620, y: 1960, w: 1060, h: 480, color: '#3f8fc4', label: 'Pantai Parangtritis' },
  { id: 'kotatua', name: 'Kota Tua', short: 'KOTA TUA', x: 2900, y: 260, w: 620, h: 620, color: '#9a8f80', label: 'Kota Tua' },
];

// 8 landmark — tiap landmark punya ikon (emoji-free, digambar dari kode) + posisi dunia.
export const LANDMARKS = [
  { id: 'beringin', name: 'Pohon Beringin Kembar', district: 'alun', x: 900, y: 1240, icon: 'tree', blurb: 'Dua beringin raksasa di tengah alun-alun' },
  { id: 'masjid', name: 'Masjid Agung', district: 'pasar', x: 1690, y: 620, icon: 'mosque', blurb: 'Menara hijau menjulang di ujung pasar' },
  { id: 'pasar', name: 'Pasar Beringharjo', district: 'pasar', x: 1500, y: 700, icon: 'market', blurb: 'Los pasar warna-warni, zona jalan kaki' },
  { id: 'stasiun', name: 'Stasiun Tugu', district: 'kauman', x: 2620, y: 880, icon: 'station', blurb: 'Kereta lewat sesekali di perlintasan' },
  { id: 'gang', name: 'Gang Kauman', district: 'kauman', x: 2380, y: 1180, icon: 'alley', blurb: 'Gang sempit, jalan pintas antar pesanan' },
  { id: 'spbu', name: 'SPBU Sawah', district: 'sawah', x: 640, y: 1960, icon: 'fuel', blurb: 'Isi bensin di sini sebelum kehabisan' },
  { id: 'mercusuar', name: 'Mercusuar Parangtritis', district: 'pantai', x: 2560, y: 2160, icon: 'lighthouse', blurb: 'Menara putih di ujung pelabuhan' },
  { id: 'candi', name: 'Candi Prambanan', district: 'kotatua', x: 3200, y: 500, icon: 'temple', blurb: 'Tujuan akhir — candi menjulang, terlihat dari kejauhan' },
];

// 6 pesanan — rantai antar yang memaksa keliling semua distrik.
export const ORDERS = [
  { id: 1, item: 'Nasi Gudeg', customer: 'Bu Sari', dest: 'Kampung Kauman', destX: 2400, destY: 1200, node: 'kauman', pay: 15000, minutes: 55, hint: 'Antar ke rumah Bu Sari di Kauman.' },
  { id: 2, item: 'Batik Tulis', customer: 'Toko Batik Laras', dest: 'Pasar Beringharjo', destX: 1500, destY: 700, node: 'pasar', pay: 20000, minutes: 50, hint: 'Pasar zona jalan kaki — turun dari motor!' },
  { id: 3, item: 'Sayur Segar', customer: 'Warung Mbak Yuni', dest: 'Sawah Terasering', destX: 760, destY: 2080, node: 'sawah', pay: 12000, minutes: 60, hint: 'Jalan sawah terbuka, bisa ngebut.' },
  { id: 4, item: 'Kopi Joss', customer: 'Pak Seno', dest: 'Gang Kauman', destX: 2380, destY: 1180, node: 'gang', pay: 18000, minutes: 45, hint: 'Gang sempit — jalan kaki, motor parkir di ujung gang.' },
  { id: 5, item: 'Ikan Bakar', customer: 'Nelayan Parangtritis', dest: 'Pantai Parangtritis', destX: 2050, destY: 2260, node: 'pantai', pay: 22000, minutes: 55, hint: 'Antar ke perahu nelayan di pantai.' },
  { id: 6, item: 'Tumpeng Kuning', customer: 'Candi Prambanan', dest: 'Candi Prambanan', destX: 3200, destY: 620, node: 'candi', pay: 30000, minutes: 70, hint: 'Pesanan terakhir — tumpeng untuk syukuran di candi.' },
];

export const START = { x: 900, y: 1420, angle: -Math.PI / 2 }; // Pangkalan Ojek, Alun-alun
export const DAY_START_MINUTES = 7 * 60; // 07:00 pagi
export const DAY_END_MINUTES = 17 * 60; // 17:00 sore
export const MINUTES_PER_SECOND = 0.55; // jam game berjalan pagi -> sore

// Tuning kendaraan & jalan kaki.
export const RIDER_TUNING = {
  motorAccel: 340, motorMaxSpeed: 330, motorReverse: 90, motorTurn: 2.6,
  motorOffroadFactor: 0.45, motorFuelPerSecond: 1.1, fuelCapacity: 100,
  footAccel: 300, footMaxSpeed: 125, footTurn: 3.4,
  collideSlow: 0.35, arriveRadius: 64, interactRadius: 90,
};
export const FUEL_STATIONS = [
  { name: 'SPBU Sawah', x: 640, y: 1960, radius: 110 },
  { name: 'SPBU Alun-alun', x: 1080, y: 1560, radius: 110 },
];
export const WALK_ZONES = [
  { name: 'Pasar Beringharjo', x: 1260, y: 480, w: 480, h: 440 },
  { name: 'Gang Kauman', x: 2260, y: 1080, w: 260, h: 220 },
];
export const TRAIN_CROSSING = { x: 2620, y: 980, axis: 'v' }; // perlintasan Stasiun Tugu
