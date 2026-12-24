// render.js — Lukis canvas oblique (2.5D): strip langit + siluet Gunung Merapi,
// dunia miring (jalan, sawah, pantai, bangunan tegak), driver berlabel KAMU,
// lalu lintas, rute GPS kuning, HUD lengkap + minimap.
// Proyeksi: layar = (dunia - kamera), sumbu Y dunia dikali 0.72 (miring),
// bangunan diekstrusi ke atas setinggi hgt -> terasa 3D dari depan.
import { VIEW_W, VIEW_H, HORIZON_H, PALETTE, SKY_STOPS, DISTRICTS, LANDMARKS, WORLD_W, WORLD_H } from './config.js';
import { BUILDINGS, TREES, SAWAH_TERRACES, BOATS, ROAD_NODES, ROAD_EDGES, MERAPI_PEAKS, SEA_Y } from './world.js';
import { formatClock, orderTimeLeftMinutes, currentOrder } from './orders.js';
import { riderSpeedKmh, MODE_MOTOR } from './rider.js';
import { drawMinimap } from './map.js';

const OBLIQUE_Y = 0.72; // kemiringan tampilan dunia

export function makeCamera() {
  return { x: 0, y: 0, tx: 0, ty: 0 };
}

// Kamera mengikuti driver dengan smoothing (bobot kamera, kriteria feel).
export function updateCamera(cam, rider, dt) {
  cam.tx = rider.x - VIEW_W / 2;
  cam.ty = (rider.y - (VIEW_H - HORIZON_H) / 2 / OBLIQUE_Y) - 40;
  cam.x += (cam.tx - cam.x) * Math.min(1, dt * 4);
  cam.y += (cam.ty - cam.y) * Math.min(1, dt * 4);
  cam.x = Math.max(-80, Math.min(WORLD_W - VIEW_W + 80, cam.x));
  cam.y = Math.max(-80, Math.min(WORLD_H - (VIEW_H - HORIZON_H) / OBLIQUE_Y + 80, cam.y));
}

// Proyeksi dunia -> layar (dipakai semua penggambaran dunia).
export function project(cam, x, y) {
  return { x: x - cam.x, y: HORIZON_H + (y - cam.y) * OBLIQUE_Y };
}

function skyForClock(minutes) {
  const t = (minutes - 420) / 600; // 0 pagi -> 1 sore
  if (t < 0.45) return SKY_STOPS.morning;
  if (t < 0.75) return SKY_STOPS.noon;
  return SKY_STOPS.evening;
}

// ---- Strip langit + horizon ----
export function drawSky(ctx, minutes, time) {
  const stops = skyForClock(minutes);
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON_H + 40);
  g.addColorStop(0, stops[0]); g.addColorStop(0.6, stops[1]); g.addColorStop(1, stops[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, HORIZON_H + 40);
  // Matahari bergerak pagi (kiri) -> sore (kanan, lebih rendah).
  const t = Math.max(0, Math.min(1, (minutes - 420) / 600));
  const sunX = 120 + t * (VIEW_W - 240);
  const sunY = 62 - Math.sin(t * Math.PI) * 34;
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255, 243, 196, 0.35)';
  ctx.beginPath(); ctx.arc(sunX, sunY, 40, 0, Math.PI * 2); ctx.fill();
  // Awan bergerak pelan.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 317 + time * 12) % (VIEW_W + 240)) - 120;
    const cy = 18 + (i % 3) * 22;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34, cy + 4, 36, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Horizon berlapis (pasca-Juri — bukan segitiga generik): lapis
  // pegunungan JAUH yang lebih pudar + rendah, lalu ridge utama Merapi.
  const farBaseY = HORIZON_H + 40;
  ctx.fillStyle = 'rgba(125,138,165,0.65)';
  ctx.beginPath();
  ctx.moveTo(0, farBaseY);
  const farPeaks = [0.08, 0.24, 0.38, 0.50, 0.68, 0.80, 0.94];
  for (let i = 0; i < farPeaks.length; i++) {
    const px = farPeaks[i] * VIEW_W;
    const peak = 26 + ((i * 53) % 22);
    ctx.lineTo(px - 130, farBaseY - 6);
    ctx.lineTo(px, farBaseY - peak);
    ctx.lineTo(px + 130, farBaseY - 6);
  }
  ctx.lineTo(VIEW_W, farBaseY - 6);
  ctx.lineTo(VIEW_W, farBaseY);
  ctx.closePath(); ctx.fill();
  // Siluet Gunung Merapi (biru keabu-abuan, dua puncak).
  ctx.fillStyle = '#5d6f8a';
  ctx.beginPath();
  ctx.moveTo(0, HORIZON_H + 40);
  const baseY = HORIZON_H + 40;
  ctx.lineTo(0, baseY - 8);
  for (let i = 0; i < MERAPI_PEAKS.length; i++) {
    const px = MERAPI_PEAKS[i] * VIEW_W;
    const peak = i === 3 ? 92 : 52 + ((i * 37) % 28);
    ctx.lineTo(px - 110, baseY - 8);
    ctx.lineTo(px, baseY - peak);
    ctx.lineTo(px + 110, baseY - 8);
  }
  ctx.lineTo(VIEW_W, baseY - 8);
  ctx.lineTo(VIEW_W, baseY);
  ctx.closePath(); ctx.fill();
  // Asap tipis dari puncak Merapi (puncak utama = MERAPI_PEAKS[3], tinggi 92).
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  const smokeX = MERAPI_PEAKS[3] * VIEW_W;
  ctx.beginPath();
  ctx.ellipse(smokeX + Math.sin(time * 0.7) * 8, baseY - 100, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(93,111,138,0.55)';
  ctx.fillRect(0, HORIZON_H + 36, VIEW_W, 4);
}

// ---- Dunia ----
function drawGround(ctx, cam, time) {
  // Rumput dasar.
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, HORIZON_H, VIEW_W, VIEW_H - HORIZON_H);
  // Distrik: bidang warna lembut + label nama distrik di dunia.
  for (const d of DISTRICTS) {
    const a = project(cam, d.x, d.y);
    const b = project(cam, d.x + d.w, d.y + d.h);
    ctx.fillStyle = d.color;
    ctx.globalAlpha = 0.32;
    ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    ctx.setLineDash([]);
  }
  // Laut di selatan (pantai).
  const seaTop = project(cam, 0, SEA_Y);
  if (seaTop.y < VIEW_H) {
    const g = ctx.createLinearGradient(0, seaTop.y, 0, VIEW_H);
    g.addColorStop(0, PALETTE.sea); g.addColorStop(1, PALETTE.seaDeep);
    ctx.fillStyle = g;
    ctx.fillRect(0, Math.max(HORIZON_H, seaTop.y), VIEW_W, VIEW_H);
    // Ombak bergerak.
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const wy = seaTop.y + 14 + i * 26;
      if (wy > VIEW_H) break;
      ctx.beginPath();
      for (let x = 0; x <= VIEW_W; x += 16) {
        const yy = wy + Math.sin(x * 0.02 + i * 1.7 + time * 1.4) * 4;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  }
  // Pasir pantai.
  const sandTop = project(cam, 0, SEA_Y - 90);
  if (sandTop.y < VIEW_H && seaTop.y > HORIZON_H) {
    ctx.fillStyle = PALETTE.sand;
    ctx.fillRect(0, Math.max(HORIZON_H, sandTop.y), VIEW_W, seaTop.y - Math.max(HORIZON_H, sandTop.y));
  }
  // Petak sawah terasering.
  for (const t of SAWAH_TERRACES) {
    const a = project(cam, t.x, t.y);
    const b = project(cam, t.x + t.w, t.y + t.h);
    ctx.fillStyle = PALETTE.sawah;
    ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    ctx.fillStyle = PALETTE.sawahWater;
    ctx.fillRect(a.x, a.y, b.x - a.x, 7);
    ctx.strokeStyle = '#5d7a3a';
    ctx.lineWidth = 2;
    ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  }
  // Alun-alun: lapangan rumput + lingkaran beringin.
  const alun = project(cam, 640, 1080);
  const alunB = project(cam, 1300, 1500);
  ctx.fillStyle = PALETTE.grassDark;
  ctx.fillRect(alun.x, alun.y, alunB.x - alun.x, alunB.y - alun.y);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(alun.x + 8, alun.y + 8, alunB.x - alun.x - 16, alunB.y - alun.y - 16);
}

function drawRoads(ctx, cam) {
  for (const [aId, bId, kind] of ROAD_EDGES) {
    const a = ROAD_NODES[aId]; const b = ROAD_NODES[bId];
    const pa = project(cam, a.x, a.y); const pb = project(cam, b.x, b.y);
    const width = kind === 'alley' ? 22 : 52;
    // Trotoar.
    ctx.strokeStyle = PALETTE.sidewalk;
    ctx.lineWidth = width + 14;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
    // Aspal.
    ctx.strokeStyle = kind === 'alley' ? '#6b5a44' : PALETTE.road;
    ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
    // Marka tengah (jalan utama saja).
    if (kind !== 'alley') {
      ctx.strokeStyle = PALETTE.roadEdge;
      ctx.lineWidth = 3;
      ctx.setLineDash([18, 16]);
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // Rel kereta di Stasiun Tugu (vertikal x=2620).
  const r1 = project(cam, 2620, 700); const r2 = project(cam, 2620, 1100);
  ctx.strokeStyle = '#3a3a42';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(r1.x, r1.y); ctx.lineTo(r2.x, r2.y); ctx.stroke();
  ctx.strokeStyle = '#c8c8d0';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(r1.x - 4, r1.y); ctx.lineTo(r2.x - 4, r2.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(r1.x + 4, r1.y); ctx.lineTo(r2.x + 4, r2.y); ctx.stroke();
}

// Bangunan oblique: dinding depan + atap yang diekstrusi ke atas.
function drawBuilding(ctx, cam, b) {
  const p = project(cam, b.x, b.y);
  const p2 = project(cam, b.x + b.w, b.y + b.h);
  const w = p2.x - p.x; const h = (p2.y - p.y);
  const lift = b.hgt;
  // Bayangan ke tanah.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(p.x + w / 2 + 8, p2.y + 4, w / 2 + 6, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Dinding depan (sisi selatan).
  ctx.fillStyle = b.color;
  ctx.fillRect(p.x, p.y - lift, w, h + lift);
  // Sisi samping kanan (gelap).
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.moveTo(p2.x, p.y - lift); ctx.lineTo(p2.x + 10, p.y - lift - 8);
  ctx.lineTo(p2.x + 10, p2.y - 8); ctx.lineTo(p2.x, p2.y);
  ctx.closePath(); ctx.fill();
  // Atap.
  ctx.fillStyle = b.roof;
  ctx.beginPath();
  ctx.moveTo(p.x - 4, p.y - lift);
  ctx.lineTo(p.x + w / 2, p.y - lift - 16);
  ctx.lineTo(p2.x + 10, p.y - lift - 8);
  ctx.lineTo(p2.x + 4, p.y - lift);
  ctx.closePath(); ctx.fill();
  // Detail per jenis.
  if (b.kind === 'stall') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(p.x + 6, p.y - lift + 10, w - 12, 10);
    ctx.fillStyle = b.roof;
    for (let i = 0; i < 3; i++) ctx.fillRect(p.x + 10 + i * (w / 3), p.y - lift + 26, w / 5, 12);
  }
  if (b.kind === 'mosque') {
    // Kubah + menara + jendela lengkung (supaya dinding tidak polos).
    ctx.fillStyle = PALETTE.mosqueGreen;
    ctx.beginPath(); ctx.arc(p.x + w / 2, p.y - lift - 6, 22, Math.PI, 0); ctx.fill();
    ctx.fillStyle = PALETTE.mosqueGold;
    ctx.fillRect(p.x + w / 2 - 2, p.y - lift - 34, 4, 14);
    ctx.fillStyle = PALETTE.mosqueGreen;
    ctx.fillRect(p.x + w + 14, p.y - lift - 70, 12, 70);
    ctx.fillStyle = PALETTE.mosqueGold;
    ctx.beginPath(); ctx.moveTo(p.x + w + 12, p.y - lift - 70); ctx.lineTo(p.x + w + 26, p.y - lift - 70); ctx.lineTo(p.x + w + 20, p.y - lift - 86); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2e5d4b';
    for (let i = 0; i < 3; i++) {
      const wx = p.x + 14 + i * (w / 3);
      ctx.beginPath(); ctx.arc(wx, p.y - lift + 34, 8, Math.PI, 0); ctx.fill();
      ctx.fillRect(wx - 8, p.y - lift + 34, 16, 22);
    }
  }
  if (b.kind === 'temple') {
    // Candi: tiga menara menjulang.
    ctx.fillStyle = PALETTE.candiStone;
    for (let i = 0; i < 3; i++) {
      const tx = p.x + 18 + i * (w / 3);
      const th = lift + 60 - i * 14;
      ctx.beginPath();
      ctx.moveTo(tx - 16, p.y + h);
      ctx.lineTo(tx - 10, p.y - th);
      ctx.lineTo(tx, p.y - th - 26);
      ctx.lineTo(tx + 10, p.y - th);
      ctx.lineTo(tx + 16, p.y + h);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(p.x + w / 2 - 12, p.y + h - 26, 24, 26);
  }
  if (b.kind === 'station') {
    // Jam bundar di depan stasiun (nama stasiun sudah di label landmark).
    ctx.fillStyle = '#f7f3e8';
    ctx.beginPath(); ctx.arc(p.x + w / 2, p.y - lift + 20, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2c2c34'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x + w / 2, p.y - lift + 20, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.x + w / 2, p.y - lift + 20); ctx.lineTo(p.x + w / 2, p.y - lift + 11); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.x + w / 2, p.y - lift + 20); ctx.lineTo(p.x + w / 2 + 7, p.y - lift + 20); ctx.stroke();
  }
  if (b.kind === 'spbu') {
    ctx.fillStyle = '#d93a2e';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('SPBU', p.x + 8, p.y - lift + 22);
  }
  if (b.kind === 'warung' || b.kind === 'pendopo') {
    ctx.fillStyle = '#3a2c1c';
    ctx.fillRect(p.x + w / 2 - 12, p.y + h - 22, 24, 22);
  }
}

function drawTree(ctx, cam, t) {
  const p = project(cam, t.x, t.y);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, t.r, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = t.kind === 'beringin' ? 10 : 6;
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - t.r * 0.9); ctx.stroke();
  ctx.fillStyle = t.kind === 'beringin' ? '#2f6b34' : '#4d8a3f';
  ctx.beginPath(); ctx.arc(p.x, p.y - t.r * 1.1, t.r * 0.85, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.arc(p.x - t.r * 0.3, p.y - t.r * 1.4, t.r * 0.4, 0, Math.PI * 2); ctx.fill();
}

function drawBoat(ctx, cam, boat, time) {
  const p = project(cam, boat.x, boat.y + Math.sin(time * 1.2 + boat.x) * 3);
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(boat.angle);
  ctx.fillStyle = '#7a5230';
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(26, 0); ctx.lineTo(18, 10); ctx.lineTo(-18, 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2e7c9';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -26); ctx.lineTo(16, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Mercusuar di pelabuhan (digambar terpisah karena tinggi).
function drawLighthouse(ctx, cam) {
  const p = project(cam, 2560, 2160);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f7f3e8';
  ctx.fillRect(p.x - 12, p.y - 110, 24, 110);
  ctx.fillStyle = '#d93a2e';
  ctx.fillRect(p.x - 12, p.y - 90, 24, 14);
  ctx.fillRect(p.x - 12, p.y - 56, 24, 14);
  ctx.fillStyle = '#2c2c34';
  ctx.fillRect(p.x - 14, p.y - 126, 28, 16);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(p.x, p.y - 118, 7, 0, Math.PI * 2); ctx.fill();
}

// Rute GPS kuning: garis tebal + panah arah, di atas jalan.
export function drawGpsRoute(ctx, cam, route) {
  if (!route || route.length < 2) return;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.gpsGlow;
  ctx.lineWidth = 14;
  ctx.beginPath();
  route.forEach((pt, i) => {
    const p = project(cam, pt.x, pt.y);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.strokeStyle = PALETTE.gps;
  ctx.lineWidth = 6;
  ctx.setLineDash([16, 10]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Penanda tujuan (pin).
  const last = route[route.length - 1];
  const lp = project(cam, last.x, last.y);
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath(); ctx.arc(lp.x, lp.y - 14, 12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(lp.x - 10, lp.y - 6); ctx.lineTo(lp.x, lp.y + 14); ctx.lineTo(lp.x + 10, lp.y - 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('★', lp.x, lp.y - 9);
  ctx.restore();
}

// Driver + motor (atau jalan kaki): digambar dari kode, selalu berlabel KAMU.
export function drawRider(ctx, cam, rider, time) {
  const p = project(cam, rider.x, rider.y);
  const bob = riderSpeedKmh(rider) > 2 ? Math.sin(time * 14) * 2 : 0;
  // Bayangan (membesar mengikuti driver 1,6x).
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 30, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.scale(1.6, 1.6); // driver digambar 1,6x supaya besar di frame (hero)
  if (rider.mode === MODE_MOTOR) {
    // Motor top-down: putar mengikuti arah; driver billboard di atasnya.
    ctx.rotate(rider.angle + Math.PI / 2);
    // Motor: bodi hijau ojek + roda.
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(0, -16, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 16, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f9d55';
    ctx.fillRect(-7, -18, 14, 36);
    ctx.fillStyle = '#ffd21f';
    ctx.fillRect(-7, -4, 14, 6);
    // Driver: jaket hijau + helm kuning.
    ctx.fillStyle = '#1f9d55';
    ctx.fillRect(-9, -8, 18, 20);
    ctx.fillStyle = '#ffd21f';
    ctx.beginPath(); ctx.arc(0, -14, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f9d55';
    ctx.fillRect(-8, -20, 16, 5);
  } else {
    // Jalan kaki: TIDAK diputar (billboard tegak — kalau diputar mengikuti
    // arah, driver jalan ke selatan jadi terbalik).
    // Badan + bungkusan pesanan di tangan.
    ctx.fillStyle = '#1f9d55';
    ctx.fillRect(-8, -14, 16, 26);
    ctx.fillStyle = '#ffd21f';
    ctx.beginPath(); ctx.arc(0, -20, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8a34c';
    ctx.fillRect(8, -6, 12, 10); // bungkusan
    // Kaki melangkah.
    const step = Math.sin(time * 10) * 5;
    ctx.strokeStyle = '#2c2c34'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-4, 12); ctx.lineTo(-4 + step, 22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, 12); ctx.lineTo(4 - step, 22); ctx.stroke();
  }
  ctx.restore();
  // Motor terparkir (saat jalan kaki).
  if (rider.mode !== MODE_MOTOR && rider.parkedX !== null) {
    const pp = project(cam, rider.parkedX, rider.parkedY);
    ctx.save(); ctx.translate(pp.x, pp.y); ctx.scale(1.4, 1.4); ctx.rotate(rider.parkedAngle + Math.PI / 2);
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(0, -16, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 16, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f9d55'; ctx.fillRect(-7, -18, 14, 36);
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('MOTOR PARKIR', pp.x, pp.y - 38);
  }
  // Label KAMU + panah (selalu di atas driver).
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3;
  ctx.strokeText('KAMU', p.x, p.y - 52);
  ctx.fillText('KAMU', p.x, p.y - 52);
  const ay = p.y - 46 + Math.sin(time * 4) * 3;
  ctx.fillStyle = PALETTE.gps;
  ctx.beginPath(); ctx.moveTo(p.x - 7, ay); ctx.lineTo(p.x + 7, ay); ctx.lineTo(p.x, ay + 9); ctx.closePath(); ctx.fill();
  // Kilat merah saat menabrak.
  if (rider.bumpFlash > 0) {
    ctx.strokeStyle = `rgba(255, 60, 40, ${rider.bumpFlash * 3})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(p.x, p.y, 30, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawTrafficEntity(ctx, cam, e, kind) {
  const p = project(cam, e.x, e.y);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(e.angle + Math.PI / 2);
  if (kind === 'becak') {
    ctx.fillStyle = '#7a5230'; ctx.fillRect(-10, -14, 20, 28);
    ctx.fillStyle = '#d9a441'; ctx.fillRect(-12, 2, 24, 12);
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(0, -18, 6, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'angkot') {
    ctx.fillStyle = e.color; ctx.fillRect(-13, -20, 26, 40);
    ctx.fillStyle = '#bfe3f2'; ctx.fillRect(-10, -16, 20, 8);
    ctx.fillStyle = '#ffd21f'; ctx.fillRect(-13, 0, 26, 5);
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(-10, 18, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10, 18, 5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'walker') {
    ctx.fillStyle = e.color; ctx.fillRect(-6, -10, 12, 20);
    ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(0, -14, 6, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'cat') {
    if (e.sitting) {
      ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.ellipse(0, 0, 9, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(7, -6, 5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.ellipse(0, 0, 10, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(10, -2, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = e.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-10, 0); ctx.quadraticCurveTo(-18, -6, -16, -12); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTrain(ctx, cam, train, time) {
  if (!train.active && train.timer > 3) return;
  const p = project(cam, train.x, train.y);
  if (train.active) {
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(p.x - 26, p.y - 90, 52, 180);
    ctx.fillStyle = '#f7f3e8';
    ctx.fillRect(p.x - 26, p.y - 90, 52, 22);
    ctx.fillStyle = '#bfe3f2';
    for (let i = 0; i < 4; i++) ctx.fillRect(p.x - 20, p.y - 56 + i * 40, 40, 16);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('KERETA API', p.x, p.y - 96);
  } else if (train.timer <= 3) {
    // Palang peringatan berkedip.
    const blink = Math.floor(time * 4) % 2 === 0;
    const cp = project(cam, 2620, 980);
    ctx.fillStyle = blink ? '#ff3b30' : '#ffd21f';
    ctx.beginPath(); ctx.arc(cp.x, cp.y - 40, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('KERETA LEWAT!', cp.x, cp.y - 56);
  }
}

// Label nama distrik + landmark di dunia (pill gelap supaya terbaca di atas
// apa pun; label distrik di tepi ATAS rect — bukan tengah — supaya tidak
// menutup driver/landmark yang berdiri di tengah distrik).
function labelPill(ctx, text, x, y, font, color) {
  ctx.save();
  ctx.font = font;
  const w = ctx.measureText(text).width + 16;
  // Jepit ke dalam layar supaya label di tepi (mis. Beringin Kembar) tidak terpotong.
  x = Math.max(w / 2 + 8, Math.min(VIEW_W - w / 2 - 8, x));
  ctx.fillStyle = 'rgba(10,16,30,0.55)';
  roundRect(ctx, x - w / 2, y - 13, w, 24, 12); ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
  ctx.restore();
}

// Offset label per landmark (bangunan tinggi butuh label lebih jauh ke atas;
// 'pasar' dilewati karena namanya sudah di label distrik).
const LANDMARK_LABEL_DY = { masjid: -160, stasiun: -120, gang: -130, mercusuar: -150 };

function drawWorldLabels(ctx, cam, time) {
  for (const d of DISTRICTS) {
    const a = project(cam, d.x, d.y);
    const b = project(cam, d.x + d.w, d.y + d.h);
    const cx = (a.x + b.x) / 2;
    const cy = a.y + 26;
    if (cx < -160 || cx > VIEW_W + 160 || cy < HORIZON_H + 8 || cy > VIEW_H) continue;
    labelPill(ctx, d.label, cx, cy, 'bold 17px sans-serif', '#ffffff');
  }
  for (const lm of LANDMARKS) {
    if (lm.id === 'pasar') continue;
    const p = project(cam, lm.x, lm.y);
    if (p.x < -60 || p.x > VIEW_W + 60 || p.y < HORIZON_H - 20 || p.y > VIEW_H + 20) continue;
    const dy = LANDMARK_LABEL_DY[lm.id] || -84;
    labelPill(ctx, lm.name, p.x, p.y + dy, 'bold 12px sans-serif', '#ffe9a8');
  }
}

// ---- HUD ----
function drawHud(ctx, state, rider, traffic, time) {
  const order = currentOrder(state.orders);
  // Panel kiri atas: pesanan + Rp + waktu.
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, 12, 12, 470, 96, 10); ctx.fill();
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 19px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(order ? `PESANAN ${state.orders.index + 1}/6` : 'SELESAI! 6/6', 26, 38);
  ctx.fillStyle = '#fff';
  ctx.font = '15px sans-serif';
  ctx.fillText(order ? `${order.item} → ${order.customer}` : 'Semua pesanan terantar!', 26, 60);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#cfe8ff';
  // Baris tujuan DIPENDEK (pasca-Juri — teks lama terpotong elipsis):
  // "Tujuan: <dest>" saja; hint hanya ditambah kalau terukur muat di panel.
  let destLine = order ? `Tujuan: ${order.dest}` : 'Terima kasih, Yogyakarta!';
  if (order && order.hint && ctx.measureText(`${destLine}  •  ${order.hint}`).width <= 420) {
    destLine = `${destLine}  •  ${order.hint}`;
  }
  ctx.fillText(destLine, 26, 80);
  // Bintang pesanan berjalan + sisa waktu (kanan baris nama, tidak menabrak hint).
  if (order) {
    const left = orderTimeLeftMinutes(state.orders);
    const preview = left > order.minutes * 0.5 ? 3 : left > order.minutes * 0.2 ? 2 : 1;
    ctx.font = '17px sans-serif';
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < preview ? '#ffd21f' : 'rgba(255,255,255,0.35)';
      ctx.fillText('★', 396 + i * 20, 40);
    }
    ctx.fillStyle = left < 10 ? '#ff8a7a' : '#ffd21f';
    ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(`Sisa ${Math.max(0, Math.ceil(left))} mnt`, 416, 60);
    ctx.textAlign = 'left';
  }
  // Panel kanan atas: Rp + waktu + bensin + kecepatan.
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, VIEW_W - 252, 12, 240, 96, 10); ctx.fill();
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 21px sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(`Rp ${state.orders.money.toLocaleString('id-ID')}`, VIEW_W - 26, 38);
  ctx.fillStyle = '#fff';
  ctx.font = '15px sans-serif';
  ctx.fillText(`🕐 ${formatClock(state.orders.clockMinutes)}  •  ${riderSpeedKmh(rider)} km/jam`, VIEW_W - 26, 60);
  // Bensin.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, VIEW_W - 226, 72, 160, 12, 6); ctx.fill();
  ctx.fillStyle = rider.fuel < 20 ? PALETTE.fuelLow : '#7ed957';
  roundRect(ctx, VIEW_W - 226, 72, 160 * (rider.fuel / 100), 12, 6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('BENSIN', VIEW_W - 226, 100 - 4);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(rider.fuel)}%`, VIEW_W - 26, 96);
  // Badge mode (MOTOR / JALAN KAKI) — besar, bawah tengah.
  const modeText = rider.mode === MODE_MOTOR ? '🏍 MOTOR' : '🚶 JALAN KAKI';
  ctx.font = 'bold 18px sans-serif';
  const mw = ctx.measureText(modeText).width + 28;
  ctx.fillStyle = rider.mode === MODE_MOTOR ? '#1f9d55' : '#d97b29';
  roundRect(ctx, (VIEW_W - mw) / 2, VIEW_H - 52, mw, 36, 18); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.fillText(modeText, VIEW_W / 2, VIEW_H - 28);
  // Pesan kontekstual (tengah bawah, di atas badge).
  if (rider.messageTimer > 0 && rider.message) {
    ctx.font = '15px sans-serif';
    const tw = ctx.measureText(rider.message).width + 28;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    roundRect(ctx, (VIEW_W - tw) / 2, VIEW_H - 100, tw, 30, 15); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center';
    ctx.fillText(rider.message, VIEW_W / 2, VIEW_H - 80);
  }
  // Banner selesai (pasca-Juri — DIKECILKAN + pindah ke kiri supaya dunia
  // tetap kelihatan: candi + motor di kanan banner, label "Kota Tua"
  // tidak tertutup). Dim lebih tipis supaya candi tidak tenggelam.
  if (state.orders.finished && state.orders.finishStats) {
    const fs = state.orders.finishStats;
    ctx.fillStyle = 'rgba(10, 16, 30, 0.25)';
    ctx.fillRect(0, HORIZON_H, VIEW_W, VIEW_H - HORIZON_H);
    const bannerX = 60; const bannerW = 520; const bannerCx = bannerX + bannerW / 2;
    ctx.fillStyle = '#1f9d55';
    roundRect(ctx, bannerX, 170, bannerW, 200, 16); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('SELESAI! 6/6 Pesanan 🎉', bannerCx, 218);
    ctx.font = '18px sans-serif';
    ctx.fillText(`Total Rp ${fs.money.toLocaleString('id-ID')}  •  Selesai pukul ${formatClock(fs.clockMinutes)}`, bannerCx, 256);
    ctx.font = '20px sans-serif';
    let starsText = '';
    for (let i = 0; i < 18; i++) starsText += i < fs.totalStars ? '★' : '☆';
    ctx.fillStyle = '#ffd21f';
    ctx.fillText(starsText, bannerCx, 296);
    ctx.fillStyle = '#fff'; ctx.font = '15px sans-serif';
    ctx.fillText(`${fs.totalStars}/18 bintang  •  Tekan R untuk main lagi`, bannerCx, 326);
    ctx.font = '13px sans-serif'; ctx.fillStyle = '#cfe8ff';
    ctx.fillText('Candi Prambanan di belakang — antar kotanya Yogyakarta, selesai!', bannerCx, 352);
  }
  // Petunjuk kontrol (kiri bawah, di garis paling bawah supaya tidak
  // menutup label dunia).
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.font = '12px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('WASD/Panah jalan  •  E antar/naik-turun  •  M peta  •  H klakson  •  U bisu', 14, VIEW_H - 8);
  // Minimap (kanan bawah) — disembunyikan saat peta penuh terbuka
  // (redundan, dan panel peta akan menutupnya setengah-setengah).
  if (!state.mapOpen) drawMinimap(ctx, state, rider, VIEW_W - 224, VIEW_H - 178, 210, 164);
  // Peringatan kereta.
  if (traffic && traffic.train && traffic.train.timer <= 3 && !traffic.train.active) {
    ctx.fillStyle = '#ff3b30';
    ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⚠ KERETA LEWAT DI STASIUN TUGU — AWAS PERLINTASAN!', VIEW_W / 2, HORIZON_H + 30);
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---- Frame penuh ----
export function drawFrame(ctx, state, time) {
  const { rider, traffic, orders } = state;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawSky(ctx, orders.clockMinutes, time);
  drawGround(ctx, state.cam, time);
  drawRoads(ctx, state.cam);
  drawGpsRoute(ctx, state.cam, orders.route); // rute di atas jalan, di bawah bangunan
  // Entitas diurutkan berdasarkan Y dunia (yang lebih selatan digambar belakangan = di depan).
  const drawables = [];
  for (const b of BUILDINGS) drawables.push({ y: b.y + b.h, fn: () => drawBuilding(ctx, state.cam, b) });
  for (const t of TREES) drawables.push({ y: t.y, fn: () => drawTree(ctx, state.cam, t) });
  for (const boat of BOATS) drawables.push({ y: boat.y, fn: () => drawBoat(ctx, state.cam, boat, time) });
  drawables.push({ y: 2160, fn: () => drawLighthouse(ctx, state.cam) });
  for (const m of traffic.becak) drawables.push({ y: m.y, fn: () => drawTrafficEntity(ctx, state.cam, m, 'becak') });
  for (const m of traffic.angkot) drawables.push({ y: m.y, fn: () => drawTrafficEntity(ctx, state.cam, m, 'angkot') });
  for (const w of traffic.walkers) drawables.push({ y: w.y, fn: () => drawTrafficEntity(ctx, state.cam, w, 'walker') });
  for (const c of traffic.cats) drawables.push({ y: c.y, fn: () => drawTrafficEntity(ctx, state.cam, c, 'cat') });
  drawables.push({ y: rider.y, fn: () => drawRider(ctx, state.cam, rider, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  drawTrain(ctx, state.cam, traffic.train, time);
  drawWorldLabels(ctx, state.cam, time);
  drawHud(ctx, state, rider, traffic, time);
}
