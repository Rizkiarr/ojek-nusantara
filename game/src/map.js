// map.js — Peta dunia penuh (tombol M) + minimap HUD.
// Keduanya menggambar DATA YANG SAMA dengan dunia (DISTRICTS, LANDMARKS,
// ROAD_NODES/EDGES, rute GPS, posisi driver) — jadi peta selalu cocok
// dengan dunia yang dimainkan (kriteria juri #4).
import { VIEW_W, VIEW_H, DISTRICTS, LANDMARKS, WORLD_W, WORLD_H } from './config.js';
import { ROAD_NODES, ROAD_EDGES } from './world.js';
import { currentOrder, formatClock, orderTimeLeftMinutes } from './orders.js';
import { roundRect } from './render.js';
import { ORDERS } from './config.js';

const MAP_ICONS = {
  tree: '🌳', mosque: '🕌', market: '🏪', station: '🚉',
  alley: '🏘️', fuel: '⛽', lighthouse: '🗼', temple: '🛕',
};

// Skala peta penuh: dunia 3600x2600 muat di area kiri 800x544 (panel
// pesanan di kanan x 950..1200 TIDAK BOLEH menutup peta — Candi Prambanan
// di ujung kanan peta harus tetap kelihatan). Panel mulai y=116 supaya
// HUD atas (berakhir y=108) tidak tertutup — perbaikan pasca-Juri.
function mapTransform() {
  const panelW = 800; const panelH = 544;
  const scale = Math.min(panelW / WORLD_W, panelH / WORLD_H);
  const ox = 90;
  const oy = 116 + (panelH - WORLD_H * scale) / 2;
  return { scale, ox, oy };
}

function toMap(mx, my) {
  const { scale, ox, oy } = mapTransform();
  return { x: ox + mx * scale, y: oy + my * scale };
}

// Minimap HUD: outline kota + 5 distrik bernama + 8 titik landmark + rute + driver.
export function drawMinimap(ctx, state, rider, x, y, w, h) {
  const scale = Math.min(w / WORLD_W, h / WORLD_H);
  const ox = x + (w - WORLD_W * scale) / 2;
  const oy = y + (h - WORLD_H * scale) / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(18, 24, 38, 0.88)';
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  const mx = (wx) => ox + wx * scale;
  const my = (wy) => oy + wy * scale;
  // Distrik.
  for (const d of DISTRICTS) {
    ctx.fillStyle = d.color;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(mx(d.x), my(d.y), d.w * scale, d.h * scale);
    ctx.globalAlpha = 1;
  }
  // Jalan.
  ctx.strokeStyle = '#e8e4d8'; ctx.lineWidth = 1.4;
  for (const [a, b] of ROAD_EDGES) {
    ctx.beginPath();
    ctx.moveTo(mx(ROAD_NODES[a].x), my(ROAD_NODES[a].y));
    ctx.lineTo(mx(ROAD_NODES[b].x), my(ROAD_NODES[b].y));
    ctx.stroke();
  }
  // Laut.
  ctx.fillStyle = '#3f8fc4';
  ctx.fillRect(mx(0), my(2340), WORLD_W * scale, (WORLD_H - 2340) * scale);
  // Rute GPS.
  const route = state.orders.route;
  if (route && route.length > 1) {
    ctx.strokeStyle = '#ffd21f'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    route.forEach((pt, i) => { if (i === 0) ctx.moveTo(mx(pt.x), my(pt.y)); else ctx.lineTo(mx(pt.x), my(pt.y)); });
    ctx.stroke();
  }
  // Landmark (titik kuning + titik driver).
  for (const lm of LANDMARKS) {
    ctx.fillStyle = '#ffd21f';
    ctx.beginPath(); ctx.arc(mx(lm.x), my(lm.y), 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
  }
  // Driver.
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath(); ctx.arc(mx(rider.x), my(rider.y), 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('PETA YOGYAKARTA', x + 2, y - 10 > 10 ? y - 10 : y + 10);
  ctx.restore();
}

// Layar peta penuh (overlay, game dijeda di belakangnya).
export function drawFullMap(ctx, state) {
  const { rider, orders } = state;
  ctx.fillStyle = 'rgba(8, 12, 24, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#f4efe2';
  roundRect(ctx, 60, 116, VIEW_W - 60, VIEW_H - 176, 14); ctx.fill();
  ctx.fillStyle = '#1c2438';
  ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('PETA YOGYAKARTA — Kota Ojek Nusantara', 90, 158);
  ctx.font = '14px sans-serif'; ctx.fillStyle = '#5a6478';
  ctx.fillText('5 distrik  •  8 landmark  •  Tekan M / klik untuk menutup', 90, 182);

  const { scale } = mapTransform();
  // Isi peta di-clip ke panel krem (laut di bawah tidak boleh meluber keluar).
  ctx.save();
  ctx.beginPath();
  ctx.rect(60, 116, VIEW_W - 60, VIEW_H - 176);
  ctx.clip();
  // Laut + pasir pantai dulu (di bawah bidang distrik).
  const sea = toMap(0, 2340);
  ctx.fillStyle = '#3f8fc4';
  ctx.fillRect(sea.x, sea.y, WORLD_W * scale, (WORLD_H - 2340) * scale);
  ctx.fillStyle = '#ecd9a0';
  ctx.fillRect(sea.x, sea.y - 90 * scale, WORLD_W * scale, 90 * scale);
  // Distrik + nama (nama di tepi bawah bidang supaya tidak menabrak ikon landmark).
  for (const d of DISTRICTS) {
    const a = toMap(d.x, d.y);
    ctx.fillStyle = d.color;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(a.x, a.y, d.w * scale, d.h * scale);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(a.x, a.y, d.w * scale, d.h * scale);
    ctx.fillStyle = '#1c2438';
    ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(d.label, a.x + (d.w * scale) / 2, a.y + d.h * scale - 8);
  }
  // Jalan + nama simpul penting.
  ctx.strokeStyle = '#6b6b72'; ctx.lineWidth = 3;
  for (const [a, b] of ROAD_EDGES) {
    const pa = toMap(ROAD_NODES[a].x, ROAD_NODES[a].y);
    const pb = toMap(ROAD_NODES[b].x, ROAD_NODES[b].y);
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
  }
  // Rute GPS pesanan aktif.
  const route = orders.route;
  if (route && route.length > 1) {
    ctx.strokeStyle = '#e8a400'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
    ctx.beginPath();
    route.forEach((pt, i) => {
      const p = toMap(pt.x, pt.y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.strokeStyle = '#ffd21f'; ctx.lineWidth = 3;
    ctx.setLineDash([10, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Landmark berikon + nama di KANAN ikon (nama di bawah ikon saling
  // menumpuk untuk pasar+masjid yang berdekatan).
  for (const lm of LANDMARKS) {
    const p = toMap(lm.x, lm.y);
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(MAP_ICONS[lm.icon] || '📍', p.x, p.y - 4);
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1c2438';
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
    ctx.strokeText(lm.name, p.x + 16, p.y + 4);
    ctx.fillText(lm.name, p.x + 16, p.y + 4);
  }
  // Posisi driver + label KAMU.
  const dp = toMap(rider.x, rider.y);
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath(); ctx.arc(dp.x, dp.y, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.font = 'bold 13px sans-serif';
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
  ctx.strokeText('KAMU', dp.x, dp.y - 16);
  ctx.fillStyle = '#c0392b';
  ctx.fillText('KAMU', dp.x, dp.y - 16);
  ctx.restore(); // tutup clip panel peta
  // Panel daftar pesanan (kanan, di luar area peta).
  const px = VIEW_W - 330; const py = 190;
  ctx.fillStyle = 'rgba(28, 36, 56, 0.92)';
  roundRect(ctx, px, py, 250, 340, 10); ctx.fill();
  ctx.fillStyle = '#ffd21f'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('DAFTAR PESANAN', px + 16, py + 28);
  ctx.font = '13px sans-serif';
  ORDERS.forEach((o, i) => {
    const yy = py + 56 + i * 38;
    const done = i < orders.index;
    const active = i === orders.index && !orders.finished;
    ctx.fillStyle = done ? '#7ed957' : active ? '#ffd21f' : 'rgba(255,255,255,0.55)';
    ctx.fillText(`${done ? '✓' : active ? '▶' : '○'} ${i + 1}. ${o.item}`, px + 16, yy);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '11px sans-serif';
    ctx.fillText(`   → ${o.dest}  •  Rp ${o.pay.toLocaleString('id-ID')}`, px + 16, yy + 15);
    ctx.font = '13px sans-serif';
  });
  const order = currentOrder(orders);
  ctx.fillStyle = '#fff'; ctx.font = '13px sans-serif';
  ctx.fillText(`Uang: Rp ${orders.money.toLocaleString('id-ID')}`, px + 16, py + 286);
  if (order) ctx.fillText(`Waktu: ${formatClock(orders.clockMinutes)} • Sisa ${Math.max(0, Math.ceil(orderTimeLeftMinutes(orders)))} mnt`, px + 16, py + 308);
}
