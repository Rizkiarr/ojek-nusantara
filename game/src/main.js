// main.js — Boot + game loop 1/60 + staging ?shot=.
// Merangkai semua modul: input -> rider -> traffic -> orders -> render.
// Loop memakai requestAnimationFrame dengan dt dibatasi (maks 1/30) supaya
// tab yang tertinggal tidak melompat jauh; jam game maju pagi -> sore.
import { VIEW_W, VIEW_H, MINUTES_PER_SECOND, DAY_END_MINUTES, RIDER_TUNING } from './config.js';
import { createRider, updateRider, mountMotor, dismountToWalk, fuelRefill, nearestFuelStation, riderSpeedKmh, MODE_MOTOR, MODE_FOOT } from './rider.js';
import { createOrderState, startOrder, deliverOrder, atOrderDestination, orderTimeLeftMinutes, currentOrder, formatClock } from './orders.js';
import { createTraffic, updateTraffic, trafficCollision, trainAtCrossing } from './traffic.js';
import { makeCamera, updateCamera, drawFrame } from './render.js';
import { drawFullMap } from './map.js';
import { createInput, attachInput, consumePressed, endInputFrame } from './input.js';
import { unlockAudio, engineSound, hornSound, orderRingSound, gamelanJingleSound, bumpSound, trainWhistleSound, toggleMute } from './audio.js';
import { makeRng } from './random.js';
import { stageShot, parseShotParams, markShotReady } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const state = {
  rider: createRider(),
  orders: createOrderState(),
  traffic: createTraffic(1),
  cam: makeCamera(),
  rng: makeRng(1),
  input: createInput(),
  mapOpen: false,
  paused: false,
  shotMode: null,
  shotReady: false,
  lastDelivery: null,
  lastDeliveryTimer: 0,
  toast: '',
  toastTimer: 0,
  time: 0,
  trainWarned: false,
  muted: false,
};

function showToast(text, seconds) {
  state.toast = text;
  state.toastTimer = seconds || 3;
  state.rider.message = text;
  state.rider.messageTimer = seconds || 3;
}

function resetGame() {
  state.rider = createRider();
  state.orders = createOrderState();
  state.traffic = createTraffic(1);
  state.mapOpen = false;
  state.lastDelivery = null;
  startOrder(state.orders, 0, state.rider.x, state.rider.y);
  orderRingSound();
  showToast('Pesanan 1/6 masuk: Nasi Gudeg → Bu Sari, Kauman!', 3.5);
}

attachInput(state.input, canvas, () => unlockAudio());
startOrder(state.orders, 0, state.rider.x, state.rider.y);

// Staging screenshot: ?shot=cover|map|foot|finish&seed=1
const shotParams = parseShotParams();
if (shotParams.shot) {
  stageShot(state, shotParams.shot, shotParams.seed);
  state.shotMode = shotParams.shot;
}

function handleActionKeys() {
  const input = state.input;
  if (consumePressed(input, 'KeyM')) {
    state.mapOpen = !state.mapOpen;
  }
  if (consumePressed(input, 'KeyH')) hornSound();
  if (consumePressed(input, 'KeyU')) {
    state.muted = toggleMute();
    showToast(state.muted ? 'Suara dimatikan (U untuk nyalakan).' : 'Suara dinyalakan.', 1.6);
  }
  if (consumePressed(input, 'KeyR') && state.orders.finished) resetGame();
  if (consumePressed(input, 'KeyE')) {
    const rider = state.rider;
    const orders = state.orders;
    // 1) Serahkan pesanan kalau sudah di tujuan.
    if (atOrderDestination(orders, rider.x, rider.y)) {
      const res = deliverOrder(orders, rider.x, rider.y);
      if (res) {
        state.lastDelivery = res;
        state.lastDeliveryTimer = 4;
        gamelanJingleSound(res.stars);
        if (orders.finished) {
          showToast(`SELESAI! 6/6 Pesanan — total Rp ${orders.money.toLocaleString('id-ID')}.`, 6);
        } else {
          const next = currentOrder(orders);
          showToast(`Terkirim! +Rp ${res.earned.toLocaleString('id-ID')} (${res.stars}★) — Pesanan ${orders.index + 1}/6: ${next.item} → ${next.dest}`, 3.5);
          orderRingSound();
        }
      }
      return;
    }
    // 2) Isi bensin kalau dekat SPBU.
    const { station, dist } = nearestFuelStation(rider);
    if (station && dist < station.radius && rider.mode === MODE_MOTOR) {
      if (rider.fuel >= 99) showToast('Bensin sudah penuh.', 1.5);
      else showToast('Mengisi bensin... tahan di sini.', 1.5);
      return;
    }
    // 3) Naik/turun motor.
    if (rider.mode === MODE_MOTOR) {
      dismountToWalk(rider, 'Turun jalan kaki. Tekan E dekat motor untuk naik lagi.');
    } else {
      if (!mountMotor(rider)) showToast('Jalan mendekat ke motor dulu (tombol E).', 2);
    }
  }
  // Klik minimap membuka peta penuh.
  if (input.clicked) {
    const mx = input.mouseX; const my = input.mouseY;
    if (state.mapOpen) state.mapOpen = false;
    else if (mx > VIEW_W - 224 && mx < VIEW_W && my > VIEW_H - 178 && my < VIEW_H) state.mapOpen = true;
  }
}

function step(dt) {
  const { rider, orders, traffic, input } = state;
  if (state.mapOpen) { handleActionKeys(); endInputFrame(input); return; }
  handleActionKeys();
  const events = updateRider(rider, input, dt);
  if (events.bumped) bumpSound();
  if (events.outOfFuel) showToast('Bensin habis! Dorong motor / jalan kaki ke SPBU.', 3);
  if (events.enteredWalkZone) {
    showToast(rider.message, 2.6);
  }
  // Isi bensin otomatis saat diam di SPBU.
  const filled = fuelRefill(rider, dt);
  if (filled > 0 && Math.floor(state.time * 2) % 2 === 0) {
    rider.message = `Mengisi bensin... ${Math.round(rider.fuel)}%`;
    rider.messageTimer = 0.6;
  }
  // Tabrakan dengan lalu lintas.
  const hit = trafficCollision(traffic, rider.x, rider.y, 20);
  if (hit) {
    if (hit.hard) {
      rider.speed *= 0.3;
      rider.bumpFlash = 0.3;
      bumpSound();
      if (hit.kind === 'becak') showToast('Awas becak! Pelan-pelan.', 1.6);
      else if (hit.kind === 'angkot') showToast('Duh, nyerempet angkot!', 1.6);
    } else {
      rider.speed *= 0.7;
      if (hit.kind === 'walker') showToast('Permisi, Pak/Bu! 🙏', 1.2);
      else if (hit.kind === 'cat') showToast('Kucing lewat! 🐱', 1.2);
    }
  }
  updateTraffic(traffic, dt, state.rng);
  // Peringatan kereta sekali per lintasan.
  if (trainAtCrossing(traffic) && !state.trainWarned) {
    state.trainWarned = true;
    trainWhistleSound();
    showToast('Kereta lewat di Stasiun Tugu — jangan nekat!', 2.5);
  }
  if (!trainAtCrossing(traffic)) state.trainWarned = false;
  // Jam game maju pagi -> sore (berhenti di 17:00).
  if (!orders.finished) {
    orders.clockMinutes = Math.min(DAY_END_MINUTES, orders.clockMinutes + MINUTES_PER_SECOND * dt);
  }
  // Pesanan selesai -> bunyi + toast (mode shot: timer panjang supaya banner kelihatan).
  if (state.lastDeliveryTimer > 0) state.lastDeliveryTimer -= dt;
  if (state.toastTimer > 0) state.toastTimer -= dt;
  // Suara mesin mengikuti kecepatan.
  engineSound(Math.min(1, Math.abs(rider.speed) / 330), rider.mode === MODE_MOTOR);
  updateCamera(state.cam, rider, dt);
  endInputFrame(input);
}

function frame(now) {
  const dt = Math.min(1 / 30, (now - (frame.last || now)) / 1000 || 1 / 60);
  frame.last = now;
  // Mode shot: dunia DIBEKUKAN setelah frame pertama (kamera persis staging,
  // lalu lintas + awan/ombak deterministik) supaya capture 1280x720 selalu
  // sama dan tidak melayang saat puppeteer mengambil screenshot.
  if (!state.shotMode || !state.shotReady) state.time += dt;
  if (!state.paused && !state.shotMode) step(dt);
  else if (state.shotMode) {
    if (!state.shotReady) {
      // Sekali saja: 30 langkah lalu lintas (becak/angkot dapat posisi nyata,
      // pejalan kaki pose alami) + patok waktu animasi.
      for (let i = 0; i < 30; i++) updateTraffic(state.traffic, 1 / 60, state.rng);
      state.time = 12.5;
      // Kamera TETAP seperti yang ditata shots.js (tanpa lerp updateCamera).
    }
    endInputFrame(state.input);
  }
  drawFrame(ctx, state, state.time);
  if (state.mapOpen) drawFullMap(ctx, state);
  if (state.shotMode && !state.shotReady) {
    state.shotReady = true;
    markShotReady();
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Judul + status aksesibilitas.
document.title = 'OJEK NUSANTARA — 6 Pesanan, 5 Distrik, 8 Landmark';
const statusEl = document.getElementById('status');
if (statusEl) {
  statusEl.textContent = 'Ojek Nusantara: antar 6 pesanan keliling Yogyakarta dengan motor dan jalan kaki. WASD untuk jalan, E untuk antar pesanan, M untuk peta.';
}
