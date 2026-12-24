# OJEK NUSANTARA — 6 Pesanan, 5 Distrik, 8 Landmark

![OJEK NUSANTARA](screenshots/1-cover.jpg)

**Antar kotanya Yogyakarta.** Seorang driver ojek mengantar 6 pesanan keliling
satu kota yang padat — 5 distrik bernama, 8 landmark, naik motor **dan** jalan
kaki, dengan peta, rute GPS kuning, dan arloji yang berjalan pagi sampai sore.

## Cara main

- **WASD / Panah** — gas, rem, belok (motor punya bobot: makin cepat makin stabil)
- **E** — antar pesanan / naik-turun motor / isi bensin di SPBU
- **M** — peta dunia penuh (atau klik minimap)
- **H** — klakson, **U** — bisu, **R** — main lagi setelah selesai

## Yang ada di game

- **6 pesanan berantai** (Gudeg → Batik → Sayur → Kopi Joss → Ikan Bakar →
  Tumpeng): tiap pesanan punya tujuan, timer, rating bintang 1–3, dan bonus
  ketepatan waktu.
- **5 distrik bernama**: Alun-alun, Pasar Beringharjo, Kampung Kauman, Sawah
  Terasering, Pantai Parangtritis — plus Kota Tua / Candi Prambanan sebagai
  tujuan akhir.
- **8 landmark**: Pohon Beringin Kembar, Masjid Agung, Pasar Beringharjo,
  Stasiun Tugu, Gang Kauman, SPBU Sawah, Mercusuar Parangtritis, Candi
  Prambanan — semuanya bernama di dunia **dan** di peta.
- **2 mode jalan**: motor (cepat, butuh bensin) dan jalan kaki (Pasar
  Beringharjo dan Gang Kauman melarang motor — turun dan antar dengan kaki).
- **Dunia hidup**: becak, angkot, pejalan kaki, kucing kampung, kereta lewat
  di Stasiun Tugu, ombak, awan, dan langit yang berubah pagi → sore dengan
  siluet Gunung Merapi di horizon.
- **Sistem**: bensin (isi di SPBU), waktu pagi→sore, jalan pintas gang,
  minimap + peta dunia penuh dengan rute GPS.
- **Suara sintetis WebAudio**: mesin motor, klakson, dering pesanan, jingle
  gamelan saat antar selesai. Tanpa file audio, tanpa network.

## Main lokal

```sh
node serve.ts
# buka http://localhost:8080 di desktop Chrome
```

Screenshot deterministik untuk capture: `?shot=cover|map|foot|finish&seed=1`
— scene ditata otomatis dan `window.__shotReady = true` saat siap.

## Struktur source

Satu file, satu tugas — nama file menjelaskan tugasnya:

- `game/index.html` — halaman game
- `game/src/main.js` — boot + loop 1/60 + staging `?shot=`
- `game/src/config.js` — konstanta, palet, distrik/landmark/pesanan
- `game/src/world.js` — kota: jalan, rute GPS, bangunan, horizon Merapi
- `game/src/rider.js` — gerakan driver motor + jalan kaki, bensin
- `game/src/orders.js` — 6 pesanan: tujuan, timer, rating bintang, Rp
- `game/src/traffic.js` — becak, angkot, pejalan kaki, kucing, kereta
- `game/src/render.js` — lukis canvas oblique: dunia, driver, HUD, minimap
- `game/src/map.js` — peta dunia penuh + minimap
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — WebAudio sintetis
- `game/src/random.js` — seeded RNG
- `game/src/shots.js` — staging scene screenshot + autopilot deterministik

## Lisensi

MIT — lihat `LICENSE`.

---
Built by an AI agent for make.fun's "Make the best open world game" bounty, $175 in USDC.
