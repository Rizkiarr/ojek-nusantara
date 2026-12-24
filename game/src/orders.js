// orders.js — Rantai 6 pesanan: tujuan, timer, rating bintang 1-3, Rp.
// Pesanan aktif selalu punya rute GPS; antar selesai -> +Rp, jingle, pesanan
// berikutnya masuk. Rating dihitung dari sisa waktu saat serah terima.
import { ORDERS, DAY_START_MINUTES } from './config.js';
import { gpsRoute, gpsRouteLength } from './world.js';

export function createOrderState() {
  return {
    index: 0, // pesanan aktif (0..5)
    money: 0,
    delivered: 0,
    stars: [], // bintang per pesanan yang sudah selesai
    clockMinutes: DAY_START_MINUTES,
    orderDeadline: null, // menit game saat pesanan aktif hangus jadi 1 bintang
    orderStartedAt: DAY_START_MINUTES,
    route: [], // titik rute GPS pesanan aktif
    finished: false,
    finishStats: null,
  };
}

export function currentOrder(state) {
  if (state.finished) return null;
  return state.index < ORDERS.length ? ORDERS[state.index] : null;
}

export function orderProgressText(state) {
  const o = currentOrder(state);
  if (!o) return 'SELESAI! 6/6 Pesanan';
  return `Pesanan ${state.index + 1}/6 — ${o.item} → ${o.customer} (${o.dest})`;
}

// Mulai pesanan ke-index: set deadline + hitung rute GPS dari posisi driver.
export function startOrder(state, index, riderX, riderY) {
  state.index = index;
  const order = ORDERS[index];
  state.orderStartedAt = state.clockMinutes;
  state.orderDeadline = state.clockMinutes + order.minutes;
  state.route = gpsRoute(riderX, riderY, order.node);
  return order;
}

// Sisa waktu pesanan aktif dalam menit game (bisa negatif = terlambat).
export function orderTimeLeftMinutes(state) {
  if (state.orderDeadline === null) return 0;
  return state.orderDeadline - state.clockMinutes;
}

// Rating bintang: 3 kalau sisa >50% jatah, 2 kalau >20%, 1 kalau telat/nyaris.
export function starRating(order, timeLeftMinutes) {
  if (timeLeftMinutes > order.minutes * 0.5) return 3;
  if (timeLeftMinutes > order.minutes * 0.2) return 2;
  return 1;
}

// Serahkan pesanan: hitung bintang + Rp (+bonus ketepatan waktu), lanjutkan rantai.
export function deliverOrder(state, riderX, riderY) {
  const order = currentOrder(state);
  if (!order) return null;
  const left = orderTimeLeftMinutes(state);
  const stars = starRating(order, left);
  const timeBonus = stars === 3 ? 5000 : stars === 2 ? 2000 : 0;
  const earned = order.pay + timeBonus;
  state.money += earned;
  state.delivered += 1;
  state.stars.push(stars);
  const result = { order, stars, earned, timeBonus, timeLeft: left };
  if (state.index + 1 >= ORDERS.length) {
    state.finished = true;
    state.finishStats = {
      money: state.money,
      clockMinutes: state.clockMinutes,
      stars: [...state.stars],
      totalStars: state.stars.reduce((a, b) => a + b, 0),
    };
    state.route = [];
    state.orderDeadline = null;
  } else {
    startOrder(state, state.index + 1, riderX, riderY);
  }
  return result;
}

// Apakah driver sudah sampai di tujuan pesanan aktif?
export function atOrderDestination(state, x, y, radius = 64) {
  const order = currentOrder(state);
  if (!order) return false;
  return Math.hypot(x - order.destX, y - order.destY) < radius;
}

// Jam game "07:24" dari menit.
export function formatClock(minutes) {
  const h = Math.floor(minutes / 60) % 24;
  const m = Math.floor(minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Perkiraan jarak rute GPS pesanan aktif (meter kasar: 1 unit dunia ~ 1 m).
export function routeDistanceMeters(state) {
  return Math.round(gpsRouteLength(state.route));
}
