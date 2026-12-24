// rider.js — Gerakan driver ojek: naik MOTOR (akselerasi, belok, bensin, bobot)
// dan JALAN KAKI (lebih lambat, bisa masuk gang + pasar). Termasuk naik/turun
// motor, isi bensin di SPBU, dan tabrakan dengan bangunan.
import { RIDER_TUNING, START, WALK_ZONES, FUEL_STATIONS } from './config.js';
import { collideBuildings, clampToWorld, isOnRoad, walkZoneAt } from './world.js';

export const MODE_MOTOR = 'motor';
export const MODE_FOOT = 'foot';

export function createRider() {
  return {
    x: START.x, y: START.y, angle: START.angle,
    speed: 0, mode: MODE_MOTOR,
    fuel: RIDER_TUNING.fuelCapacity,
    // Motor terparkir saat jalan kaki (posisinya diingat, digambar di dunia).
    parkedX: null, parkedY: null, parkedAngle: 0,
    bumpFlash: 0, // timer kilat saat menabrak (umpan balik visual)
    message: '', messageTimer: 0,
  };
}

export function riderSpeedKmh(rider) {
  return Math.round(Math.abs(rider.speed) * 0.36);
}

export function riderIsMoving(rider) {
  return Math.abs(rider.speed) > 4;
}

// Naik motor lagi (hanya kalau dekat motor yang terparkir).
export function mountMotor(rider) {
  if (rider.mode === MODE_MOTOR) return false;
  if (rider.parkedX === null) return false;
  const d = Math.hypot(rider.x - rider.parkedX, rider.y - rider.parkedY);
  if (d > 90) { rider.message = 'Motor terlalu jauh — jalan mendekat dulu.'; rider.messageTimer = 2.2; return false; }
  rider.mode = MODE_MOTOR;
  rider.x = rider.parkedX; rider.y = rider.parkedY; rider.angle = rider.parkedAngle;
  rider.parkedX = null; rider.parkedY = null;
  rider.message = 'Naik motor lagi. Gas!'; rider.messageTimer = 1.6;
  return true;
}

// Turun dari motor: motor terparkir di tempat, driver lanjut jalan kaki.
// Dipakai manual (tombol E) dan otomatis saat masuk zona jalan kaki.
export function dismountToWalk(rider, reason) {
  if (rider.mode === MODE_FOOT) return false;
  rider.parkedX = rider.x; rider.parkedY = rider.y; rider.parkedAngle = rider.angle;
  rider.mode = MODE_FOOT;
  rider.speed = 0;
  rider.message = reason || 'Turun jalan kaki.';
  rider.messageTimer = 2.4;
  return true;
}

// Isi bensin: hanya dekat SPBU, motor, kecepatan ~0. Mengembalikan liter terisi.
export function fuelRefill(rider, dt) {
  if (rider.mode !== MODE_MOTOR) return 0;
  if (Math.abs(rider.speed) > 5) return 0;
  for (const s of FUEL_STATIONS) {
    if (Math.hypot(rider.x - s.x, rider.y - s.y) < s.radius) {
      const before = rider.fuel;
      rider.fuel = Math.min(RIDER_TUNING.fuelCapacity, rider.fuel + 34 * dt);
      return rider.fuel - before;
    }
  }
  return 0;
}

export function nearestFuelStation(rider) {
  let best = null; let bestD = Infinity;
  for (const s of FUEL_STATIONS) {
    const d = Math.hypot(rider.x - s.x, rider.y - s.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return { station: best, dist: bestD };
}

// Satu tick fisika (dt detik). input: {up, down, left, right}.
// Mengembalikan event: {enteredWalkZone, outOfFuel, bumped}.
export function updateRider(rider, input, dt) {
  const events = { enteredWalkZone: null, outOfFuel: false, bumped: false };
  const onRoad = isOnRoad(rider.x, rider.y);
  const tuning = RIDER_TUNING;
  const maxSpeed = rider.mode === MODE_MOTOR
    ? tuning.motorMaxSpeed * (onRoad ? 1 : tuning.motorOffroadFactor)
    : tuning.footMaxSpeed;
  const accel = rider.mode === MODE_MOTOR ? tuning.motorAccel : tuning.footAccel;
  const turnRate = rider.mode === MODE_MOTOR ? tuning.motorTurn : tuning.footTurn;

  if (rider.mode === MODE_MOTOR && rider.fuel <= 0) {
    // Bensin habis: motor mogok, harus dorong jalan kaki.
    if (rider.speed !== 0) { rider.speed = 0; events.outOfFuel = true; }
    dismountToWalk(rider, 'Bensin habis! Motor mogok — jalan kaki ke SPBU.');
  }

  if (input.up) rider.speed += accel * dt;
  if (input.down) rider.speed -= accel * 1.4 * dt;
  if (!input.up && !input.down) {
    // Gesekan: motor melambat halus (bobot), jalan kaki berhenti cepat.
    const drag = rider.mode === MODE_MOTOR ? 120 : 420;
    if (rider.speed > 0) rider.speed = Math.max(0, rider.speed - drag * dt);
    else rider.speed = Math.min(0, rider.speed + drag * dt);
  }
  rider.speed = Math.max(-tuning.motorReverse, Math.min(maxSpeed, rider.speed));

  // Belok hanya terasa saat bergerak (bobot kendaraan); makin cepat makin stabil.
  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  if (steer !== 0 && Math.abs(rider.speed) > 6) {
    const dir = rider.speed >= 0 ? 1 : -1;
    const agility = Math.min(1, Math.abs(rider.speed) / 120);
    rider.angle += steer * turnRate * agility * dir * dt;
  }

  const nx = rider.x + Math.cos(rider.angle) * rider.speed * dt;
  const ny = rider.y + Math.sin(rider.angle) * rider.speed * dt;
  const clamped = clampToWorld(nx, ny);
  const hit = collideBuildings(clamped.x, clamped.y, 22);
  if (hit.hit) {
    rider.speed *= tuning.collideSlow;
    rider.bumpFlash = 0.25;
    events.bumped = true;
    rider.x = hit.x; rider.y = hit.y;
  } else {
    rider.x = clamped.x; rider.y = clamped.y;
  }

  if (rider.mode === MODE_MOTOR) {
    rider.fuel = Math.max(0, rider.fuel - tuning.motorFuelPerSecond * (Math.abs(rider.speed) / 200) * dt);
    const zone = walkZoneAt(rider.x, rider.y, WALK_ZONES);
    if (zone) {
      // Motor dilarang masuk pasar/gang: mundur sedikit, lalu turun jalan kaki.
      rider.x -= Math.cos(rider.angle) * 30;
      rider.y -= Math.sin(rider.angle) * 30;
      dismountToWalk(rider, `Motor dilarang masuk ${zone.name} — lanjut jalan kaki.`);
      events.enteredWalkZone = zone;
    }
  }

  if (rider.bumpFlash > 0) rider.bumpFlash -= dt;
  if (rider.messageTimer > 0) rider.messageTimer -= dt;
  return events;
}
