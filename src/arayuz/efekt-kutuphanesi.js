// Yazılım ışık efektleri kütüphanesi.
//
// Klavyenin firmware'i yalnız kendi yerleşik efektlerini çalıştırır. Buradaki
// efektler bilgisayarda hesaplanır ve her kare klavyenin "Özel" (tuş başına
// renk) moduna gönderilir. Saf hesaplama: DOM kullanmaz, Node'da da çalışır
// (test/efektler.test.mjs).
//
// Efekt: { id, ad, grup, aciklama, kaynak, ayarlar, durum?, adim?, renk }
//   durum(p)          -> efektin kendi başlangıç durumu (parçacıklar, ızgara...)
//   adim(z, p, s)     -> her karede bir kez (benzetim adımı)
//   renk(k, z, p, s)  -> tuş başına [r, g, b] ya da [r, g, b, a], 0..1
// z: kare bağlamı (Baglam), p: ayarlar, s: durum, k: tuş (TUS öğesi).
import { TUSLAR, TOPLAM, GENISLIK, YUKSEKLIK, GRUPLAR, DOLU, SUTUN } from './yerlesim.js';

// ---- matematik -------------------------------------------------------------
export const sinirla = (v, a = 0, b = 1) => (v > a ? (v < b ? v : b) : a);
const kesir = (v) => v - Math.floor(v);
const yumusak = (t) => t * t * (3 - 2 * t);
const karis = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const carp = (c, v) => [c[0] * v, c[1] * v, c[2] * v];
const topla = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const zil = (x, w) => Math.exp(-(x / w) * (x / w));
const pingpong = (x) => { const f = kesir(x / 2) * 2; return f > 1 ? 2 - f : f; };
const SIYAH = [0, 0, 0];
const BEYAZ = [1, 1, 1];
const TAM = Math.PI * 2;
const hash = (n) => kesir(Math.sin(n * 127.1 + 311.7) * 43758.5453123);
const hash2 = (x, y) => kesir(Math.sin(x * 127.1 + y * 311.7) * 43758.5453123);
const hash3 = (x, y, z) => kesir(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123);

// Yumuşak 3B değer gürültüsü (0..1) ve katmanlı hâli.
export function gurultu(x, y, z = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = yumusak(x - xi), v = yumusak(y - yi), w = yumusak(z - zi);
  const a = hash3(xi, yi, zi), b = hash3(xi + 1, yi, zi), c = hash3(xi, yi + 1, zi), d = hash3(xi + 1, yi + 1, zi);
  const e = hash3(xi, yi, zi + 1), f = hash3(xi + 1, yi, zi + 1), g = hash3(xi, yi + 1, zi + 1), h = hash3(xi + 1, yi + 1, zi + 1);
  const k1 = a + (b - a) * u, k2 = c + (d - c) * u, k3 = e + (f - e) * u, k4 = g + (h - g) * u;
  const m1 = k1 + (k2 - k1) * v, m2 = k3 + (k4 - k3) * v;
  return m1 + (m2 - m1) * w;
}
export function fbm(x, y, z = 0, kat = 3) {
  let top = 0, gen = 0.5, f = 1, nor = 0;
  for (let j = 0; j < kat; j++) { top += gen * gurultu(x * f + j * 17.3, y * f - j * 9.1, z * f); nor += gen; gen *= 0.5; f *= 2.03; }
  return top / nor;
}

// ---- renk ---------------------------------------------------------------------
export function hsv(h, s = 1, v = 1) {
  h = kesir(h) * 6; const i = Math.floor(h); const f = h - i;
  const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  switch (i % 6) {
    case 0: return [v, t, p]; case 1: return [q, v, p]; case 2: return [p, v, t];
    case 3: return [p, q, v]; case 4: return [t, p, v]; default: return [v, p, q];
  }
}
const hexOnbellek = new Map();
// '#rrggbb' -> [r, g, b] (0..1). Dönen dizi önbellekten gelir, değiştirilmemeli.
export function hex(h) {
  let c = hexOnbellek.get(h);
  if (!c) {
    if (hexOnbellek.size > 2000) hexOnbellek.clear();
    const s = typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h) ? h : '#ffffff';
    c = [1, 3, 5].map((j) => parseInt(s.slice(j, j + 2), 16) / 255);
    hexOnbellek.set(h, c);
  }
  return c;
}
export const rgbHex = (c) => '#' + c.map((v) => Math.round(sinirla(v) * 255).toString(16).padStart(2, '0')).join('');

export const PALETLER = {
  gokkusagi: { ad: 'Gökkuşağı', hsv: true, renkler: ['#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff'] },
  neon: { ad: 'Neon', renkler: ['#ff2a6d', '#d16bff', '#05d9e8', '#01ffc3'] },
  siberpunk: { ad: 'Siberpunk', renkler: ['#fcee0a', '#ff003c', '#00f0ff', '#8a2be2'] },
  vaporwave: { ad: 'Vaporwave', renkler: ['#ff71ce', '#01cdfe', '#05ffa1', '#b967ff', '#fffb96'] },
  retro: { ad: 'Seksenler', renkler: ['#ff2e63', '#fbd72b', '#08d9d6', '#7b2ff7'] },
  tropik: { ad: 'Tropik', renkler: ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'] },
  pastel: { ad: 'Pastel', renkler: ['#ffadad', '#ffd6a5', '#fdffb6', '#caffbf', '#9bf6ff', '#a0c4ff', '#bdb2ff', '#ffc6ff'] },
  yilbasi: { ad: 'Yılbaşı', renkler: ['#ff1f1f', '#18d24a', '#ffc21a', '#2a6bff'] },
  beyaz: { ad: 'Beyaz ışık', renkler: ['#ffffff', '#cfe3ff', '#fff3d6'] },
  okyanus: { ad: 'Okyanus', renkler: ['#000b29', '#00357a', '#0077b6', '#1ab3d4', '#a8ebf5'] },
  buz: { ad: 'Buz', renkler: ['#03045e', '#0077b6', '#00b4d8', '#90e0ef', '#ffffff'] },
  nane: { ad: 'Nane', renkler: ['#003d33', '#00897b', '#1de9b6', '#a7ffeb', '#e0f7fa'] },
  orman: { ad: 'Orman', renkler: ['#03140a', '#0b3d1c', '#1f7a2e', '#6cc04a', '#d4f06b'] },
  aurora: { ad: 'Kutup ışığı', renkler: ['#4dff6a', '#00f58c', '#00b8b0', '#6a3dff', '#c43dff'] },
  galaksi: { ad: 'Galaksi', renkler: ['#10002b', '#3c096c', '#7b2cbf', '#e0aaff', '#ff4ecd'] },
  gunbatimi: { ad: 'Gün batımı', renkler: ['#2d0b59', '#8f1d6b', '#e0475b', '#ff8c42', '#ffd166'] },
  sakura: { ad: 'Sakura', renkler: ['#ffe5ec', '#ffb3c6', '#ff8fab', '#fb6f92', '#c9184a'] },
  mercan: { ad: 'Mercan resifi', renkler: ['#ff6f61', '#ffb5a7', '#2ec4b6', '#0081a7', '#fed9b7'] },
  sonbahar: { ad: 'Sonbahar', renkler: ['#3d1300', '#9c2c00', '#e85d04', '#faa307', '#7f1d1d'] },
  altin: { ad: 'Altın', renkler: ['#2b1d00', '#8a6100', '#e0a100', '#ffd666', '#fff3c4'] },
  lav: { ad: 'Lav', renkler: ['#120000', '#5c0000', '#c81000', '#ff3c00', '#ff9000'] },
  ates: { ad: 'Ateş', renkler: ['#000000', '#3d0000', '#a30a00', '#f02400', '#ff5a00', '#ffa000'] },
  kan: { ad: 'Vampir', renkler: ['#0d0002', '#4a000f', '#9b0020', '#ff1744', '#ff8a80'] },
  isi: { ad: 'Isı', renkler: ['#000014', '#2a0a8c', '#b4006e', '#ff4d00', '#ffd000', '#ffffff'] },
  trafik: { ad: 'Yeşilden kırmızıya', renkler: ['#00e676', '#c6ff00', '#ffea00', '#ff9100', '#ff1744'] },
  ay: { ad: 'Ay ışığı', renkler: ['#05070f', '#1b2735', '#4b6cb7', '#b8c6db', '#ffffff'] },
  duman: { ad: 'Duman', renkler: ['#0c0c0c', '#3a3938', '#7d7b78', '#bdb9b4', '#f2eee8'] },
};

const paletOnbellek = new Map();
function paletDizi(p) {
  const id = p && p.palet ? p.palet : 'gokkusagi';
  if (id === 'ozel') {
    const liste = Array.isArray(p.ozel) && p.ozel.length >= 2 ? p.ozel : ['#ff2a55', '#3d4bff'];
    const anahtar = 'ozel:' + liste.join(',');
    let d = paletOnbellek.get(anahtar);
    if (!d) {
      if (paletOnbellek.size > 300) paletOnbellek.clear(); // renk seçerken biriken eski özel paletler
      d = liste.map(hex); paletOnbellek.set(anahtar, d);
    }
    return d;
  }
  if (!paletOnbellek.has(id)) {
    const t = PALETLER[id] || PALETLER.gokkusagi;
    paletOnbellek.set(id, t.hsv ? null : t.renkler.map(hex));
  }
  return paletOnbellek.get(id);
}
// Döngüsel örnek: 0..1 bütün paleti dolaşır, 1'de başa döner.
export function pal(p, x) {
  const d = paletDizi(p);
  if (!d) return hsv(x);
  const n = d.length; const f = kesir(x) * n; const i = Math.floor(f);
  return karis(d[i % n], d[(i + 1) % n], f - i);
}
// Uçtan uca örnek: 0 ilk renk, 1 son renk (ısı haritası gibi).
export function palK(p, x) {
  const d = paletDizi(p);
  if (!d) return hsv(sinirla(x) * 0.8);
  const n = d.length - 1; const f = sinirla(x) * n; const i = Math.min(n - 1, Math.floor(f));
  return karis(d[i], d[i + 1], f - i);
}
// Paletin n. rengi (sırayla renk değiştiren efektler için).
export function palAdim(p, n) {
  const d = paletDizi(p);
  if (!d) return hsv(n * 0.13);
  const m = d.length;
  return d[((n % m) + m) % m];
}
const ATES_P = { palet: 'ates' };

// ---- klavye geometrisi ---------------------------------------------------------
const KX = GENISLIK / 2, KY = YUKSEKLIK / 2;
function cevreKonumu(t) {
  const L = 2 * (15 + 4);
  const sonda = Math.abs(t.x + t.g - GENISLIK) < 1e-6;
  if (t.y === 0) return (t.cx - 0.5) / L;
  if (t.y === 4) return (15 + 4 + (15.5 - t.cx)) / L;
  if (sonda) return (15 + (t.cy - 0.5)) / L;
  if (t.x === 0) return (15 + 4 + 15 + (4.5 - t.cy)) / L;
  return null;
}
// Tuşlar, efektlerin kullandığı ölçülerle: x/y tuş birimi (merkez), nx/ny 0..1,
// r merkeze uzaklık, a açı ve ra açısal efektler için dikeyi açılmış uzaklık,
// u dış çerçeve üzerindeki konum (çerçevede değilse null).
export const TUS = TUSLAR.map((t) => {
  const dx = t.cx - KX, dy = t.cy - KY;
  return {
    i: t.i, s: t.s, c: t.c, g: t.g, x: t.cx, y: t.cy, x0: t.x, x1: t.x + t.g,
    nx: t.cx / GENISLIK, ny: t.cy / YUKSEKLIK, r: Math.hypot(dx, dy),
    a: Math.atan2(dy * 2.2, dx), ra: Math.hypot(dx, dy * 2.2), u: cevreKonumu(t),
  };
});
const TUS_I = [];
for (const k of TUS) TUS_I[k.i] = k;
const SIRALAR = [[], [], [], [], []];
for (const k of TUS) SIRALAR[k.s].push(k);
export function enYakinTus(x, y) {
  const s = Math.round(y - 0.5);
  if (s < 0 || s > 4 || x < 0 || x >= GENISLIK) return null;
  for (const k of SIRALAR[s]) if (x >= k.x0 && x < k.x1) return k;
  return null;
}
// Fiziksel komşular: aynı sırada yan yana olanlar + alt/üst sırada üst üste binenler.
const KOMSU = [];
for (const k of TUS) {
  KOMSU[k.i] = TUS.filter((o) => o !== k && (
    (o.s === k.s && (Math.abs(o.x1 - k.x0) < 1e-6 || Math.abs(o.x0 - k.x1) < 1e-6))
    || (Math.abs(o.s - k.s) === 1 && o.x0 < k.x1 - 0.25 && o.x1 > k.x0 + 0.25))).map((o) => o.i);
}
// Tuşlar arası adım sayısı (zincirleme efekti için)
const ADIM_UZAKLIK = [];
for (const k of TUS) {
  const d = new Uint8Array(TOPLAM).fill(255); d[k.i] = 0; const q = [k.i];
  while (q.length) { const u = q.shift(); for (const n of KOMSU[u]) if (d[n] === 255) { d[n] = d[u] + 1; q.push(n); } }
  ADIM_UZAKLIK[k.i] = d;
}
// G x Y ızgarası: her tuşun kapladığı hücreler (ateş, dalga, ekran örneklemesi).
const inceOnbellek = new Map();
function inceHucreler(G, Y) {
  const anahtar = G + 'x' + Y;
  let l = inceOnbellek.get(anahtar);
  if (!l) {
    l = [];
    const sx = G / GENISLIK, sy = Y / YUKSEKLIK;
    for (const k of TUS) {
      const hs = [];
      const y0 = Math.floor(k.s * sy), y1 = Math.max(y0 + 1, Math.ceil((k.s + 1) * sy));
      const x0 = Math.floor(k.x0 * sx + 1e-6), x1 = Math.max(x0 + 1, Math.ceil(k.x1 * sx - 1e-6));
      for (let y = y0; y < Math.min(Y, y1); y++) for (let x = x0; x < Math.min(G, x1); x++) hs.push(y * G + x);
      l[k.i] = hs;
    }
    inceOnbellek.set(anahtar, l);
  }
  return l;
}
function inceOrt(dizi, G, Y, k) {
  const hs = inceHucreler(G, Y)[k.i];
  let t = 0;
  for (const h of hs) t += dizi[h];
  return t / hs.length;
}
function ekranRengi(hucre, k) {
  const hs = inceHucreler(16, 5)[k.i];
  let r = 0, g = 0, b = 0;
  for (const h of hs) { r += hucre[h * 3]; g += hucre[h * 3 + 1]; b += hucre[h * 3 + 2]; }
  const n = hs.length || 1;
  return [r / n, g / n, b / n];
}

// Yön seçimleri
export const YONLER = {
  saga: 'Sağa', sola: 'Sola', asagi: 'Aşağı', yukari: 'Yukarı',
  capraz: 'Çapraz, sağ aşağı', capraz2: 'Çapraz, sol yukarı', disa: 'Merkezden dışa', ice: 'Dıştan merkeze',
};
// Tuşun seçilen yöndeki ilerleme değeri (tuş birimi). Dikey yönler 5 sırada
// da görünür bir dalga olsun diye 2,2 kat açılır.
function yonDegeri(yon, k) {
  switch (yon) {
    case 'sola': return GENISLIK - k.x;
    case 'asagi': return k.y * 2.2;
    case 'yukari': return (YUKSEKLIK - k.y) * 2.2;
    case 'capraz': return (k.x + k.y * 2.2) * 0.8;
    case 'capraz2': return (GENISLIK - k.x + (YUKSEKLIK - k.y) * 2.2) * 0.8;
    case 'disa': return k.r * 1.3;
    case 'ice': return (10 - k.r) * 1.3;
    default: return k.x;
  }
}
function yonOrani(yon, k) {
  switch (yon) {
    case 'sola': return 1 - k.nx;
    case 'asagi': return k.ny;
    case 'yukari': return 1 - k.ny;
    case 'capraz': return (k.nx + k.ny) / 2;
    case 'capraz2': return 1 - (k.nx + k.ny) / 2;
    case 'disa': return sinirla(k.r / 8.2);
    case 'ice': return 1 - sinirla(k.r / 8.2);
    default: return k.nx;
  }
}
export const hizKatsayi = (h) => 2 ** ((h - 50) / 20);

// ---- yardımcılar -----------------------------------------------------------------
// Tuş başına sönerek kalan renk tamponu (iz bırakan parçacıklar için).
class Tampon {
  constructor() { this.d = new Float32Array(TOPLAM * 3); }
  sondur(f) { for (let j = 0; j < this.d.length; j++) this.d[j] *= f; }
  ekle(i, c, w) { const o = i * 3; for (let j = 0; j < 3; j++) { const v = c[j] * w; if (v > this.d[o + j]) this.d[o + j] = v; } }
  al(i) { const o = i * 3; return [this.d[o], this.d[o + 1], this.d[o + 2]]; }
}
// Hareket eden bir noktanın arkasındaki iz (kuyruklu yıldız gibi). 0..1
function iz(k, hx, hy, vx, vy, uz, kalin = 0.5) {
  const n = Math.hypot(vx, vy) || 1; const ux = vx / n, uy = vy / n;
  const dx = k.x - hx, dy = k.y - hy;
  const ileri = dx * ux + dy * uy;
  if (ileri > 0.8 || ileri < -uz - 1) return 0;
  const yan = Math.abs(dx * uy - dy * ux);
  if (yan > kalin * 2.5) return 0;
  return (ileri > 0 ? zil(ileri, 0.45) : Math.exp((ileri / Math.max(0.3, uz)) * 2)) * zil(yan, kalin);
}
// Tepki efektleri: zemin siyahsa saydam katman gibi davranır (alttaki katman
// görünür); değilse zeminin üstüne çizer.
function tepki(p, c, v) {
  v = sinirla(v);
  if (p.arka && p.arka !== '#000000') return karis(hex(p.arka), c, v);
  return [c[0], c[1], c[2], v];
}
// Ömrü dolmamış basışlar, en yeniden eskiye: [[olay, yaş], ...]
function taze(z, omur) {
  const l = [];
  for (let j = z.olaylar.length - 1; j >= 0; j--) {
    const o = z.olaylar[j]; const yas = z.t - o.t;
    if (yas > omur) break;
    if (yas >= 0) l.push([o, yas]);
  }
  return l;
}

// ---- ayar tanımları ---------------------------------------------------------------
const HIZ = (v = 50) => ({ id: 'hiz', ad: 'Hız', tur: 'sayi', min: 0, max: 100, adim: 1, v, bicim: 'yuzde' });
const PALET = (v = 'gokkusagi') => ({ id: 'palet', ad: 'Renk paleti', tur: 'palet', v });
const RENK = (id, ad, v) => ({ id, ad, tur: 'renk', v });
const SAYI = (id, ad, min, max, v, adim = 1, bicim) => ({ id, ad, tur: 'sayi', min, max, v, adim, bicim });
const SECIM = (id, ad, secenekler, v) => ({ id, ad, tur: 'secim', secenekler, v });
const ANAHTAR = (id, ad, v) => ({ id, ad, tur: 'anahtar', v });
const ARKA = (v = '#000000') => RENK('arka', 'Zemin rengi', v);
const SURE = (v, min = 0.2, max = 4) => SAYI('sure', 'Sönme süresi', min, max, v, 0.1, 'sn');
const YON = (v = 'saga') => SECIM('yon', 'Yön', YONLER, v);
const HASSAS = () => SAYI('hassasiyet', 'Hassasiyet', 20, 300, 100, 5, 'yuzde');

export const GRUPLAR_EFEKT = [
  ['temel', 'Temel'],
  ['desen', 'Dalga ve desen'],
  ['doga', 'Doğa ve atmosfer'],
  ['tepki', 'Tuşa tepki'],
  ['analog', 'Analog basış'],
  ['ses', 'Sese tepki'],
  ['akilli', 'Ekran, saat, sistem'],
  ['oyun', 'Oyun ve benzetim'],
];
export const KAYNAK_ADLARI = { tus: 'Tuşa basış', derinlik: 'Basış derinliği', ses: 'Bilgisayarın sesi', ekran: 'Ekran görüntüsü', sistem: 'İşlemci ve bellek' };

export const EFEKTLER = [];
const ef = (e) => { e.kaynak = e.kaynak || []; EFEKTLER.push(e); };

// =================================================================== TEMEL
ef({ id: 'sabit', ad: 'Düz renk', grup: 'temel', aciklama: 'Bütün tuşlar tek renkte yanar. Katman stüdyosunda zemin olarak da işe yarar.',
  ayarlar: [RENK('renk', 'Renk', '#3d4bff')],
  renk: (k, z, p) => hex(p.renk) });

ef({ id: 'nefes', ad: 'Nefes', grup: 'temel', aciklama: 'Işık yavaşça yanıp söner; her nefeste paletin sıradaki rengine geçer.',
  ayarlar: [PALET('gokkusagi'), HIZ(40), SAYI('taban', 'En sönük an', 0, 60, 0, 1, 'yuzde')],
  renk: (k, z, p) => {
    const T = z.tl * 0.3; const n = Math.floor(T);
    return carp(palAdim(p, n), p.taban / 100 + (1 - p.taban / 100) * Math.sin((T - n) * Math.PI) ** 2);
  } });

ef({ id: 'spektrum', ad: 'Renk döngüsü', grup: 'temel', aciklama: 'Bütün klavye aynı anda paletin renkleri arasında yumuşakça dolaşır.',
  ayarlar: [PALET('gokkusagi'), HIZ(40)],
  renk: (k, z, p) => pal(p, z.tl * 0.06) });

ef({ id: 'renk-gecisi', ad: 'Renk geçişi', grup: 'temel', aciklama: 'Her renkte bir süre durur, sonra bir sonrakine akar.',
  ayarlar: [PALET('neon'), HIZ(40), SAYI('bekle', 'Renkte kalma', 0, 90, 50, 1, 'yuzde')],
  renk: (k, z, p) => {
    const T = z.tl * 0.25; const n = Math.floor(T); const f = T - n; const b = p.bekle / 100;
    return karis(palAdim(p, n), palAdim(p, n + 1), f < b ? 0 : yumusak((f - b) / (1 - b)));
  } });

ef({ id: 'renk-nabzi', ad: 'Renk nabzı', grup: 'temel', aciklama: 'Kısa bir parlamayla yanar, yavaşça söner; her vuruşta renk değişir.',
  ayarlar: [PALET('siberpunk'), HIZ(50)],
  renk: (k, z, p) => {
    const T = z.tl * 0.7; const n = Math.floor(T); const f = T - n;
    return carp(palAdim(p, n), f < 0.12 ? f / 0.12 : Math.exp(-(f - 0.12) * 4));
  } });

ef({ id: 'flas', ad: 'Flaş', grup: 'temel', aciklama: 'Hızlı yanıp söner. Işığa duyarlıysan düşük hızda kullan.',
  ayarlar: [PALET('beyaz'), HIZ(35), SAYI('doluluk', 'Yanık kalma', 5, 80, 25, 1, 'yuzde')],
  renk: (k, z, p) => { const T = z.tl * 2.2; const n = Math.floor(T); return T - n < p.doluluk / 100 ? palAdim(p, n) : SIYAH; } });

ef({ id: 'gradyan', ad: 'Gradyan', grup: 'temel', aciklama: 'Palet klavyenin bir ucundan öbürüne yayılır; istersen yavaşça kayar.',
  ayarlar: [PALET('gunbatimi'), YON('saga'), SAYI('kayma', 'Kayma hızı', 0, 100, 0, 1, 'yuzde')],
  durum: () => ({ faz: 0 }),
  adim: (z, p, s) => { s.faz += z.dt * (p.kayma / 100) * 0.3; },
  renk: (k, z, p, s) => palK(p, pingpong(yonOrani(p.yon, k) + s.faz)) });

ef({ id: 'mum', ad: 'Mum ışığı', grup: 'temel', aciklama: 'Sıcak, hafifçe titreyen bir alev ışığı.',
  ayarlar: [RENK('renk', 'Alev rengi', '#ff7a1a'), SAYI('titreme', 'Titreme', 0, 100, 60, 1, 'yuzde'), HIZ(50)],
  renk: (k, z, p) => {
    const T = z.tl * 2.2;
    const n = gurultu(0.5, 0.5, T) * 0.65 + gurultu(k.x * 0.35, k.y * 0.5, T * 1.3) * 0.35;
    const v = 1 - (p.titreme / 100) * (1 - sinirla((n - 0.2) * 1.6)) * 0.85;
    return carp(karis(hex('#ff2a00'), hex(p.renk), v), 0.25 + 0.75 * v);
  } });

ef({ id: 'kalp', ad: 'Kalp atışı', grup: 'temel', aciklama: 'İki vuruşlu bir kalp ritmi merkezden kenarlara yayılır.',
  ayarlar: [RENK('renk', 'Renk', '#ff1744'), SAYI('nabiz', 'Nabız (vuruş/dk)', 40, 180, 72)],
  durum: () => ({ faz: 0 }),
  adim: (z, p, s) => { s.faz = (s.faz + (z.dt * p.nabiz) / 60) % 1000; },
  renk: (k, z, p, s) => {
    const f = kesir(s.faz - k.r * 0.022);
    return carp(hex(p.renk), 0.06 + 0.94 * Math.max(zil(f - 0.04, 0.045), 0.65 * zil(f - 0.24, 0.05), zil(f - 1.04, 0.045)));
  } });

ef({ id: 'polis', ad: 'Çakar', grup: 'temel', aciklama: 'Klavyenin iki yarısı sırayla üçer kez çakar.',
  ayarlar: [RENK('renk1', 'Sol renk', '#ff1a1a'), RENK('renk2', 'Sağ renk', '#1a3dff'), HIZ(50)],
  renk: (k, z, p) => {
    const f = kesir(z.tl * 0.9); const solda = k.x < KX; const yerel = (f % 0.5) * 2;
    const yanar = kesir(yerel * 3) < 0.5 && yerel < 0.95 && solda === f < 0.5;
    return carp(hex(solda ? p.renk1 : p.renk2), yanar ? 1 : 0.04);
  } });

ef({ id: 'disko', ad: 'Disko', grup: 'temel', aciklama: 'Her vuruşta rastgele tuşlar paletten rastgele renklerle yanar.',
  ayarlar: [PALET('neon'), HIZ(50), SAYI('yogunluk', 'Doluluk', 10, 100, 55, 1, 'yuzde')],
  renk: (k, z, p) => {
    const T = z.tl * 2; const n = Math.floor(T);
    if (hash2(k.i, n) > p.yogunluk / 100) return SIYAH;
    return carp(pal(p, hash2(k.i * 3.1, n * 1.7)), 1 - (T - n) * 0.65);
  } });

ef({ id: 'konfeti', ad: 'Konfeti', grup: 'temel', aciklama: 'Rastgele tuşlarda kısa, renkli parıltılar.',
  ayarlar: [PALET('tropik'), HIZ(50), SAYI('yogunluk', 'Yoğunluk', 5, 100, 40, 1, 'yuzde')],
  renk: (k, z, p) => {
    const T = z.tl * 1.5 + hash(k.i) * 7; const n = Math.floor(T);
    return hash2(k.i, n) < p.yogunluk / 100 ? carp(pal(p, hash2(k.i * 1.3, n * 2.1)), Math.exp(-(T - n) * 4)) : SIYAH;
  } });

ef({ id: 'yilbasi', ad: 'Yılbaşı ışıkları', grup: 'temel', aciklama: 'Tuşlar renkli bir ampul dizisi gibi parıldar ya da sırayla yanar.',
  ayarlar: [PALET('yilbasi'), HIZ(40), SECIM('desen', 'Desen', { parilti: 'Parıltı', kovala: 'Kovalamaca', dalga: 'Yavaş dalga' }, 'parilti')],
  renk: (k, z, p) => {
    const T = z.tl; let v;
    if (p.desen === 'kovala') v = (k.c + k.s + Math.floor(T * 3)) % 3 === 0 ? 1 : 0.12;
    else if (p.desen === 'dalga') v = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(k.x * 0.8 - T * 3));
    else v = 0.2 + 0.8 * sinirla((gurultu(k.i * 0.71, 3.3, T * 1.4) - 0.25) * 1.8) ** 2;
    return carp(palAdim(p, k.c + k.s * 2), v);
  } });

// =================================================================== DALGA VE DESEN
ef({ id: 'gokkusagi-dalgasi', ad: 'Gökkuşağı dalgası', grup: 'desen', aciklama: 'Renkler seçtiğin yönde klavye boyunca akar.',
  ayarlar: [PALET('gokkusagi'), HIZ(50), YON('saga'), SAYI('olcek', 'Dalga boyu', 4, 40, 16)],
  renk: (k, z, p) => pal(p, yonDegeri(p.yon, k) / p.olcek - z.tl * 0.25) });

ef({ id: 'renk-dalgasi', ad: 'Renk dalgası', grup: 'desen', aciklama: 'Tek renkli bir ışık bandı koyu zeminin üzerinden geçer.',
  ayarlar: [RENK('renk', 'Dalga rengi', '#00e5ff'), ARKA('#0a0f3d'), HIZ(50), YON('saga'), SAYI('genislik', 'Bant genişliği', 1, 10, 3, 0.5)],
  renk: (k, z, p) => {
    const L = 26; let u = kesir((yonDegeri(p.yon, k) - z.tl * 7) / L) * L;
    if (u > L / 2) u -= L;
    return karis(hex(p.arka), hex(p.renk), zil(u, p.genislik));
  } });

ef({ id: 'halka-dalgasi', ad: 'Halka dalgası', grup: 'desen', aciklama: 'İç içe halkalar bir noktadan yayılır.',
  ayarlar: [PALET('neon'), HIZ(50), SAYI('olcek', 'Halka aralığı', 2, 12, 5, 0.5), SECIM('merkez', 'Merkez', { orta: 'Ortada', sol: 'Solda', sag: 'Sağda' }, 'orta')],
  renk: (k, z, p) => {
    const cx = p.merkez === 'sol' ? 0 : p.merkez === 'sag' ? GENISLIK : KX;
    const f = Math.hypot(k.x - cx, (k.y - KY) * 1.3) / p.olcek - z.tl * 0.5;
    const v = 0.5 + 0.5 * Math.cos(f * TAM);
    return carp(pal(p, f * 0.2), v * v);
  } });

ef({ id: 'cark', ad: 'Çark', grup: 'desen', aciklama: 'Renkler merkezin çevresinde bir çark gibi döner.',
  ayarlar: [PALET('gokkusagi'), HIZ(50), SECIM('donus', 'Dönüş', { saat: 'Saat yönünde', ters: 'Saat yönünün tersine' }, 'saat'), SAYI('kol', 'Renk tekrarı', 1, 4, 1)],
  renk: (k, z, p) => pal(p, (k.a / TAM) * p.kol - (p.donus === 'ters' ? -1 : 1) * z.tl * 0.2) });

ef({ id: 'spiral', ad: 'Spiral', grup: 'desen', aciklama: 'Renkler merkezden dışa doğru kıvrılarak döner.',
  ayarlar: [PALET('gokkusagi'), HIZ(50), SAYI('sarim', 'Sarım', 1, 10, 4)],
  renk: (k, z, p) => pal(p, k.a / TAM + (k.ra / 9) * p.sarim * 0.25 - z.tl * 0.25) });

ef({ id: 'hipnoz', ad: 'Hipnoz', grup: 'desen', aciklama: 'Koyu aralıklı spiral kollar merkezin çevresinde döner.',
  ayarlar: [PALET('galaksi'), HIZ(45), SAYI('kol', 'Kol sayısı', 1, 6, 2)],
  renk: (k, z, p) => {
    const f = (k.a / TAM) * p.kol + k.ra * 0.18 - z.tl * 0.4;
    return carp(pal(p, 0.55 + k.ra * 0.05 - z.tl * 0.05), (0.5 + 0.5 * Math.cos(f * TAM)) ** 1.6);
  } });

ef({ id: 'plazma', ad: 'Plazma', grup: 'desen', aciklama: 'İç içe geçen dalgalar akışkan, sürekli değişen bir desen oluşturur.',
  ayarlar: [PALET('siberpunk'), HIZ(50), SAYI('olcek', 'Desen boyu', 2, 20, 7, 0.5)],
  renk: (k, z, p) => {
    const T = z.tl * 0.7; const x = (k.x / p.olcek) * 3, y = (k.y / p.olcek) * 5;
    const v = Math.sin(x + T) + Math.sin((y + T) * 0.8) + Math.sin((x + y + T) * 0.6)
      + Math.sin(Math.hypot(x - 3 + Math.sin(T * 0.7) * 2.5, y - 1.5 + Math.cos(T * 0.5) * 1.5) * 1.3 - T);
    return pal(p, v / 8 + 0.5 + T * 0.03);
  } });

ef({ id: 'lav-lambasi', ad: 'Lav lambası', grup: 'desen', aciklama: 'Yumuşak damlalar ağır ağır süzülür, birleşip ayrılır.',
  ayarlar: [PALET('lav'), HIZ(35), SAYI('top', 'Damla sayısı', 2, 8, 5)],
  durum: () => ({ d: [] }),
  adim: (z, p, s) => {
    const T = z.tl * 0.5; s.d = [];
    for (let j = 0; j < p.top; j++) {
      s.d.push([KX + 7 * Math.sin(T * (0.31 + j * 0.07) + j * 1.7), KY + 2.3 * Math.sin(T * (0.23 + j * 0.05) + j * 2.3), 1.1 + 0.4 * hash(j)]);
    }
  },
  renk: (k, z, p, s) => {
    let f = 0;
    for (const [x, y, r] of s.d) f += (r * r) / ((k.x - x) ** 2 + ((k.y - y) * 1.6) ** 2 + 0.3);
    return palK(p, 0.08 + sinirla((f - 0.55) / 1.3) * 0.92);
  } });

ef({ id: 'suluboya', ad: 'Suluboya', grup: 'desen', aciklama: 'Renk lekeleri kâğıda dağılan boya gibi yavaşça karışır.',
  ayarlar: [PALET('pastel'), HIZ(35), SAYI('olcek', 'Leke boyu', 2, 20, 8, 0.5)],
  renk: (k, z, p) => {
    const T = z.tl * 0.15;
    const n = fbm(k.x / p.olcek, (k.y / p.olcek) * 1.6, T, 3);
    const m = fbm(k.x / p.olcek + 7.3, (k.y / p.olcek) * 1.6 - 3.1, T * 1.3, 2);
    return pal(p, n * 1.8 + m * 0.7 + T * 0.15);
  } });

ef({ id: 'tarayici', ad: 'Tarayıcı', grup: 'desen', aciklama: 'Bir ışık çubuğu iz bırakarak bir uçtan öbürüne gidip gelir.',
  ayarlar: [RENK('renk', 'Renk', '#ff1a1a'), HIZ(50), SAYI('genislik', 'Çubuk genişliği', 1, 6, 1.5, 0.5), SAYI('iz', 'İz uzunluğu', 0, 10, 4, 0.5),
    SECIM('eksen', 'Eksen', { yatay: 'Yatay', dikey: 'Dikey' }, 'yatay'), ARKA('#000000')],
  renk: (k, z, p) => {
    const yatay = p.eksen !== 'dikey'; const L = yatay ? 15 : 4;
    const f = kesir(z.tl * 0.45); const ileri = f < 0.5;
    const d = (yatay ? k.x : k.y) - (0.5 + (ileri ? f * 2 : 2 - f * 2) * L);
    const geride = ileri ? -d : d;
    const v = Math.max(zil(d, p.genislik * 0.6), geride > 0 && p.iz > 0 ? Math.exp(-geride / (p.iz * 0.45)) * 0.65 : 0);
    return karis(hex(p.arka), hex(p.renk), v);
  } });

ef({ id: 'kayan-isiklar', ad: 'Kayan ışıklar', grup: 'desen', aciklama: 'Aralıklı renk şeritleri tiyatro tabelası gibi kayar.',
  ayarlar: [PALET('retro'), HIZ(50), YON('saga'), SAYI('aralik', 'Şerit aralığı', 2, 8, 3, 0.5)],
  renk: (k, z, p) => { const d = (yonDegeri(p.yon, k) - z.tl * 4) / p.aralik; return carp(palAdim(p, Math.floor(d)), kesir(d) < 0.5 ? 1 : 0.05); } });

ef({ id: 'cerceve', ad: 'Çerçeve koşusu', grup: 'desen', aciklama: 'Işıklar klavyenin dış kenarı boyunca tur atar.',
  ayarlar: [PALET('neon'), HIZ(50), SAYI('sayi', 'Işık sayısı', 1, 4, 2), SAYI('kuyruk', 'Kuyruk', 1, 10, 5, 0.5), RENK('ic', 'İç tuşlar', '#05060f')],
  renk: (k, z, p) => {
    if (k.u === null) return hex(p.ic);
    let v = 0, sec = 0;
    for (let j = 0; j < p.sayi; j++) {
      const w = Math.exp((-kesir(z.tl * 0.12 + j / p.sayi - k.u) * 38) / p.kuyruk);
      if (w > v) { v = w; sec = j; }
    }
    return karis(hex(p.ic), pal(p, sec / p.sayi + z.tl * 0.02), v);
  } });

ef({ id: 'radar', ad: 'Radar', grup: 'desen', aciklama: 'Dönen bir tarama ışını arkasında sönen bir iz bırakır; geçtiği yerde hedefler belirir.',
  ayarlar: [RENK('renk', 'Renk', '#3dff7a'), HIZ(45), SAYI('iz', 'İz uzunluğu', 1, 10, 5, 0.5)],
  renk: (k, z, p) => {
    const d = kesir(z.tl * 0.25 - kesir(k.a / TAM));
    const hedef = hash(k.i * 3.7) > 0.86 ? Math.exp(-d * 3) * 0.9 : 0;
    return carp(hex(p.renk), 0.04 + 0.96 * Math.max(Math.exp((-d * 30) / p.iz), hedef));
  } });

ef({ id: 'kesisen', ad: 'Kesişen ışınlar', grup: 'desen', aciklama: 'Yatay ve dikey iki ışın klavyede gezinir; kesiştikleri yerde renkler karışır.',
  ayarlar: [PALET('neon'), HIZ(50)],
  renk: (k, z, p) => {
    const T = z.tl;
    const a = zil(k.x - (KX + 7.3 * Math.sin(T * 0.9)), 1.1), b = zil(k.y - (KY + 2 * Math.sin(T * 1.3 + 1)), 0.6);
    return topla(carp(palAdim(p, 0), a), carp(palAdim(p, 2), b));
  } });

ef({ id: 'zikzak', ad: 'Zikzak', grup: 'desen', aciklama: 'Ok biçimli şeritler klavye boyunca ilerler.',
  ayarlar: [PALET('vaporwave'), HIZ(50), SECIM('yon', 'Yön', { saga: 'Sağa', sola: 'Sola' }, 'saga'), SAYI('olcek', 'Desen boyu', 2, 12, 4, 0.5)],
  renk: (k, z, p) => {
    const f = ((p.yon === 'sola' ? -k.x : k.x) - Math.abs(k.y - KY) * 1.3) / p.olcek - z.tl * 0.6;
    return carp(palAdim(p, Math.floor(f)), 0.3 + 0.7 * (0.5 + 0.5 * Math.cos(f * TAM)));
  } });

ef({ id: 'osiloskop', ad: 'Sinüs çizgisi', grup: 'desen', aciklama: 'Bir sinüs eğrisi osiloskop ekranındaki gibi klavyede kıvrılır.',
  ayarlar: [RENK('renk', 'Çizgi rengi', '#00ffd5'), ARKA('#020814'), HIZ(50), SAYI('genlik', 'Genlik', 0, 100, 80, 1, 'yuzde'), SAYI('frekans', 'Sıklık', 1, 6, 2, 0.5)],
  renk: (k, z, p) => {
    const y = KY + 2 * (p.genlik / 100) * Math.sin((k.x / GENISLIK) * p.frekans * TAM - z.tl * 2);
    return karis(hex(p.arka), hex(p.renk), Math.exp(-((k.y - y) ** 2) * 2.2));
  } });

ef({ id: 'silme', ad: 'Silme geçişi', grup: 'desen', aciklama: 'Her yeni renk klavyeyi bir uçtan öbürüne silerek gelir.',
  ayarlar: [PALET('tropik'), HIZ(45), YON('saga')],
  renk: (k, z, p) => {
    const T = z.tl * 0.35; const n = Math.floor(T); const kenar = (T - n) * 1.3 - 0.15;
    return karis(palAdim(p, n), palAdim(p, n + 1), sinirla((kenar - yonOrani(p.yon, k)) / 0.12 + 0.5));
  } });

const ekg = (f) => 0.12 * zil(f - 0.18, 0.05) - 0.15 * zil(f - 0.38, 0.02) + zil(f - 0.42, 0.025) - 0.3 * zil(f - 0.46, 0.02) + 0.25 * zil(f - 0.7, 0.07);
ef({ id: 'ekg', ad: 'Nabız monitörü', grup: 'desen', aciklama: 'Bir kalp monitörü çizgisi soldan sağa tarar ve arkasında sönen bir iz bırakır.',
  ayarlar: [RENK('renk', 'Renk', '#2bff88'), HIZ(50)],
  renk: (k, z, p) => {
    let geri = kesir(z.tl * 0.3) * 19 - 1.5 - k.x;
    if (geri < -0.4) geri += 19;
    const y = KY - ekg(kesir(k.x / 8)) * 2.1; const yakin = Math.exp(-((k.y - y) ** 2) * 2.5);
    return carp(hex(p.renk), yakin * Math.exp(-Math.max(0, geri) / 5) + (Math.abs(geri) < 0.6 ? 0.25 * yakin : 0));
  } });

ef({ id: 'mozaik', ad: 'Mozaik', grup: 'desen', aciklama: 'Kareler kendi ritimleriyle renk değiştirir.',
  ayarlar: [PALET('tropik'), HIZ(40), SAYI('boyut', 'Karo boyu', 1, 4, 2, 0.5)],
  renk: (k, z, p) => {
    const bx = Math.floor(k.x / p.boyut), by = Math.floor(k.y / p.boyut);
    const T = z.tl * 0.5 + hash2(bx, by) * 3; const n = Math.floor(T);
    return karis(pal(p, hash2(bx * 7 + n, by * 3)), pal(p, hash2(bx * 7 + n + 1, by * 3)), yumusak(sinirla((T - n - 0.7) / 0.3)));
  } });

ef({ id: 'girisim', ad: 'Girişim', grup: 'desen', aciklama: 'Gezinen iki kaynaktan çıkan dalgalar üst üste binerek desen oluşturur.',
  ayarlar: [PALET('buz'), HIZ(50), SAYI('olcek', 'Dalga boyu', 1, 6, 2.5, 0.5)],
  renk: (k, z, p) => {
    const T = z.tl;
    const d1 = Math.hypot(k.x - (KX + 6 * Math.sin(T * 0.37)), k.y - (KY + 2 * Math.sin(T * 0.53)));
    const d2 = Math.hypot(k.x - (KX + 6 * Math.sin(T * 0.29 + 2)), k.y - (KY + 2 * Math.cos(T * 0.41)));
    return palK(p, (Math.sin((d1 / p.olcek) * TAM - T * 3) + Math.sin((d2 / p.olcek) * TAM - T * 3)) / 4 + 0.5);
  } });

ef({ id: 'kaleydoskop', ad: 'Kaleydoskop', grup: 'desen', aciklama: 'Aynalı dilimlerde dönen, simetrik bir renk deseni.',
  ayarlar: [PALET('galaksi'), HIZ(40), SAYI('dilim', 'Ayna sayısı', 2, 8, 6)],
  renk: (k, z, p) => {
    const dilim = TAM / p.dilim; const T = z.tl * 0.3;
    const a = Math.abs((((k.a + T * 0.4) % dilim) + dilim) % dilim - dilim / 2);
    const u = Math.cos(a) * k.ra, v = Math.sin(a) * k.ra;
    return pal(p, fbm(u * 0.22 + T, v * 0.22, T * 0.5, 2) * 2.2 + k.ra * 0.04 - T * 0.1);
  } });

ef({ id: 'sok-dalgasi', ad: 'Şok dalgası', grup: 'desen', aciklama: 'Merkezden düzenli aralıklarla tek ve güçlü bir halka yayılır.',
  ayarlar: [PALET('neon'), HIZ(50), SAYI('kalinlik', 'Halka kalınlığı', 0.5, 4, 1.5, 0.5)],
  renk: (k, z, p) => {
    const T = z.tl * 0.5; const n = Math.floor(T); const f = T - n;
    return carp(palAdim(p, n), zil(Math.hypot(k.x - KX, (k.y - KY) * 1.4) - f * 11, p.kalinlik) * (1 - f * 0.7));
  } });

ef({ id: 'spot', ad: 'Spot ışığı', grup: 'desen', aciklama: 'Yumuşak bir ışık hüzmesi karanlık klavyede dolaşır.',
  ayarlar: [PALET('altin'), HIZ(40), SAYI('boyut', 'Işık boyu', 1, 6, 3, 0.5)],
  renk: (k, z, p) => {
    const T = z.tl * 0.5;
    const d = Math.hypot(k.x - (KX + 6.5 * Math.sin(T * 1.1) * Math.cos(T * 0.37)), (k.y - (KY + 1.8 * Math.sin(T * 1.7 + 1))) * 1.3);
    return carp(palK(p, 1 - sinirla(d / (p.boyut * 2))), zil(d, p.boyut) * 0.97 + 0.03);
  } });

// =================================================================== DOĞA VE ATMOSFER
// Düşen damlalar: her damla bir x konumundan iner, her sırada o x'i kapsayan
// tek tuşu yakar (yağmur, dijital yağmur).
function damlaAdim(z, s, oran, hizMin, hizMax, uzMin, uzMax) {
  s.d = s.d || []; s.b = (s.b || 0) + z.dt * oran * z.hz;
  while (s.b >= 1) {
    s.b -= 1;
    s.d.push({ x: 0.1 + Math.random() * 15.8, y: -0.5 - Math.random(), v: hizMin + Math.random() * (hizMax - hizMin), uz: uzMin + Math.random() * (uzMax - uzMin) });
  }
  for (const d of s.d) d.y += d.v * z.dt * z.hz;
  s.d = s.d.filter((d) => d.y - d.uz < YUKSEKLIK + 0.5);
  if (s.d.length > 80) s.d.splice(0, s.d.length - 80);
}
function damlaDeger(k, s) {
  let v = 0, bas = 0;
  for (const d of s.d || []) {
    if (d.x < k.x0 || d.x >= k.x1) continue;
    const geri = d.y - k.y;
    if (geri < -0.5 || geri > d.uz) continue;
    const w = geri < 0 ? 1 + geri * 2 : Math.exp(-geri / (d.uz * 0.45));
    if (w > v) v = w;
    if (Math.abs(geri) < 0.5) bas = Math.max(bas, 1 - Math.abs(geri) * 2);
  }
  return [v, bas];
}

ef({ id: 'yagmur', ad: 'Yağmur', grup: 'doga', aciklama: 'Damlalar tuşların üzerinden aşağı süzülür.',
  ayarlar: [RENK('renk', 'Damla rengi', '#6ec8ff'), ARKA('#00040f'), HIZ(50), SAYI('yogunluk', 'Yoğunluk', 10, 100, 50, 1, 'yuzde')],
  adim: (z, p, s) => damlaAdim(z, s, 2 + (p.yogunluk / 100) * 14, 5, 9, 0.8, 1.8),
  renk: (k, z, p, s) => { const [v, bas] = damlaDeger(k, s); return karis(hex(p.arka), karis(hex(p.renk), BEYAZ, bas * 0.35), v); } });

ef({ id: 'dijital-yagmur', ad: 'Dijital yağmur', grup: 'doga', aciklama: 'Yeşil kod satırları yukarıdan yağmur gibi akar.',
  ayarlar: [RENK('renk', 'Renk', '#2bff6a'), HIZ(45), SAYI('yogunluk', 'Yoğunluk', 10, 100, 60, 1, 'yuzde')],
  adim: (z, p, s) => damlaAdim(z, s, 2 + (p.yogunluk / 100) * 10, 2.5, 6, 2.5, 5),
  renk: (k, z, p, s) => {
    const [v, bas] = damlaDeger(k, s);
    return karis(carp(hex(p.renk), v * (0.75 + 0.25 * hash2(k.i, Math.floor(z.t * 12)))), [0.85, 1, 0.9], bas * 0.8);
  } });

ef({ id: 'kar', ad: 'Kar yağışı', grup: 'doga', aciklama: 'Kar taneleri salınarak düşer, alt sırada birikip yavaşça erir.',
  ayarlar: [ARKA('#06122b'), HIZ(40), SAYI('yogunluk', 'Yoğunluk', 10, 100, 45, 1, 'yuzde')],
  durum: () => ({ t: [], b: new Float32Array(TOPLAM), sayac: 0 }),
  adim: (z, p, s) => {
    s.sayac += z.dt * z.hz * (1 + (p.yogunluk / 100) * 7);
    while (s.sayac >= 1) { s.sayac--; s.t.push({ x: Math.random() * GENISLIK, y: -0.6, v: 0.9 + Math.random() * 0.8, f: Math.random() * TAM, gx: 0 }); }
    for (const t of s.t) { t.y += t.v * z.dt * z.hz; t.gx = t.x + 0.6 * Math.sin(z.tl * 1.3 + t.f); }
    for (const t of s.t) if (t.y > 4.6) { const k = enYakinTus(sinirla(t.gx, 0, 15.99), 4.5); if (k) s.b[k.i] = Math.min(1, s.b[k.i] + 0.12); }
    s.t = s.t.filter((t) => t.y <= 4.6).slice(-60);
    const e = Math.exp(-z.dt * 0.08);
    for (let j = 0; j < TOPLAM; j++) s.b[j] *= e;
  },
  renk: (k, z, p, s) => {
    let v = s.b[k.i] * 0.8;
    for (const t of s.t) { const d2 = (k.x - t.gx) ** 2 / 0.45 + (k.y - t.y) ** 2 / 0.3; if (d2 < 4) v = Math.max(v, Math.exp(-d2)); }
    return karis(hex(p.arka), [0.92, 0.96, 1], v);
  } });

// Ateş benzetimi: alttan ısı verilir, ısı yukarı taşınırken soğur. Isıyı yavaşça
// gezinen alev dilleri verir; dillerin arası ve uçları koyu kırmızıya söner.
const ATES_G = 32, ATES_Y = 12;
function atesAdim(s, z, guc, soguma) {
  const h = s.isi; s.acc = (s.acc || 0) + z.dt * 30 * z.hz; let n = 0;
  while (s.acc >= 1 && n++ < 4) {
    s.acc -= 1; s.sure = (s.sure || Math.random() * 100) + 1 / 30;
    for (let x = 0; x < ATES_G; x++) {
      const dil = 0.6 * gurultu(x * 0.2, s.sure * 0.8, 3.1) + 0.4 * gurultu(x * 0.45 + 40, s.sure * 1.8, 8.2);
      h[(ATES_Y - 1) * ATES_G + x] = guc * (0.34 + 0.66 * yumusak(sinirla((dil - 0.22) * 1.9))) * (0.86 + 0.14 * Math.random());
    }
    for (let y = 0; y < ATES_Y - 1; y++) {
      const a = (y + 1) * ATES_G, b = Math.min(ATES_Y - 1, y + 2) * ATES_G;
      for (let x = 0; x < ATES_G; x++) {
        const t = h[a + Math.max(0, x - 1)] + h[a + x] + h[a + Math.min(ATES_G - 1, x + 1)] + h[b + x];
        h[y * ATES_G + x] = Math.max(0, t / 4 - soguma * (0.6 + Math.random() * 0.8));
      }
    }
  }
  if (s.acc > 4) s.acc = 0;
}
ef({ id: 'ates', ad: 'Ateş', grup: 'doga', aciklama: 'Alttan yükselen, gerçekçi biçimde titreşen alevler.',
  ayarlar: [PALET('ates'), HIZ(50), SAYI('yukseklik', 'Alev boyu', 10, 100, 60, 1, 'yuzde')],
  durum: () => ({ isi: new Float32Array(ATES_G * ATES_Y) }),
  adim: (z, p, s) => atesAdim(s, z, 1, 0.025 + (1 - p.yukseklik / 100) * 0.075),
  renk: (k, z, p, s) => palK(p, sinirla(inceOrt(s.isi, ATES_G, ATES_Y, k) * 1.15)) });

ef({ id: 'simsek', ad: 'Fırtına', grup: 'doga', aciklama: 'Koyu bulutların arasında ara ara şimşek çakar.',
  ayarlar: [RENK('renk', 'Şimşek rengi', '#d6dcff'), RENK('bulut', 'Bulut rengi', '#20283f'), HIZ(50)],
  durum: () => ({ sonraki: 0.5, vurus: null }),
  adim: (z, p, s) => {
    if (s.sonraki > z.t + 30) s.sonraki = z.t + 1;
    if (z.t < s.sonraki) return;
    const yol = [2 + Math.random() * 12];
    for (let r = 1; r < 5; r++) yol.push(sinirla(yol[r - 1] + (Math.random() - 0.5) * 2.4, 0.3, 15.7));
    s.vurus = { t: z.t, yol }; s.sonraki = z.t + (1.2 + Math.random() * 4) / z.hz;
  },
  renk: (k, z, p, s) => {
    const bulut = 0.5 + 0.5 * fbm(k.x * 0.2 + z.tl * 0.15, k.y * 0.5, z.tl * 0.1, 2);
    let c = carp(hex(p.bulut), 0.15 + 1.5 * sinirla((bulut - 0.62) * 3.2));
    const v = s.vurus;
    if (v) {
      const yas = z.t - v.t;
      const parla = 0.55 * Math.exp(-yas * 9) + (yas > 0.13 ? 0.35 * Math.exp(-(yas - 0.13) * 10) : 0);
      const dal = Math.abs(k.x - v.yol[k.s]) < 0.7 ? Math.exp(-yas * 3.5) : 0;
      c = karis(c, hex(p.renk), sinirla(Math.max(parla * (0.6 + bulut * 0.4), dal)));
    }
    return c;
  } });

function yeniKuyruklu() {
  const sol = Math.random() < 0.5; const h = 7 + Math.random() * 6; const a = (Math.random() - 0.5) * 0.5;
  return { x: sol ? -2 : 18, y: 0.5 + Math.random() * 4, vx: (sol ? 1 : -1) * h * Math.cos(a), vy: h * Math.sin(a), tohum: Math.random() };
}
ef({ id: 'kuyruklu-yildiz', ad: 'Kuyruklu yıldızlar', grup: 'doga', aciklama: 'Parlak başlı yıldızlar uzun kuyruklarıyla klavyeyi bir uçtan öbürüne geçer.',
  ayarlar: [PALET('buz'), HIZ(50), SAYI('sayi', 'Sayı', 1, 6, 3), SAYI('kuyruk', 'Kuyruk', 1, 10, 5, 0.5)],
  durum: () => ({ y: [] }),
  adim: (z, p, s) => {
    while (s.y.length < p.sayi) { const c = yeniKuyruklu(); c.x += (c.vx > 0 ? -1 : 1) * Math.random() * 10; s.y.push(c); }
    s.y.length = Math.min(s.y.length, p.sayi);
    for (const c of s.y) {
      c.x += c.vx * z.dt * z.hz; c.y += c.vy * z.dt * z.hz;
      if (c.x < -14 || c.x > 30 || c.y < -5 || c.y > 10) Object.assign(c, yeniKuyruklu());
    }
  },
  renk: (k, z, p, s) => {
    let c = [0, 0, 0];
    for (const y of s.y) { const v = iz(k, y.x, y.y, y.vx, y.vy, p.kuyruk * 0.8); if (v > 0.01) c = topla(c, carp(palK(p, 0.45 + 0.55 * v), v)); }
    return c;
  } });

ef({ id: 'havai-fisek', ad: 'Havai fişek', grup: 'doga', aciklama: 'Alttan yükselen fişekler gökyüzünde renkli halkalar hâlinde patlar.',
  ayarlar: [PALET('gokkusagi'), HIZ(50), SAYI('siklik', 'Sıklık', 10, 100, 50, 1, 'yuzde')],
  durum: () => ({ r: [], p: [], b: 0.6 }),
  adim: (z, p, s) => {
    s.b += z.dt * z.hz * (0.4 + (p.siklik / 100) * 2.2);
    while (s.b >= 1) { s.b--; s.r.push({ x: 1.5 + Math.random() * 13, y: 5.2, hedef: 0.6 + Math.random() * 2, renk: Math.random() }); }
    for (const r of s.r) {
      r.y -= 7 * z.dt * z.hz;
      if (r.y <= r.hedef) { r.bitti = true; s.p.push({ x: r.x, y: r.y, t: z.t, renk: r.renk, R: 3 + Math.random() * 2.5 }); }
    }
    s.r = s.r.filter((r) => !r.bitti);
    s.p = s.p.filter((b) => (z.t - b.t) * z.hz < 1.8).slice(-12);
  },
  renk: (k, z, p, s) => {
    let c = [0, 0, 0];
    for (const r of s.r) {
      if (k.y >= r.y - 0.4 && Math.abs(k.x - r.x) < 0.6) c = topla(c, carp([1, 0.85, 0.6], Math.exp(-(k.y - r.y) * 0.9) * 0.9));
    }
    for (const b of s.p) {
      const yas = (z.t - b.t) * z.hz;
      const d = Math.hypot(k.x - b.x, k.y - b.y - yas * 0.5);
      const R = b.R * (1 - Math.exp(-yas * 3.2));
      const v = (zil(d - R, 0.9) * (1 - yas / 1.8) ** 1.5 + Math.exp(-yas * 10) * zil(d, 1.4)) * (0.75 + 0.25 * hash2(k.i, Math.floor(z.t * 18)));
      if (v > 0.01) c = topla(c, carp(karis(pal(p, b.renk), BEYAZ, Math.exp(-yas * 6) * 0.7), v));
    }
    return c;
  } });

ef({ id: 'ates-bocekleri', ad: 'Ateş böcekleri', grup: 'doga', aciklama: 'Karanlıkta gezinen küçük ışıklar yavaşça yanıp söner.',
  ayarlar: [RENK('renk', 'Işık rengi', '#c8ff3d'), ARKA('#020a05'), HIZ(40), SAYI('sayi', 'Sayı', 2, 20, 8)],
  durum: () => ({ b: [] }),
  adim: (z, p, s) => {
    while (s.b.length < p.sayi) s.b.push({ x: Math.random() * 16, y: Math.random() * 5, vx: 0, vy: 0, faz: Math.random() * 10, per: 2 + Math.random() * 3 });
    s.b.length = Math.min(s.b.length, p.sayi);
    const dt = z.dt;
    for (const b of s.b) {
      b.vx += ((Math.random() - 0.5) * 3 - b.vx * 0.5 + (b.x < 1 ? 1 : b.x > 15 ? -1 : 0)) * dt;
      b.vy += ((Math.random() - 0.5) * 2 - b.vy * 0.5 + (b.y < 0.5 ? 1 : b.y > 4.5 ? -1 : 0)) * dt;
      b.x += b.vx * dt * z.hz * 2; b.y += b.vy * dt * z.hz * 2; b.faz += dt * z.hz;
    }
  },
  renk: (k, z, p, s) => {
    let v = 0;
    for (const b of s.b) {
      const f = kesir(b.faz / b.per); const isik = f < 0.35 ? Math.sin((f / 0.35) * Math.PI) : 0;
      if (isik > 0) v += isik * Math.exp(-((k.x - b.x) ** 2 + (k.y - b.y) ** 2 * 1.5) / 0.8);
    }
    return karis(hex(p.arka), hex(p.renk), sinirla(v));
  } });

function yeniKabarcik(ilk) { return { x: 0.5 + Math.random() * 15, y: ilk ? Math.random() * 6 : 5.8 + Math.random(), v: 1 + Math.random() * 1.6, r: 0.55 + Math.random() * 0.5, f: Math.random() * TAM, gx: 0 }; }
ef({ id: 'kabarciklar', ad: 'Kabarcıklar', grup: 'doga', aciklama: 'Kabarcıklar dipten yüzeye salınarak yükselir.',
  ayarlar: [PALET('okyanus'), HIZ(45), SAYI('sayi', 'Sayı', 2, 20, 8)],
  durum: () => ({ b: [] }),
  adim: (z, p, s) => {
    while (s.b.length < p.sayi) s.b.push(yeniKabarcik(true));
    s.b.length = Math.min(s.b.length, p.sayi);
    for (const b of s.b) { b.y -= b.v * z.dt * z.hz; b.gx = b.x + 0.5 * Math.sin(z.tl * 2 + b.f); if (b.y < -1.5) Object.assign(b, yeniKabarcik(false)); }
  },
  renk: (k, z, p, s) => {
    let v = 0;
    for (const b of s.b) v = Math.max(v, Math.exp(-((k.x - b.gx) ** 2 + (k.y - b.y) ** 2 * 1.4) / (b.r * b.r)));
    return palK(p, 0.12 + k.ny * 0.18 + v * 0.7);
  } });

ef({ id: 'yildiz-isigi', ad: 'Yıldız ışığı', grup: 'doga', aciklama: 'Rastgele tuşlar yıldız gibi parıldayıp söner.',
  ayarlar: [PALET('beyaz'), ARKA('#000000'), HIZ(50), SAYI('yogunluk', 'Yoğunluk', 5, 100, 35, 1, 'yuzde')],
  renk: (k, z, p) => {
    const per = 1.6 + hash(k.i * 1.7) * 2.2; const T = (z.tl + hash(k.i * 9.1) * per) / per; const n = Math.floor(T);
    const v = hash2(k.i, n) < p.yogunluk / 100 ? Math.sin((T - n) * Math.PI) ** 2 : 0;
    return karis(hex(p.arka), pal(p, hash2(k.i * 3, n)), v);
  } });

ef({ id: 'yildizli-gece', ad: 'Yıldızlı gece', grup: 'doga', aciklama: 'Lacivert gökyüzünde yıldızlar titreşir, ara sıra bir yıldız kayar.',
  ayarlar: [HIZ(40), SAYI('yogunluk', 'Yıldız sayısı', 5, 100, 40, 1, 'yuzde'), ANAHTAR('kayan', 'Kayan yıldızlar', true)],
  renk: (k, z, p) => {
    let c = karis(hex('#01020a'), hex('#0b1a4a'), k.ny * 0.9);
    const per = 2 + hash(k.i * 2.3) * 3; const T = (z.tl + hash(k.i * 5.7) * per) / per; const n = Math.floor(T);
    if (hash2(k.i + 0.5, n) < p.yogunluk / 160) c = karis(c, karis([0.75, 0.85, 1], [1, 0.95, 0.8], hash(k.i * 7.7)), Math.sin((T - n) * Math.PI) ** 3);
    if (p.kayan) {
      const K = z.tl * 0.22; const m = Math.floor(K); const g = (K - m) / 0.35;
      if (g < 1 && hash(m * 3.3) < 0.75) {
        const yon = hash(m * 5.5) < 0.5 ? 1 : -1;
        const v = iz(k, (yon > 0 ? -2 : 18) + yon * g * 22, 0.3 + hash(m * 1.1) * 1.5 + g * 2.2, yon * 10, 1, 3.5);
        if (v > 0) c = karis(c, BEYAZ, sinirla(v));
      }
    }
    return c;
  } });

ef({ id: 'aurora', ad: 'Kutup ışıkları', grup: 'doga', aciklama: 'Gökyüzünde dalgalanan yeşil ve mor ışık perdeleri.',
  ayarlar: [PALET('aurora'), HIZ(40)],
  // Perdenin alt kenarı parlak yeşildir; yukarı çıktıkça mora dönüp söner.
  renk: (k, z, p) => {
    const T = z.tl * 0.25; let c = [0.004, 0.012, 0.03];
    for (let q = 0; q < 2; q++) {
      const kenar = 3.5 - q * 1.3 + 2.4 * (gurultu(k.x * 0.17 + q * 11, T * 0.9, 1.7 + q * 5) - 0.5);
      const h = kenar - k.y + 0.5; // alt kenarın kaç sıra üstünde
      const isin = 0.3 + 0.95 * gurultu(k.x * 0.8 + T * 1.5 + q * 20, T * 1.6, q * 3) ** 1.3;
      const akis = 0.55 + 0.9 * gurultu(k.x * 0.14 - T * 1.2 + q * 7, T * 0.5, 4.4);
      const v = (h < 0 ? Math.exp(h * 2.4) : Math.exp(-h * 0.2)) * isin * akis * (q ? 0.6 : 1);
      c = topla(c, carp(palK(p, sinirla((h - 0.5) / 3)), v));
    }
    return c;
  } });

ef({ id: 'okyanus', ad: 'Okyanus', grup: 'doga', aciklama: 'Dalgalar yuvarlanarak ilerler, tepelerinde köpük parlar.',
  ayarlar: [PALET('okyanus'), HIZ(45)],
  renk: (k, z, p) => {
    const T = z.tl * 0.8;
    const h = 0.5 + 0.5 * Math.sin(k.x * 0.55 - T * 1.7 + Math.sin(k.y * 0.9 + T * 0.4) * 0.8);
    const deger = sinirla(h * 0.6 + fbm(k.x * 0.25 - T * 0.6, k.y * 0.6, T * 0.2, 2) * 0.5 - 0.05);
    return karis(palK(p, 0.1 + deger * 0.66), BEYAZ, sinirla((deger - 0.68) / 0.22) ** 2 * 0.8);
  } });

ef({ id: 'duman', ad: 'Duman', grup: 'doga', aciklama: 'Yumuşak duman kıvrımları aşağıdan yukarı yükselir.',
  ayarlar: [PALET('duman'), HIZ(45)],
  renk: (k, z, p) => {
    const T = z.tl * 0.5;
    const n = fbm(k.x * 0.25 + Math.sin(T * 0.3) * 0.5, k.y * 0.5 + T * 1.2, T * 0.3, 3);
    return palK(p, sinirla((n - 0.3) * 2.2) * (0.45 + 0.55 * k.ny));
  } });

ef({ id: 'bulutlar', ad: 'Bulutlu gök', grup: 'doga', aciklama: 'Mavi gökyüzünde beyaz bulutlar süzülür.',
  ayarlar: [RENK('gok', 'Gökyüzü', '#2e93ff'), RENK('bulut', 'Bulut', '#ffffff'), HIZ(35), SAYI('yogunluk', 'Bulutluluk', 0, 100, 50, 1, 'yuzde')],
  renk: (k, z, p) => {
    const T = z.tl * 0.3; const n = fbm(k.x * 0.18 - T, k.y * 0.45, T * 0.2, 3);
    return karis(karis(carp(hex(p.gok), 0.82), hex(p.gok), k.ny), hex(p.bulut), k.ny * 0.16 + 0.84 * sinirla((n - (0.68 - (p.yogunluk / 100) * 0.3)) * 4));
  } });

ef({ id: 'nebula', ad: 'Nebula', grup: 'doga', aciklama: 'Uzay bulutları yavaşça dönerken arkada yıldızlar parlar.',
  ayarlar: [PALET('galaksi'), HIZ(30)],
  renk: (k, z, p) => {
    const T = z.tl * 0.3;
    const n = fbm(k.x * 0.16 + T * 0.2, k.y * 0.4, T * 0.15, 3); const m = fbm(k.x * 0.3 - T * 0.1 + 5, k.y * 0.6 + 3, T * 0.2, 2);
    let c = carp(pal(p, n * 1.5 + m * 0.5 + T * 0.03), sinirla((n - 0.32) * 2.4));
    if (hash(k.i * 8.3) < 0.18) { const per = 2.5 + hash(k.i) * 3; c = karis(c, BEYAZ, Math.sin(kesir((z.tl + hash(k.i * 4.1) * per) / per) * Math.PI) ** 6 * 0.8); }
    return c;
  } });

ef({ id: 'kor', ad: 'Kor', grup: 'doga', aciklama: 'Sönmekte olan bir ateşten kıvılcımlar yükselir.',
  ayarlar: [HIZ(45), SAYI('yogunluk', 'Kıvılcım sayısı', 5, 40, 14)],
  durum: () => ({ k: [], b: 0 }),
  adim: (z, p, s) => {
    s.b += z.dt * z.hz * p.yogunluk * 0.35;
    while (s.b >= 1) { s.b--; s.k.push({ x: Math.random() * 16, y: 5, vx: (Math.random() - 0.5) * 0.8, vy: -(0.8 + Math.random() * 1.6), yas: 0, omur: 1.5 + Math.random() * 2 }); }
    for (const q of s.k) { q.x += (q.vx + Math.sin(q.yas * 3 + q.x) * 0.4) * z.dt * z.hz; q.y += q.vy * z.dt * z.hz; q.yas += z.dt * z.hz; }
    s.k = s.k.filter((q) => q.yas < q.omur && q.y > -1).slice(-80);
  },
  renk: (k, z, p, s) => {
    let c = palK(ATES_P, 0.62 * k.ny ** 2 * (0.5 + 0.7 * gurultu(k.x * 0.4, 0, z.tl * 1.5)));
    for (const q of s.k) {
      const d2 = (k.x - q.x) ** 2 + (k.y - q.y) ** 2 * 1.3;
      if (d2 < 1.2) c = topla(c, carp(palK(ATES_P, 1 - q.yas / q.omur), Math.exp(-d2 / 0.3) * (1 - q.yas / q.omur)));
    }
    return c;
  } });

ef({ id: 'havuz', ad: 'Havuz ışığı', grup: 'doga', aciklama: 'Suyun dibine vuran güneşin oynak ışık ağları.',
  ayarlar: [PALET('okyanus'), HIZ(40)],
  renk: (k, z, p) => {
    const T = z.tl * 0.5;
    const a = gurultu(k.x * 0.38 + T * 0.6, k.y * 0.65 - T * 0.3, T * 0.4);
    const b = gurultu(k.x * 0.62 - T * 0.4 + 3, k.y * 1.05 + T * 0.5, T * 0.5 + 7);
    return palK(p, 0.3 + 0.7 * sinirla(1 - Math.abs(a - b) * 3.2) ** 3);
  } });

// =================================================================== TUŞA TEPKİ
ef({ id: 'tepki', ad: 'Tepki', grup: 'tepki', kaynak: ['tus'], aciklama: 'Bastığın tuş yanar ve yavaşça söner. İstersen ışık çevredeki tuşlara da yayılır.',
  ayarlar: [RENK('renk', 'Renk', '#ffffff'), ANAHTAR('rastgele', 'Her basışta başka renk', false), SURE(1, 0.2, 5), SAYI('yayilma', 'Çevreye yayılma', 0, 3, 0, 0.5), ARKA('#000000')],
  adim: (z, p, s) => { s.o = taze(z, p.sure); },
  renk: (k, z, p, s) => {
    let v = 0, c = hex(p.renk);
    for (const [o, yas] of s.o) {
      const d = o.i === k.i ? 0 : Math.hypot(k.x - o.k.x, k.y - o.k.y);
      if (d > 0 && (p.yayilma === 0 || d > p.yayilma * 2)) continue;
      const w = (1 - yas / p.sure) * (d > 0 ? zil(d, p.yayilma * 0.7) : 1);
      if (w > v) { v = w; c = p.rastgele ? hsv(hash(o.t * 7.77)) : hex(p.renk); }
    }
    if (z.basili.has(k.i)) v = 1;
    return tepki(p, c, v);
  } });

ef({ id: 'dalgacik', ad: 'Dalgacık', grup: 'tepki', kaynak: ['tus'], aciklama: 'Bastığın tuştan, suya taş atılmış gibi bir halka yayılır.',
  ayarlar: [RENK('renk', 'Renk', '#00e5ff'), ANAHTAR('rastgele', 'Her basışta başka renk', false), HIZ(50), SAYI('kalinlik', 'Halka kalınlığı', 0.5, 3, 1.2, 0.1), ARKA('#000000')],
  adim: (z, p, s) => { s.o = taze(z, 2.2 / z.hz); },
  renk: (k, z, p, s) => {
    let v = 0, c = hex(p.renk);
    for (const [o, yas] of s.o) {
      const a = yas * z.hz;
      const w = zil(Math.hypot(k.x - o.k.x, (k.y - o.k.y) * 1.15) - a * 9, p.kalinlik) * (1 - a / 2.2) ** 1.5;
      if (w > v) { v = w; if (p.rastgele) c = hsv(hash(o.t * 7.77)); }
    }
    return tepki(p, c, v);
  } });

ef({ id: 'patlama', ad: 'Patlama', grup: 'tepki', kaynak: ['tus'], aciklama: 'Bastığın yerde sıcak bir ışık topu patlar ve söner.',
  ayarlar: [PALET('lav'), SAYI('buyukluk', 'Büyüklük', 1, 8, 3.5, 0.5), SURE(0.8, 0.2, 3), ARKA('#000000')],
  adim: (z, p, s) => { s.o = taze(z, p.sure); },
  renk: (k, z, p, s) => {
    let v = 0;
    for (const [o, yas] of s.o) {
      const R = p.buyukluk * (1 - Math.exp(-yas * 8)) + 0.3;
      const w = sinirla(1 - Math.hypot(k.x - o.k.x, k.y - o.k.y) / R) ** 0.7 * (1 - yas / p.sure) ** 2;
      if (w > v) v = w;
    }
    return tepki(p, palK(p, 0.25 + v * 0.75), v);
  } });

ef({ id: 'lazer', ad: 'Lazer', grup: 'tepki', kaynak: ['tus'], aciklama: 'Bastığın tuştan sıranın iki ucuna doğru ışın fırlar.',
  ayarlar: [RENK('renk', 'Renk', '#ff1a4b'), HIZ(55), SAYI('kuyruk', 'Işın uzunluğu', 1, 8, 3, 0.5), ARKA('#000000')],
  adim: (z, p, s) => { s.o = taze(z, 1.5 / z.hz); },
  renk: (k, z, p, s) => {
    let v = 0;
    for (const [o, yas] of s.o) {
      if (o.k.s !== k.s) continue;
      const a = yas * z.hz; const geri = a * 18 - Math.abs(k.x - o.k.x);
      const w = (geri >= -0.5 ? Math.exp(-Math.max(0, geri) / p.kuyruk) : 0) * (1 - a / 1.5) + (o.i === k.i ? Math.exp(-a * 5) : 0);
      if (w > v) v = w;
    }
    return tepki(p, hex(p.renk), v);
  } });

ef({ id: 'arti', ad: 'Artı ışın', grup: 'tepki', kaynak: ['tus'], aciklama: 'Bastığın tuşun hem sırası hem sütunu yanar.',
  ayarlar: [RENK('renk', 'Renk', '#ff3d7f'), SURE(0.6, 0.2, 3), ARKA('#000000')],
  adim: (z, p, s) => { s.o = taze(z, p.sure + 0.5); },
  renk: (k, z, p, s) => {
    let v = 0;
    for (const [o, yas] of s.o) {
      if (k.s !== o.k.s && Math.abs(k.x - o.k.x) >= 0.6) continue;
      const a = yas - (Math.abs(k.x - o.k.x) + Math.abs(k.y - o.k.y)) * 0.025;
      if (a >= 0 && 1 - a / p.sure > v) v = 1 - a / p.sure;
    }
    return tepki(p, hex(p.renk), v);
  } });

const SEKIZ_YON = [[1, 0], [0, 1], [Math.SQRT1_2, Math.SQRT1_2], [Math.SQRT1_2, -Math.SQRT1_2]];
ef({ id: 'yildiz-patlamasi', ad: 'Yıldız patlaması', grup: 'tepki', kaynak: ['tus'], aciklama: 'Bastığın tuştan sekiz yöne ışınlar fırlar.',
  ayarlar: [PALET('altin'), HIZ(50), SURE(1, 0.3, 3), ARKA('#000000')],
  adim: (z, p, s) => { s.o = taze(z, p.sure); },
  renk: (k, z, p, s) => {
    let v = 0;
    for (const [o, yas] of s.o) {
      const dx = k.x - o.k.x, dy = k.y - o.k.y; const R = yas * 12 * z.hz; const son = 1 - yas / p.sure;
      if (o.i === k.i) v = Math.max(v, son);
      for (const [ux, uy] of SEKIZ_YON) {
        const yan = Math.abs(dx * uy - dy * ux); if (yan > 0.8) continue;
        const boy = Math.abs(dx * ux + dy * uy); if (boy > R + 0.5) continue;
        v = Math.max(v, zil(yan, 0.45) * Math.exp(-Math.max(0, R - boy) / 3) * son);
      }
    }
    return tepki(p, palK(p, 0.3 + v * 0.7), v);
  } });

ef({ id: 'su-damlasi', ad: 'Su damlası', grup: 'tepki', kaynak: ['tus'], aciklama: 'Her basış suya düşen bir damla gibi tepeli ve çukurlu halkalar yayar; halkalar birbirine karışır.',
  ayarlar: [PALET('okyanus'), HIZ(45)],
  adim: (z, p, s) => { s.o = taze(z, 3 / z.hz); },
  renk: (k, z, p, s) => {
    let h = 0;
    for (const [o, yas] of s.o) {
      const a = yas * z.hz; const d = Math.hypot(k.x - o.k.x, k.y - o.k.y); const R = a * 6;
      h += (zil(d - R, 0.7) - 0.6 * zil(d - R + 1.4, 0.7)) * Math.exp(-a * 1.2);
    }
    return palK(p, sinirla(0.35 + h * 0.6));
  } });

ef({ id: 'murekkep', ad: 'Mürekkep lekesi', grup: 'tepki', kaynak: ['tus'], aciklama: 'Her basış kâğıda damlayan mürekkep gibi yayılır; komşu lekelerin renkleri birbirine karışır.',
  ayarlar: [PALET('vaporwave'), SAYI('sure', 'Kalıcılık', 1, 20, 6, 0.5, 'sn'), SAYI('boyut', 'Leke boyu', 1, 5, 2.5, 0.5)],
  adim: (z, p, s) => { s.o = taze(z, p.sure); },
  renk: (k, z, p, s) => {
    let r = 0, g = 0, b = 0, top = 0;
    for (const [o, yas] of s.o) {
      const R = p.boyut * (1 - Math.exp(-yas * 4)) + 0.2;
      const w = sinirla(1 - Math.hypot(k.x - o.k.x, (k.y - o.k.y) * 1.2) / R) ** 0.6 * Math.exp(-yas / (p.sure * 0.4));
      if (w <= 0) continue;
      const c = pal(p, hash(o.t * 3.17)); r += c[0] * w; g += c[1] * w; b += c[2] * w; top += w;
    }
    return top > 0 ? [r / top, g / top, b / top, sinirla(top)] : [0, 0, 0, 0];
  } });

ef({ id: 'isi-haritasi', ad: 'Isı haritası', grup: 'tepki', kaynak: ['tus'], aciklama: 'Sık bastığın tuşlar ısınır, kullanmadıkların soğur. En çok hangi tuşları kullandığını gösterir.',
  ayarlar: [PALET('isi'), SAYI('soguma', 'Soğuma süresi', 5, 120, 30, 1, 'sn'), ANAHTAR('yay', 'Isı komşulara yayılsın', true)],
  durum: () => ({ h: new Float32Array(TOPLAM) }),
  adim: (z, p, s) => {
    for (const o of z.yeni) {
      s.h[o.i] = Math.min(1.4, s.h[o.i] + 0.22);
      if (p.yay) for (const n of KOMSU[o.i]) s.h[n] = Math.min(1.4, s.h[n] + 0.05);
    }
    const f = Math.exp(-z.dt / p.soguma);
    for (let j = 0; j < TOPLAM; j++) s.h[j] *= f;
  },
  renk: (k, z, p, s) => palK(p, sinirla(s.h[k.i])) });

ef({ id: 'kivilcim', ad: 'Kıvılcım', grup: 'tepki', kaynak: ['tus'], aciklama: 'Her basışta tuştan kıvılcımlar saçılır ve aşağı düşer.',
  ayarlar: [PALET('ates'), SAYI('sayi', 'Kıvılcım sayısı', 4, 20, 10), SAYI('yercekimi', 'Yerçekimi', 0, 100, 40, 1, 'yuzde')],
  durum: () => ({ q: [], t: new Tampon() }),
  adim: (z, p, s) => {
    for (const o of z.yeni) {
      for (let j = 0; j < p.sayi; j++) {
        const a = Math.random() * TAM; const h = 3 + Math.random() * 7;
        s.q.push({ x: o.k.x, y: o.k.y, vx: Math.cos(a) * h, vy: Math.sin(a) * h * 0.6 - 2, yas: 0, omur: 0.4 + Math.random() * 0.6 });
      }
    }
    for (const q of s.q) { q.vy += (p.yercekimi / 100) * 18 * z.dt; q.x += q.vx * z.dt; q.y += q.vy * z.dt; q.yas += z.dt; }
    s.q = s.q.filter((q) => q.yas < q.omur).slice(-150);
    s.t.sondur(Math.exp(-z.dt * 7));
    for (const q of s.q) {
      const k = enYakinTus(q.x, q.y);
      if (k) s.t.ekle(k.i, palK(p, 1 - q.yas / q.omur), 1 - q.yas / q.omur);
    }
  },
  renk: (k, z, p, s) => { const c = s.t.al(k.i); return [c[0], c[1], c[2], sinirla(Math.max(c[0], c[1], c[2]) * 1.2)]; } });

ef({ id: 'gokkusagi-izi', ad: 'Gökkuşağı izi', grup: 'tepki', kaynak: ['tus'], aciklama: 'Her basış gökkuşağının bir sonraki rengini alır; yazdıkça renkli bir iz kalır.',
  ayarlar: [SURE(1.5, 0.3, 6), SAYI('adim', 'Renk adımı', 1, 30, 7), ARKA('#000000')],
  durum: () => ({ ton: 0, r: [] }),
  adim: (z, p, s) => { for (const o of z.yeni) { s.ton = kesir(s.ton + p.adim / 100); s.r[o.i] = hsv(s.ton); } },
  renk: (k, z, p, s) => tepki(p, s.r[k.i] || BEYAZ, z.basili.has(k.i) ? 1 : s.r[k.i] ? 1 - (z.t - z.sonBasis[k.i]) / p.sure : 0) });

ef({ id: 'yazarak-boya', ad: 'Yazarak boya', grup: 'tepki', kaynak: ['tus'], aciklama: 'Bastığın tuşlar paletin sıradaki rengine boyanır ve uzun süre öyle kalır.',
  ayarlar: [PALET('pastel'), SAYI('sure', 'Silinme süresi', 5, 300, 60, 5, 'sn'), ARKA('#0b0e1a')],
  durum: () => ({ n: 0, r: [] }),
  adim: (z, p, s) => { for (const o of z.yeni) s.r[o.i] = palAdim(p, s.n++); },
  renk: (k, z, p, s) => tepki(p, s.r[k.i] || BEYAZ, s.r[k.i] ? 1 - (z.t - z.sonBasis[k.i]) / p.sure : 0) });

ef({ id: 'ters-tepki', ad: 'Ters tepki', grup: 'tepki', kaynak: ['tus'], aciklama: 'Bütün klavye yanar; bastığın tuş söner ve yavaşça geri gelir.',
  ayarlar: [PALET('neon'), SURE(1.2, 0.2, 4), ANAHTAR('akis', 'Zemin renkleri aksın', true)],
  renk: (k, z, p) => {
    const c = p.akis ? pal(p, k.x / 30 - z.t * 0.05) : palAdim(p, 0);
    return carp(c, z.basili.has(k.i) ? 0 : sinirla((z.t - z.sonBasis[k.i]) / p.sure) ** 1.5);
  } });

ef({ id: 'domino', ad: 'Zincirleme', grup: 'tepki', kaynak: ['tus'], aciklama: 'Basış, tuştan tuşa domino taşları gibi adım adım yayılır.',
  ayarlar: [PALET('tropik'), HIZ(50), SURE(0.5, 0.2, 2), ARKA('#000000')],
  adim: (z, p, s) => { s.o = taze(z, (0.07 * 16) / z.hz + p.sure); },
  renk: (k, z, p, s) => {
    let v = 0, c = BEYAZ;
    for (const [o, yas] of s.o) {
      const adim = ADIM_UZAKLIK[o.i][k.i]; const a = yas - (adim * 0.07) / z.hz;
      if (a < 0 || a > p.sure) continue;
      if (1 - a / p.sure > v) { v = 1 - a / p.sure; c = pal(p, adim * 0.09 + hash(o.t)); }
    }
    return tepki(p, c, v);
  } });

ef({ id: 'yazma-hizi', ad: 'Yazma hızı', grup: 'tepki', kaynak: ['tus'], aciklama: 'Hızlı yazdıkça klavye ısınır; üst sıra anlık hızını gösterir.',
  ayarlar: [PALET('isi'), SAYI('hedef', 'En yüksek hız (tuş/sn)', 3, 15, 8)],
  renk: (k, z, p) => {
    const h = sinirla(z.yazmaHizi / p.hedef);
    if (k.s === 0) return (k.c + 1) / 15 <= h + 0.001 ? palK(p, 0.25 + (k.c / 14) * 0.75) : carp(palK(p, 0.15), 0.5);
    return carp(palK(p, 0.15 + h * 0.8), 0.2 + 0.8 * h);
  } });

ef({ id: 'buyuk-dalga', ad: 'Büyük dalga', grup: 'tepki', kaynak: ['tus'], aciklama: 'Her basış bütün klavyeyi boydan boya geçen bir dalga başlatır.',
  ayarlar: [PALET('neon'), HIZ(50), ARKA('#000000')],
  adim: (z, p, s) => { s.o = taze(z, 2 / z.hz); },
  renk: (k, z, p, s) => {
    let v = 0, c = BEYAZ;
    for (const [o, yas] of s.o) {
      const a = yas * z.hz; const w = zil(Math.abs(k.x - o.k.x) - a * 14, 1) * Math.exp(-a * 1.2);
      if (w > v) { v = w; c = pal(p, hash(o.t * 2.3)); }
    }
    return tepki(p, c, v);
  } });

ef({ id: 'basiliyken', ad: 'Basılıyken yan', grup: 'tepki', kaynak: ['tus'], aciklama: 'Tuş yalnız basılı tuttuğun sürece yanar.',
  ayarlar: [RENK('renk', 'Renk', '#ffffff'), SAYI('yumusak', 'Yumuşak geçiş', 0, 100, 30, 1, 'yuzde'), ARKA('#000000')],
  durum: () => ({ v: new Float32Array(TOPLAM) }),
  adim: (z, p, s) => { const h = Math.min(1, z.dt * (60 - p.yumusak * 0.55)); for (const k of TUS) s.v[k.i] += ((z.basili.has(k.i) ? 1 : 0) - s.v[k.i]) * h; },
  renk: (k, z, p, s) => tepki(p, hex(p.renk), s.v[k.i]) });

// =================================================================== ANALOG BASIŞ
ef({ id: 'derinlik-isigi', ad: 'Derinlik ışığı', grup: 'analog', kaynak: ['derinlik'], aciklama: 'Tuşu ne kadar derine bastırırsan o kadar parlak yanar. Manyetik tuşların analog okumasını kullanır.',
  ayarlar: [RENK('renk', 'Renk', '#00e5ff'), ARKA('#000000')],
  renk: (k, z, p) => tepki(p, hex(p.renk), z.derinlik[k.i] ** 0.8) });

ef({ id: 'derinlik-rengi', ad: 'Derinlik rengi', grup: 'analog', kaynak: ['derinlik'], aciklama: 'Bastırdıkça tuşun rengi paletin bir ucundan öbürüne kayar.',
  ayarlar: [PALET('isi'), SAYI('taban', 'Serbest tuş parlaklığı', 0, 100, 12, 1, 'yuzde')],
  renk: (k, z, p) => { const d = z.derinlik[k.i]; return carp(palK(p, 0.15 + d * 0.85), p.taban / 100 + (1 - p.taban / 100) * Math.min(1, d * 3)); } });

ef({ id: 'basinc-halkasi', ad: 'Basınç halkası', grup: 'analog', kaynak: ['derinlik'], aciklama: 'Basılı tuştan halkalar yayılır; ne kadar derin basarsan o kadar sık ve güçlü.',
  ayarlar: [PALET('neon'), HIZ(50)],
  durum: () => ({ h: [], son: new Float64Array(TOPLAM).fill(-1e9) }),
  adim: (z, p, s) => {
    for (const k of TUS) {
      const d = z.derinlik[k.i];
      if (d > 0.12 && z.t - s.son[k.i] > (0.55 - d * 0.4) / z.hz) { s.son[k.i] = z.t; s.h.push({ k, t: z.t, g: d }); }
    }
    s.h = s.h.filter((h) => (z.t - h.t) * z.hz < 1.6).slice(-60);
  },
  renk: (k, z, p, s) => {
    let v = 0, c = BEYAZ;
    for (const h of s.h) {
      const a = (z.t - h.t) * z.hz;
      const w = h.g * zil(Math.hypot(k.x - h.k.x, k.y - h.k.y) - a * 7, 0.8) * (1 - a / 1.6);
      if (w > v) { v = w; c = palK(p, h.g); }
    }
    return [c[0], c[1], c[2], sinirla(v)];
  } });

ef({ id: 'seviye-sutunu', ad: 'Seviye sütunu', grup: 'analog', kaynak: ['derinlik'], aciklama: 'Bastığın tuşun hizasında, basış derinliği kadar yükselen bir ışık sütunu belirir.',
  ayarlar: [PALET('trafik'), SAYI('dusus', 'İniş hızı', 1, 100, 40, 1, 'yuzde')],
  durum: () => ({ h: new Float32Array(16) }),
  adim: (z, p, s) => {
    const hedef = new Float32Array(16);
    for (const k of TUS) {
      const d = z.derinlik[k.i]; if (d <= 0.02) continue;
      for (let x = Math.floor(k.x0); x < Math.ceil(k.x1); x++) if (x >= 0 && x < 16) hedef[x] = Math.max(hedef[x], d * 5);
    }
    for (let x = 0; x < 16; x++) s.h[x] = hedef[x] > s.h[x] ? hedef[x] : Math.max(hedef[x], s.h[x] - z.dt * (1 + (p.dusus / 100) * 14));
  },
  renk: (k, z, p, s) => { const alt = 4 - k.s; const v = sinirla(inceOrt(s.h, 16, 1, k) - alt); return v > 0 ? carp(palK(p, alt / 4), v) : SIYAH; } });

ef({ id: 'tetik-gostergesi', ad: 'Tetiklenme göstergesi', grup: 'analog', kaynak: ['derinlik'], aciklama: 'Tuş yoldayken sarı, ayarladığın tetikleme noktasını geçince yeşil yanar. Tetikleme ayarlarını denemek için birebir.',
  ayarlar: [RENK('bos', 'Serbest', '#0a1440'), RENK('yolda', 'Yolda', '#ffb000'), RENK('tetik', 'Tetiklendi', '#1fff7a')],
  renk: (k, z, p) => {
    const mm = z.derinlik[k.i] * 3.4; const apc = (z.tetik && z.tetik[k.i]) || 1.2;
    if (mm >= apc) return hex(p.tetik);
    if (mm < 0.05) return hex(p.bos);
    return karis(hex(p.bos), hex(p.yolda), sinirla(mm / apc) ** 0.7);
  } });

const DG = 32, DY = 10;
ef({ id: 'analog-dalga', ad: 'Basınç dalgası', grup: 'analog', kaynak: ['derinlik'], aciklama: 'Tuşlar bir su yüzeyi gibidir: bastırdıkça dalga oluşur, dalgalar kenarlardan yansır.',
  ayarlar: [PALET('okyanus'), HIZ(50), SAYI('sonum', 'Sönümlenme', 0, 100, 30, 1, 'yuzde')],
  durum: () => ({ u: new Float32Array(DG * DY), o: new Float32Array(DG * DY), d: new Float32Array(TOPLAM), acc: 0 }),
  adim: (z, p, s) => {
    s.acc += z.dt * 60 * z.hz; let n = 0;
    const son = 1 - (0.004 + (p.sonum / 100) * 0.05); const hucre = inceHucreler(DG, DY);
    for (const k of TUS) {
      const d = z.derinlik[k.i]; const fark = d - s.d[k.i]; s.d[k.i] = d;
      if (Math.abs(fark) > 0.002 || d > 0.05) for (const h of hucre[k.i]) s.u[h] += fark * 1.6 + d * 0.01;
    }
    while (s.acc >= 1 && n++ < 4) {
      s.acc -= 1; const y = s.o;
      for (let r = 0; r < DY; r++) {
        for (let x = 0; x < DG; x++) {
          const j = r * DG + x;
          const t = s.u[r * DG + Math.max(0, x - 1)] + s.u[r * DG + Math.min(DG - 1, x + 1)] + s.u[Math.max(0, r - 1) * DG + x] + s.u[Math.min(DY - 1, r + 1) * DG + x];
          y[j] = sinirla((t / 2 - y[j]) * son, -3, 3);
        }
      }
      s.o = s.u; s.u = y;
    }
    if (s.acc > 4) s.acc = 0;
  },
  renk: (k, z, p, s) => palK(p, sinirla(0.35 + inceOrt(s.u, DG, DY, k) * 0.9)) });

// =================================================================== SESE TEPKİ
ef({ id: 'ses-spektrum', ad: 'Spektrum çubukları', grup: 'ses', kaynak: ['ses'], aciklama: 'Bilgisayarda çalan sesin frekansları çubuklar hâlinde yükselir: solda bas, sağda tiz.',
  ayarlar: [PALET('trafik'), HASSAS(), ANAHTAR('tepe', 'Tepe noktaları', true)],
  durum: () => ({ tepe: new Float32Array(16), b: new Float32Array(16) }),
  adim: (z, p, s) => {
    for (let x = 0; x < 16; x++) {
      const v = sinirla((z.ses.bant[x] * p.hassasiyet) / 100) * 5; s.b[x] = v;
      s.tepe[x] = v > s.tepe[x] ? v : Math.max(0, s.tepe[x] - z.dt * 2.5);
    }
  },
  renk: (k, z, p, s) => {
    const alt = 4 - k.s; let c = carp(palK(p, alt / 4), sinirla(inceOrt(s.b, 16, 1, k) - alt));
    if (p.tepe) { const t = inceOrt(s.tepe, 16, 1, k); if (t > 0.3 && Math.abs(t - 0.5 - alt) < 0.5) c = karis(c, BEYAZ, 0.8); }
    return c;
  } });

ef({ id: 'ses-ayna', ad: 'Ayna spektrum', grup: 'ses', kaynak: ['ses'], aciklama: 'Bas ortada, tizler kenarlarda; çubuklar orta sıradan yukarı ve aşağı açılır.',
  ayarlar: [PALET('vaporwave'), HASSAS()],
  renk: (k, z, p) => {
    const bant = Math.min(15, Math.floor(Math.abs(k.x - KX) * 2));
    const v = sinirla((z.ses.bant[bant] * p.hassasiyet) / 100);
    return carp(palK(p, bant / 15), sinirla(v * 2.6 - Math.abs(k.y - KY) + 0.5));
  } });

ef({ id: 'bas-nabzi', ad: 'Bas nabzı', grup: 'ses', kaynak: ['ses'], aciklama: 'Klavye bas vuruşlarıyla birlikte atar; her vuruşta renk değişir.',
  ayarlar: [PALET('siberpunk'), HASSAS(), SAYI('taban', 'Taban parlaklık', 0, 60, 8, 1, 'yuzde')],
  durum: () => ({ n: 0, son: -9 }),
  adim: (z, p, s) => { if (z.ses.vurus) { s.n++; s.son = z.t; } },
  renk: (k, z, p, s) => {
    const b = sinirla((z.ses.bas * p.hassasiyet) / 100);
    const v = p.taban / 100 + (1 - p.taban / 100) * b * sinirla(1 - (k.r / 9) * (1 - b));
    return carp(karis(palAdim(p, s.n - 1), palAdim(p, s.n), sinirla((z.t - s.son) * 4)), v);
  } });

ef({ id: 'ritim-halkalari', ad: 'Ritim halkaları', grup: 'ses', kaynak: ['ses'], aciklama: 'Her bas vuruşunda merkezden renkli bir halka yayılır.',
  ayarlar: [PALET('gokkusagi'), HIZ(50)],
  durum: () => ({ h: [], n: 0 }),
  adim: (z, p, s) => {
    if (z.ses.vurus) s.h.push({ t: z.t, c: palAdim(p, s.n++), g: 0.5 + 0.5 * sinirla(z.ses.vurusGucu) });
    s.h = s.h.filter((h) => (z.t - h.t) * z.hz < 1.8).slice(-12);
  },
  renk: (k, z, p, s) => {
    let c = [0, 0, 0];
    for (const h of s.h) {
      const a = (z.t - h.t) * z.hz;
      c = topla(c, carp(h.c, h.g * zil(Math.hypot(k.x - KX, (k.y - KY) * 1.4) - a * 8, 1.1) * (1 - a / 1.8)));
    }
    return c;
  } });

ef({ id: 'ritim-yildizlari', ad: 'Ritim yıldızları', grup: 'ses', kaynak: ['ses'], aciklama: 'Tizler ve vuruşlar klavyede rastgele parıltılara dönüşür.',
  ayarlar: [PALET('buz'), HASSAS()],
  durum: () => ({ t: new Tampon() }),
  adim: (z, p, s) => {
    s.t.sondur(Math.exp(-z.dt * 5));
    const h = p.hassasiyet / 100;
    let n = (z.ses.tiz * h * 30 + z.ses.seviye * h * 10) * z.dt + (z.ses.vurus ? 6 : 0);
    while (n > 0) {
      if (n >= 1 || Math.random() < n) { const k = TUS[Math.floor(Math.random() * TUS.length)]; s.t.ekle(k.i, palK(p, 0.4 + Math.random() * 0.6), 1); }
      n -= 1;
    }
  },
  renk: (k, z, p, s) => s.t.al(k.i) });

ef({ id: 'ses-dalgasi', ad: 'Ses dalgası', grup: 'ses', kaynak: ['ses'], aciklama: 'Ses seviyesi sağdan sola kayan bir dalga olarak akar.',
  ayarlar: [PALET('neon'), HIZ(50), HASSAS()],
  durum: () => ({ g: new Float32Array(32), acc: 0 }),
  adim: (z, p, s) => {
    s.acc += z.dt * 14 * z.hz;
    while (s.acc >= 1) { s.acc--; s.g.copyWithin(0, 1); s.g[31] = sinirla(((z.ses.seviye * p.hassasiyet) / 100) * 1.6); }
    if (s.acc > 4) s.acc = 0;
  },
  renk: (k, z, p, s) => { const h = inceOrt(s.g, 32, 1, k); return carp(palK(p, h), sinirla(h * 2.8 - Math.abs(k.y - KY) + 0.4)); } });

ef({ id: 'ses-atesi', ad: 'Ses ateşi', grup: 'ses', kaynak: ['ses'], aciklama: 'Ses yükseldikçe alevler büyür, bas vuruşlarında parlar.',
  ayarlar: [PALET('ates'), HASSAS()],
  durum: () => ({ isi: new Float32Array(ATES_G * ATES_Y) }),
  adim: (z, p, s) => {
    const sv = sinirla(((z.ses.seviye * p.hassasiyet) / 100) * 1.4 + (z.ses.vurus ? 0.3 : 0));
    atesAdim(s, z, 0.5 + 0.6 * sv, 0.085 - sv * 0.065);
  },
  renk: (k, z, p, s) => palK(p, sinirla(inceOrt(s.isi, ATES_G, ATES_Y, k) * 1.15)) });

// =================================================================== EKRAN, SAAT, SİSTEM
function canlandir(c, oran) {
  const ort = (c[0] + c[1] + c[2]) / 3;
  return [sinirla(ort + (c[0] - ort) * oran), sinirla(ort + (c[1] - ort) * oran), sinirla(ort + (c[2] - ort) * oran)];
}
const EKRAN_AYAR = () => [SAYI('canlilik', 'Renk canlılığı', 0, 200, 140, 5, 'yuzde'), SAYI('parlak', 'Parlaklık artışı', 50, 300, 130, 5, 'yuzde'), SAYI('yumusak', 'Yumuşak geçiş', 0, 100, 60, 1, 'yuzde')];
ef({ id: 'ekran-rengi', ad: 'Ekran rengi', grup: 'akilli', kaynak: ['ekran'], aciklama: 'Klavye, ekranında baskın olan rengi alır; film izlerken ve oyunda ortam ışığı gibi çalışır.',
  ayarlar: EKRAN_AYAR(),
  durum: () => ({ c: [0, 0, 0] }),
  adim: (z, p, s) => {
    const h = canlandir(carp(z.ekran.ortalama, p.parlak / 100), p.canlilik / 100);
    s.c = karis(s.c, h, 1 - Math.exp(-z.dt * (1 + (100 - p.yumusak) * 0.2)));
  },
  renk: (k, z, p, s) => s.c });

ef({ id: 'ekran-yansimasi', ad: 'Ekran yansıması', grup: 'akilli', kaynak: ['ekran'], aciklama: 'Her tuş, ekranın kendi hizasındaki bölgesinin rengini alır; ekran klavyeye yansır.',
  ayarlar: EKRAN_AYAR(),
  durum: () => ({ c: new Float32Array(TOPLAM * 3) }),
  adim: (z, p, s) => {
    const f = 1 - Math.exp(-z.dt * (1 + (100 - p.yumusak) * 0.2));
    for (const k of TUS) {
      const h = canlandir(carp(ekranRengi(z.ekran.hucre, k), p.parlak / 100), p.canlilik / 100);
      for (let j = 0; j < 3; j++) s.c[k.i * 3 + j] += (h[j] - s.c[k.i * 3 + j]) * f;
    }
  },
  renk: (k, z, p, s) => [s.c[k.i * 3], s.c[k.i * 3 + 1], s.c[k.i * 3 + 2]] });

ef({ id: 'sistem-gostergesi', ad: 'Sistem göstergesi', grup: 'akilli', kaynak: ['sistem'], aciklama: 'Üst sıra işlemci, ikinci sıra bellek kullanımını gösterir; kalan tuşlar işlemci yükü arttıkça hızlanan bir nabızla atar.',
  ayarlar: [PALET('trafik'), ARKA('#05070f')],
  durum: () => ({ cpu: 0, ram: 0, faz: 0 }),
  adim: (z, p, s) => {
    const f = 1 - Math.exp(-z.dt * 4);
    s.cpu += (z.sistem.cpu - s.cpu) * f; s.ram += (z.sistem.ram - s.ram) * f; s.faz += z.dt * (0.3 + s.cpu * 2.5);
  },
  renk: (k, z, p, s) => {
    if (k.s <= 1) { const v = sinirla(((k.s === 0 ? s.cpu : s.ram) * GENISLIK - k.x0) / k.g); return karis(hex(p.arka), palK(p, k.nx), 0.08 + 0.92 * v); }
    return karis(hex(p.arka), palK(p, s.cpu), (0.12 + 0.25 * (0.5 + 0.5 * Math.sin(s.faz * TAM - k.x * 0.4))) * (0.3 + s.cpu));
  } });

ef({ id: 'saat', ad: 'Saat', grup: 'akilli', aciklama: 'Saati sayı tuşlarında gösterir: önce saatin, sonra dakikanın rakamları sırayla yanar. Orta sıra dakikanın saniyelerini doldurur.',
  ayarlar: [RENK('saatRenk', 'Saat rengi', '#ffb000'), RENK('dakikaRenk', 'Dakika rengi', '#00e5ff'), ARKA('#050816')],
  renk: (k, z, p) => {
    const d = new Date(z.saat); let c = hex(p.arka);
    if (k.s === 0) {
      const rakam = [Math.floor(d.getHours() / 10), d.getHours() % 10, Math.floor(d.getMinutes() / 10), d.getMinutes() % 10];
      const f = (z.saat / 1000) % 5;
      const dilim = [[0, 0.8], [0.8, 1.6], [2.6, 3.4], [3.4, 4.2]].findIndex(([a, b]) => f >= a && f < b);
      if (dilim >= 0) {
        const r = rakam[dilim];
        if (k.c === (r === 0 ? 10 : r)) {
          const yerel = (f - [0, 0.8, 2.6, 3.4][dilim]) / 0.8;
          c = karis(c, hex(dilim < 2 ? p.saatRenk : p.dakikaRenk), Math.sin(yerel * Math.PI) ** 0.5);
        }
      }
    }
    if (k.s === 2) {
      const sn = d.getSeconds() + d.getMilliseconds() / 1000;
      c = karis(c, hex(p.dakikaRenk), 0.3 * sinirla(((sn / 60) * GENISLIK - k.x0) / k.g));
    }
    return c;
  } });

const GOK = [[0, '#01020a', '#0a0f2c'], [5, '#050a24', '#1c1340'], [6, '#2b2a6b', '#ff7e5f'], [7.5, '#4a90e2', '#ffd1a1'], [12, '#2f7bff', '#a8d8ff'],
  [16.5, '#3a7bd5', '#ffe29a'], [18.5, '#6a3093', '#ff5e62'], [19.5, '#2b1055', '#d53369'], [21, '#0b0f2e', '#1b1f4a'], [24, '#01020a', '#0a0f2c']];
function gokRengi(saat) {
  for (let j = 0; j < GOK.length - 1; j++) {
    const [a, u1, f1] = GOK[j], [b, u2, f2] = GOK[j + 1];
    if (saat >= a && saat <= b) { const t = (saat - a) / (b - a); return [karis(hex(u1), hex(u2), t), karis(hex(f1), hex(f2), t)]; }
  }
  return [hex(GOK[0][1]), hex(GOK[0][2])];
}
ef({ id: 'gun-dongusu', ad: 'Gün döngüsü', grup: 'akilli', aciklama: 'Klavye günün saatine göre gökyüzünün rengini alır: şafak, öğle mavisi, gün batımı, gece. Güneş ve ay da yolunu izler.',
  ayarlar: [SAYI('hizlandir', 'Önizleme hızı', 0, 100, 0, 1, 'yuzde')],
  durum: () => ({ ek: 0 }),
  adim: (z, p, s) => { s.ek = (s.ek + z.dt * (p.hizlandir / 100) * 2.4) % 24; },
  renk: (k, z, p, s) => {
    const d = new Date(z.saat);
    const saat = (d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600 + s.ek) % 24;
    const [ust, ufuk] = gokRengi(saat);
    const gunduz = saat >= 6 && saat < 19.5;
    const ilerleme = gunduz ? (saat - 6) / 13.5 : ((saat + 4.5) % 24) / 10.5;
    const v = zil(Math.hypot(k.x - (0.5 + ilerleme * 15), (k.y - (4.4 - Math.sin(ilerleme * Math.PI) * 3.6)) * 1.3), 1);
    return karis(karis(ust, ufuk, k.ny ** 1.3), gunduz ? [1, 0.93, 0.6] : [0.8, 0.85, 1], v * (gunduz ? 0.9 : 0.6));
  } });

ef({ id: 'odak-zamanlayici', ad: 'Odak zamanlayıcı', grup: 'akilli', aciklama: 'Çalışma süresi klavyeyi soldan sağa doldurur, mola başlayınca renk değişir. Efekti seçtiğin anda başlar.',
  ayarlar: [SAYI('calisma', 'Çalışma', 5, 60, 25, 1, 'dk'), SAYI('mola', 'Mola', 1, 30, 5, 1, 'dk'), RENK('calismaRenk', 'Çalışma rengi', '#3d4bff'), RENK('molaRenk', 'Mola rengi', '#1fff7a')],
  durum: () => ({ bas: null }),
  adim: (z, p, s) => { if (s.bas === null) s.bas = z.saat; },
  renk: (k, z, p, s) => {
    const f = ((z.saat - s.bas) / 60000) % (p.calisma + p.mola); const calisiyor = f < p.calisma;
    const ilerleme = calisiyor ? f / p.calisma : (f - p.calisma) / p.mola;
    const gecis = (calisiyor ? f : f - p.calisma) * 60;
    let v = 0.07 + 0.93 * sinirla((ilerleme * GENISLIK - k.x0) / k.g);
    if (gecis < 4) v = Math.max(v, 0.5 + 0.5 * Math.cos(gecis * TAM));
    return carp(hex(calisiyor ? p.calismaRenk : p.molaRenk), v);
  } });

// =================================================================== OYUN VE BENZETİM
function rastgeleBos(dolu) {
  const bos = TUS.filter((k) => !dolu.includes(k.i));
  return bos.length ? bos[Math.floor(Math.random() * bos.length)].i : -1;
}
function yilanBasla() { const bas = 2 * SUTUN + 4; return { govde: [bas], yem: rastgeleBos([bas]), acc: 0, bitti: 0 }; }
function yilanAdim(s) {
  if (s.bitti > 0) { s.bitti -= 0.25; if (s.bitti <= 0) Object.assign(s, yilanBasla()); return; }
  if (s.yem < 0) { s.bitti = 1; return; }
  const bas = s.govde[0]; const engel = new Set(s.govde.slice(0, -1));
  const onceki = new Map([[bas, -1]]); const kuyruk = [bas]; let bulundu = false;
  while (kuyruk.length) {
    const u = kuyruk.shift();
    if (u === s.yem) { bulundu = true; break; }
    for (const n of KOMSU[u]) if (!onceki.has(n) && !engel.has(n)) { onceki.set(n, u); kuyruk.push(n); }
  }
  let sonraki = -1;
  if (bulundu) { let u = s.yem; while (onceki.get(u) !== bas) u = onceki.get(u); sonraki = u; }
  else { const sec = KOMSU[bas].filter((n) => !engel.has(n)); if (sec.length) sonraki = sec[Math.floor(Math.random() * sec.length)]; }
  if (sonraki < 0) { s.bitti = 1; return; }
  s.govde.unshift(sonraki);
  if (sonraki === s.yem) { if (s.govde.length >= 30) { s.bitti = 1; return; } s.yem = rastgeleBos(s.govde); } else s.govde.pop();
}
ef({ id: 'yilan', ad: 'Yılan', grup: 'oyun', aciklama: 'Kendi kendine oynayan bir yılan tuşların üzerinde yemi kovalar ve büyür.',
  ayarlar: [HIZ(50), RENK('renk', 'Yılan rengi', '#3dff7a'), RENK('yem', 'Yem rengi', '#ff2a55')],
  durum: () => yilanBasla(),
  adim: (z, p, s) => { s.acc += z.dt * 7 * z.hz; let n = 0; while (s.acc >= 1 && n++ < 6) { s.acc--; yilanAdim(s); } if (s.acc > 6) s.acc = 0; },
  renk: (k, z, p, s) => {
    if (s.yem === k.i) return carp(hex(p.yem), 0.6 + 0.4 * Math.sin(z.t * 8));
    const j = s.govde.indexOf(k.i);
    if (j < 0) return s.bitti > 0 ? carp(hex(p.yem), s.bitti * 0.3) : SIYAH;
    return carp(karis(hex(p.renk), BEYAZ, j === 0 ? 0.5 : 0), 1 - (j / s.govde.length) * 0.75);
  } });

function hayatTohum() { const h = new Uint8Array(TOPLAM); for (const i of DOLU) h[i] = Math.random() < 0.38 ? 1 : 0; return h; }
function hayatAdim(s) {
  const y = new Uint8Array(TOPLAM); let canli = 0;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < SUTUN; c++) {
      const i = r * SUTUN + c; if (!DOLU.has(i)) continue;
      let n = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) n += s.h[((r + dr + 5) % 5) * SUTUN + ((c + dc + SUTUN) % SUTUN)];
      y[i] = (s.h[i] && (n === 2 || n === 3)) || (!s.h[i] && n === 3) ? 1 : 0; canli += y[i];
    }
  }
  for (let j = 0; j < TOPLAM; j++) s.yas[j] = y[j] ? (s.h[j] ? s.yas[j] + 1 : 0) : 0;
  const imza = y.join(''); s.nesil++;
  if (canli < 3 || s.gecmis.includes(imza) || s.nesil > 120) { s.h = hayatTohum(); s.nesil = 0; s.gecmis = []; return; }
  s.gecmis.push(imza); if (s.gecmis.length > 6) s.gecmis.shift();
  s.h = y;
}
ef({ id: 'hayat-oyunu', ad: 'Hayat oyunu', grup: 'oyun', aciklama: 'Hücreler komşu sayısına göre doğar ya da ölür; desenler kendiliğinden gelişir, tıkanınca yeniden tohumlanır.',
  ayarlar: [HIZ(40), PALET('neon')],
  durum: () => ({ h: hayatTohum(), y: new Float32Array(TOPLAM), yas: new Float32Array(TOPLAM), acc: 0, nesil: 0, gecmis: [] }),
  adim: (z, p, s) => {
    s.acc += z.dt * 4 * z.hz; let n = 0;
    while (s.acc >= 1 && n++ < 4) { s.acc--; hayatAdim(s); }
    if (s.acc > 4) s.acc = 0;
    const f = 1 - Math.exp(-z.dt * 10);
    for (let j = 0; j < TOPLAM; j++) s.y[j] += (s.h[j] - s.y[j]) * f;
  },
  renk: (k, z, p, s) => carp(pal(p, s.yas[k.i] * 0.08 + k.x * 0.02), s.y[k.i]) });

ef({ id: 'top-raket', ad: 'Top ve raketler', grup: 'oyun', aciklama: 'İki raket kendi kendine top sektirir; kaçıran taraf kırmızı yanıp söner.',
  ayarlar: [HIZ(50), RENK('renk', 'Top', '#ffffff'), RENK('raket', 'Raketler', '#3d4bff')],
  durum: () => ({ x: 8, y: 2.5, vx: 6, vy: 2.2, a: 2.5, b: 2.5, kacti: 0, taraf: 0 }),
  adim: (z, p, s) => {
    const dt = z.dt * z.hz;
    if (s.kacti > 0) {
      s.kacti -= dt;
      if (s.kacti <= 0) Object.assign(s, { x: 8, y: 2.5, vx: (Math.random() < 0.5 ? -1 : 1) * 6, vy: (Math.random() - 0.5) * 5 });
      return;
    }
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.y < 0.5) { s.y = 1 - s.y; s.vy = Math.abs(s.vy); }
    if (s.y > 4.5) { s.y = 9 - s.y; s.vy = -Math.abs(s.vy); }
    const izle = (r, hedef) => r + sinirla(hedef - r, -dt * 3.2, dt * 3.2);
    s.a = izle(s.a, s.vx < 0 ? s.y : KY); s.b = izle(s.b, s.vx > 0 ? s.y : KY);
    if (s.x < 1.4) {
      if (Math.abs(s.y - s.a) < 1.3) { s.x = 2.8 - s.x; s.vx = Math.abs(s.vx) * 1.03; s.vy += (s.y - s.a) * 2; } else if (s.x < 0) { s.kacti = 1.2; s.taraf = -1; }
    }
    if (s.x > 14.6) {
      if (Math.abs(s.y - s.b) < 1.3) { s.x = 29.2 - s.x; s.vx = -Math.abs(s.vx) * 1.03; s.vy += (s.y - s.b) * 2; } else if (s.x > 16) { s.kacti = 1.2; s.taraf = 1; }
    }
    s.vx = Math.sign(s.vx) * Math.min(Math.abs(s.vx), 14); s.vy = sinirla(s.vy, -6, 6);
  },
  renk: (k, z, p, s) => {
    if (s.kacti > 0) return (s.taraf < 0 ? k.x < KX : k.x >= KX) ? carp(hex('#ff2a55'), 0.5 + 0.5 * Math.cos(s.kacti * 14)) : SIYAH;
    let c = SIYAH;
    if ((k.x0 < 1 && Math.abs(k.y - s.a) < 1.1) || (k.x1 > 15 && Math.abs(k.y - s.b) < 1.1)) c = hex(p.raket);
    if (Math.abs(k.x - KX) < 0.5) c = karis(c, BEYAZ, 0.06);
    return karis(c, hex(p.renk), zil(Math.hypot(k.x - s.x, (k.y - s.y) * 1.2), 0.6));
  } });

ef({ id: 'renk-kumu', ad: 'Renk kumu', grup: 'oyun', aciklama: 'Renkli kum taneleri yukarıdan dökülüp yığılır; dolan sıra parlayıp silinir.',
  ayarlar: [HIZ(50), PALET('tropik')],
  durum: () => ({ g: new Int16Array(TOPLAM).fill(-1), acc: 0, n: 0, renk: 0, tikali: 0, parla: [] }),
  adim: (z, p, s) => {
    s.acc += z.dt * 9 * z.hz; let say = 0;
    while (s.acc >= 1 && say++ < 6) {
      s.acc--;
      for (let r = 3; r >= 0; r--) {
        for (let c = 0; c < SUTUN; c++) {
          const i = r * SUTUN + c; if (s.g[i] < 0) continue;
          const alt = (r + 1) * SUTUN + c;
          if (DOLU.has(alt) && s.g[alt] < 0) { s.g[alt] = s.g[i]; s.g[i] = -1; continue; }
          const yon = Math.random() < 0.5 ? -1 : 1;
          for (const dc of [yon, -yon]) {
            const cc = c + dc; if (cc < 0 || cc >= SUTUN) continue;
            const j = (r + 1) * SUTUN + cc; const yan = r * SUTUN + cc;
            if (DOLU.has(j) && s.g[j] < 0 && (!DOLU.has(yan) || s.g[yan] < 0)) { s.g[j] = s.g[i]; s.g[i] = -1; break; }
          }
        }
      }
      if (++s.n % 2 === 0) {
        const c = Math.floor(Math.random() * SUTUN);
        if (DOLU.has(c) && s.g[c] < 0) s.g[c] = s.renk++ % 1000; else if (s.g[c] >= 0) s.tikali++;
      }
      for (let r = 0; r < 5; r++) {
        let tam = true;
        for (let c = 0; c < SUTUN; c++) { const i = r * SUTUN + c; if (DOLU.has(i) && s.g[i] < 0) { tam = false; break; } }
        if (tam) { s.parla.push({ r, t: z.t }); for (let c = 0; c < SUTUN; c++) s.g[r * SUTUN + c] = -1; }
      }
      if (s.tikali > 6) { s.g.fill(-1); s.tikali = 0; s.parla.push({ r: -1, t: z.t }); }
    }
    if (s.acc > 6) s.acc = 0;
    s.parla = s.parla.filter((q) => z.t - q.t < 0.5);
  },
  renk: (k, z, p, s) => {
    let c = s.g[k.i] >= 0 ? palAdim(p, s.g[k.i]) : SIYAH;
    for (const q of s.parla) if (q.r === k.s || q.r === -1) c = karis(c, BEYAZ, 1 - (z.t - q.t) / 0.5);
    return c;
  } });

ef({ id: 'karinca', ad: 'Karınca', grup: 'oyun', aciklama: 'İki basit kurala uyan bir karınca, geçtiği tuşları boyayıp şaşırtıcı izler bırakır.',
  ayarlar: [HIZ(50), PALET('altin')],
  durum: () => ({ g: new Uint8Array(TOPLAM), r: 2, c: 7, yon: 0, acc: 0, sayac: 0 }),
  adim: (z, p, s) => {
    s.acc += z.dt * 8 * z.hz; let n = 0;
    while (s.acc >= 1 && n++ < 8) {
      s.acc--;
      const i = s.r * SUTUN + s.c;
      s.yon = (s.yon + (s.g[i] ? 3 : 1)) % 4; s.g[i] ^= 1;
      const [dr, dc] = [[-1, 0], [0, 1], [1, 0], [0, -1]][s.yon];
      s.r = (s.r + dr + 5) % 5; s.c = (s.c + dc + SUTUN) % SUTUN;
      if (++s.sayac > 500) { s.g.fill(0); s.sayac = 0; }
    }
    if (s.acc > 8) s.acc = 0;
  },
  renk: (k, z, p, s) => (k.i === s.r * SUTUN + s.c ? BEYAZ : s.g[k.i] ? pal(p, k.x * 0.04 + k.y * 0.1 + z.t * 0.05) : SIYAH) });

ef({ id: 'senkron', ad: 'Senkronlaşan ışıklar', grup: 'oyun', aciklama: 'Her tuş kendi ritmiyle yanıp söner; komşularına uydukça bütün klavye zamanla aynı anda atmaya başlar.',
  ayarlar: [RENK('renk', 'Renk', '#d4ff3d'), SAYI('bag', 'Uyum gücü', 0, 100, 40, 1, 'yuzde'), ARKA('#02060a')],
  durum: () => ({ f: Float32Array.from({ length: TOPLAM }, () => Math.random()), w: Float32Array.from({ length: TOPLAM }, () => 0.45 + Math.random() * 0.2), sure: 0 }),
  adim: (z, p, s) => {
    const K = (p.bag / 100) * 1.2; const yeni = new Float32Array(TOPLAM);
    for (const k of TUS) {
      let t = 0;
      for (const n of KOMSU[k.i]) t += Math.sin((s.f[n] - s.f[k.i]) * TAM);
      yeni[k.i] = s.f[k.i] + z.dt * (s.w[k.i] + (K * t) / Math.max(1, KOMSU[k.i].length));
    }
    for (const k of TUS) s.f[k.i] = kesir(yeni[k.i]);
    s.sure += z.dt;
    if (s.sure > 40) { for (let j = 0; j < TOPLAM; j++) s.f[j] = Math.random(); s.sure = 0; }
  },
  renk: (k, z, p, s) => karis(hex(p.arka), hex(p.renk), Math.exp(-s.f[k.i] * 7)) });

ef({ id: 'ziplayan-toplar', ad: 'Zıplayan toplar', grup: 'oyun', aciklama: 'Toplar kenarlardan sekerek iz bırakır, her çarpmada renk değiştirir.',
  ayarlar: [PALET('neon'), HIZ(50), SAYI('sayi', 'Top sayısı', 1, 6, 3), SAYI('iz', 'İz uzunluğu', 0, 10, 4, 0.5)],
  durum: () => ({ t: [], b: new Tampon() }),
  adim: (z, p, s) => {
    while (s.t.length < p.sayi) { const a = Math.random() * TAM; s.t.push({ x: 2 + Math.random() * 12, y: 1 + Math.random() * 3, vx: Math.cos(a) * 7, vy: Math.sin(a) * 4, n: Math.floor(Math.random() * 8) }); }
    s.t.length = Math.min(s.t.length, p.sayi);
    const dt = z.dt * z.hz;
    for (const t of s.t) {
      t.x += t.vx * dt; t.y += t.vy * dt;
      if (t.x < 0.5 || t.x > 15.5) { t.vx = -t.vx; t.x = sinirla(t.x, 0.5, 15.5); t.n++; }
      if (t.y < 0.5 || t.y > 4.5) { t.vy = -t.vy; t.y = sinirla(t.y, 0.5, 4.5); t.n++; }
    }
    s.b.sondur(Math.exp(-z.dt * (11 - p.iz)));
    for (const t of s.t) {
      const c = palAdim(p, t.n);
      for (const k of TUS) { const d2 = (k.x - t.x) ** 2 + (k.y - t.y) ** 2 * 1.3; if (d2 < 1.5) s.b.ekle(k.i, c, Math.exp(-d2 / 0.35)); }
    }
  },
  renk: (k, z, p, s) => s.b.al(k.i) });

export const EFEKT = Object.fromEntries(EFEKTLER.map((e) => [e.id, e]));

// Oyuncu klavyelerinde en sık görülen efektler, en bilinenden başlayarak.
export const KLASIKLER = [
  'gokkusagi-dalgasi', 'spektrum', 'nefes', 'sabit', 'tepki', 'dalgacik', 'yildiz-isigi', 'cark', 'ates', 'spiral', 'yagmur', 'kuyruklu-yildiz',
  'ses-spektrum', 'ekran-yansimasi', 'tarayici', 'lazer', 'flas', 'renk-nabzi', 'renk-dalgasi', 'renk-gecisi', 'yildizli-gece', 'dijital-yagmur', 'aurora', 'sistem-gostergesi',
];

// ---- ayarlar, katmanlar ---------------------------------------------------------
export function varsayilanlar(id) {
  const e = EFEKT[id]; const p = {};
  if (!e) return p;
  for (const a of e.ayarlar) p[a.id] = a.v;
  if (e.ayarlar.some((a) => a.tur === 'palet')) p.ozel = ['#ff2a55', '#ffd400', '#3d4bff'];
  return p;
}
// Kayıtlı ya da dışarıdan gelen ayarları şemaya göre tamamla ve sınırla.
export function tamAyar(id, p = {}) {
  const e = EFEKT[id]; const v = varsayilanlar(id);
  if (!e || !p) return v;
  for (const a of e.ayarlar) {
    const x = p[a.id];
    if (a.tur === 'sayi' && typeof x === 'number' && Number.isFinite(x)) v[a.id] = sinirla(x, a.min, a.max);
    else if (a.tur === 'renk' && typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x)) v[a.id] = x.toLowerCase();
    else if (a.tur === 'palet' && typeof x === 'string' && (x === 'ozel' || PALETLER[x])) v[a.id] = x;
    else if (a.tur === 'secim' && typeof x === 'string' && x in a.secenekler) v[a.id] = x;
    else if (a.tur === 'anahtar' && typeof x === 'boolean') v[a.id] = x;
  }
  if (Array.isArray(p.ozel) && p.ozel.length >= 2 && p.ozel.every((h) => typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h))) v.ozel = p.ozel.slice(0, 6);
  return v;
}
export const KARISIMLAR = { normal: 'Üstüne koy', ekle: 'Işığı ekle', ekran: 'Yumuşak ekle', acik: 'Parlak olan kalsın', carp: 'Renklendir (çarp)' };

export function katmanOlustur(id, p = {}, ek = {}) {
  return katmanDuzelt({ efekt: id, p, gorunur: true, karisim: 'normal', opaklik: 1, maskeGrubu: null, ...ek });
}
// Kayıtlı katmanı güvenli ve güncel biçime getirir; tanınmıyorsa null.
export function katmanDuzelt(L) {
  if (L && L.tur && !L.efekt) L = eskiKatman(L);
  if (!L || !EFEKT[L.efekt]) return null;
  return {
    efekt: L.efekt, p: tamAyar(L.efekt, L.p || {}), gorunur: L.gorunur !== false,
    karisim: KARISIMLAR[L.karisim] ? L.karisim : 'normal',
    opaklik: typeof L.opaklik === 'number' && Number.isFinite(L.opaklik) ? sinirla(L.opaklik) : 1,
    maskeGrubu: L.maskeGrubu && GRUPLAR[L.maskeGrubu] ? L.maskeGrubu : null,
  };
}
// Varsayılan rengi değişen efektlerin önceki varsayılanları. Kayıtlı ayar hâlâ
// bunlardan biriyse o rengi kullanıcı seçmemiştir; yeni varsayılana geçirilir.
const ONCEKI_VARSAYILAN = { mum: ['renk', '#ff8c1a'], simsek: ['bulut', '#0a0d1c'], duman: ['palet', 'ay'], bulutlar: ['gok', '#2f7bff'] };
export function varsayilanYenile(L) {
  const o = L && ONCEKI_VARSAYILAN[L.efekt];
  return o && L.p && L.p[o[0]] === o[1] ? { ...L, p: { ...L.p, [o[0]]: varsayilanlar(L.efekt)[o[0]] } } : L;
}
// Önceki sürümün "Canlı stüdyo" katmanlarını yeni efektlere çevirir.
function eskiKatman(L) {
  const p = L.p || {};
  const hiz = typeof p.hiz === 'number' ? Math.round(p.hiz * 100) : 50;
  const yon = YONLER[p.yon] ? p.yon : 'saga';
  const tek = (r) => ['ozel', [r || '#ffffff', r || '#ffffff']];
  const ek = { gorunur: L.gorunur, karisim: L.karisim, opaklik: L.opaklik, maskeGrubu: L.maskeGrubu };
  const harita = {
    sabit: () => ['sabit', { renk: p.renk }],
    dalga: () => ['renk-dalgasi', { renk: p.renk, arka: p.renk2, yon, hiz, genislik: 1 + (p.genislik ?? 0.5) * 6 }],
    gokkusagi: () => ['gokkusagi-dalgasi', { yon, hiz }],
    nefes: () => { const [palet, ozel] = tek(p.renk); return ['nefes', { palet, ozel, hiz }]; },
    yildiz: () => { const [palet, ozel] = tek(p.renk); return ['yildiz-isigi', { palet, ozel, hiz, yogunluk: Math.round((p.yogunluk ?? 0.25) * 100) }]; },
    yagmur: () => ['yagmur', { renk: p.renk, hiz }],
    ates: () => ['ates', { hiz, yukseklik: Math.round((p.yukseklik ?? 0.6) * 100) }],
    halka: () => ['dalgacik', { renk: p.renk, hiz, kalinlik: 0.5 + (p.kalinlik ?? 0.9) * 2 }],
    iz: () => ['tepki', { renk: p.renk, sure: 0.2 + (p.sure ?? 0.8) * 2 }],
    hac: () => ['arti', { renk: p.renk, sure: 0.2 + (p.sure ?? 0.5) * 1.6 }],
    basili: () => ['basiliyken', { renk: p.renk }],
  };
  if (!harita[L.tur]) return null;
  const [efekt, yeni] = harita[L.tur]();
  return { efekt, p: yeni, ...ek };
}
export function gerekenKaynaklar(katmanlar) {
  const k = new Set();
  for (const L of katmanlar) { if (L.gorunur === false) continue; const e = EFEKT[L.efekt]; if (e) for (const x of e.kaynak) k.add(x); }
  return k;
}
// "Rastgele ayar": hızı rahat bir aralıkta tutar.
export function rastgeleAyar(id) {
  const e = EFEKT[id]; const p = varsayilanlar(id);
  if (!e) return p;
  const paletler = Object.keys(PALETLER);
  for (const a of e.ayarlar) {
    if (a.tur === 'sayi') {
      const [min, max] = a.id === 'hiz' ? [30, 70] : [a.min, a.max];
      p[a.id] = Math.round((min + Math.random() * (max - min)) / a.adim) * a.adim;
    } else if (a.tur === 'renk') p[a.id] = a.id === 'arka' || a.id === 'ic' || a.id === 'bos' ? a.v : rgbHex(hsv(Math.random(), 0.75 + Math.random() * 0.25, 1));
    else if (a.tur === 'palet') p[a.id] = paletler[Math.floor(Math.random() * paletler.length)];
    else if (a.tur === 'secim') { const s = Object.keys(a.secenekler); p[a.id] = s[Math.floor(Math.random() * s.length)]; }
    else if (a.tur === 'anahtar') p[a.id] = Math.random() < 0.5;
  }
  return tamAyar(id, p);
}

// ---- birleştirici ------------------------------------------------------------------
const maskeOnbellek = new Map();
function maskeKumesi(ad) {
  let m = maskeOnbellek.get(ad);
  if (!m) { m = new Set(GRUPLAR[ad] || []); maskeOnbellek.set(ad, m); }
  return m;
}
// Katmanları sırayla (alttan üste) çizip karıştırır. Her katmanın efekt
// durumu katman nesnesine bağlı tutulur; katman listesi değişse de aynı
// nesne kaldıkça efekt kaldığı yerden sürer.
export class Oynatici {
  constructor(katmanlar = []) { this.durum = new Map(); this.cikti = new Float32Array(TOPLAM * 3); this.hatalar = new Map(); this.ayarla(katmanlar); }
  ayarla(katmanlar) {
    this.katmanlar = katmanlar;
    const varolan = new Set(katmanlar);
    for (const L of [...this.durum.keys()]) if (!varolan.has(L)) this.durum.delete(L);
  }
  sifirla(L) { this.durum.delete(L); }
  kare(z) {
    const c = this.cikti; c.fill(0);
    for (const L of this.katmanlar) {
      if (L.gorunur === false || !(L.opaklik > 0)) continue;
      const e = EFEKT[L.efekt]; if (!e) continue;
      let d = this.durum.get(L);
      if (!d || d.efekt !== L.efekt) { d = { efekt: L.efekt, s: e.durum ? e.durum(L.p) : {}, tl: 0 }; this.durum.set(L, d); }
      const hz = L.p.hiz !== undefined ? hizKatsayi(L.p.hiz) : 1;
      d.tl += z.dt * hz; z.tl = d.tl; z.hz = hz;
      try {
        if (e.adim) e.adim(z, L.p, d.s);
        const maske = L.maskeGrubu ? maskeKumesi(L.maskeGrubu) : null;
        const op = L.opaklik ?? 1; const kar = L.karisim || 'normal';
        for (const k of TUS) {
          if (maske && !maske.has(k.i)) continue;
          const r = e.renk(k, z, L.p, d.s);
          let a = (r.length > 3 ? r[3] : 1) * op;
          if (!(a > 0)) continue;
          if (a > 1) a = 1;
          const o = k.i * 3;
          // 1'i aşan ışık kanal kanal kırpılırsa ton kayar (üst üste iki turuncu
          // sarı olur); üç kanal birlikte küçültülür.
          const olcek = 1 / Math.max(1, r[0], r[1], r[2]); let tasan = 1;
          for (let j = 0; j < 3; j++) {
            const u = r[j] > 0 ? r[j] * olcek : 0; const v = c[o + j]; let y;
            switch (kar) {
              case 'ekle': y = v + u * a; break;
              case 'ekran': y = 1 - (1 - v) * (1 - u * a); break;
              case 'acik': y = Math.max(v, u * a); break;
              case 'carp': y = v * (1 - a + a * u); break;
              default: y = v + (u - v) * a;
            }
            c[o + j] = y > 0 ? y : 0;
            if (y > tasan) tasan = y;
          }
          if (tasan > 1) for (let j = 0; j < 3; j++) c[o + j] /= tasan;
        }
      } catch (hata) {
        // Bozuk bir efekt bütün sahneyi durdurmasın; durumu baştan kurulur.
        this.hatalar.set(L.efekt, String(hata && hata.message));
        this.durum.delete(L);
      }
    }
    return c;
  }
}
// 0..1 kare -> klavyeye gidecek 225 bayt (tuş başına r, g, b)
export function baytDizisi(c, parlaklik = 1) {
  const out = new Uint8Array(TOPLAM * 3); const k = 255 * sinirla(parlaklik);
  for (let i = 0; i < out.length; i++) out[i] = Math.round(c[i] * k);
  return out;
}
// aynısı, önizleme için 75 x [r, g, b] biçiminde
export function bayta(c, parlaklik = 1) {
  const out = new Array(TOPLAM);
  const k = 255 * sinirla(parlaklik);
  for (let i = 0; i < TOPLAM; i++) { const o = i * 3; out[i] = [Math.round(c[o] * k), Math.round(c[o + 1] * k), Math.round(c[o + 2] * k)]; }
  return out;
}

// ---- kare bağlamı ---------------------------------------------------------------------
// Tuş olayları, derinlik, ses, ekran ve sistem verisini efektlere taşır.
export class Baglam {
  constructor() {
    this.t = 0; this.dt = 0; this.tl = 0; this.hz = 1; this.saat = Date.now();
    this.olaylar = []; this.yeni = []; this.basili = new Set(); this.sonBasis = new Float64Array(TOPLAM).fill(-1e9);
    this.derinlik = new Float32Array(TOPLAM); this.gercekDerinlik = false; this.tetik = null;
    this.ses = { bant: new Float32Array(16), seviye: 0, bas: 0, orta: 0, tiz: 0, vurus: false, vurusGucu: 0, sonVurus: -1e9 };
    this.ekran = { hucre: new Float32Array(16 * 5 * 3), ortalama: [0, 0, 0] };
    this.sistem = { cpu: 0, ram: 0 };
    this.yazmaHizi = 0; this._bekleyen = []; this._ilk = true;
  }
  bas(i, guc = 1) { if (!TUS_I[i]) return; this._bekleyen.push({ i, guc }); this.basili.add(i); }
  birak(i) { this.basili.delete(i); }
  ilerle(t, saat = Date.now()) {
    this.dt = this._ilk ? 1 / 40 : Math.min(0.1, Math.max(0, t - this.t));
    this._ilk = false; this.t = t; this.saat = saat;
    this.yeni = [];
    for (const b of this._bekleyen) { const o = { i: b.i, t, k: TUS_I[b.i], guc: b.guc }; this.yeni.push(o); this.olaylar.push(o); this.sonBasis[b.i] = t; }
    this._bekleyen.length = 0;
    while (this.olaylar.length && (t - this.olaylar[0].t > 25 || this.olaylar.length > 200)) this.olaylar.shift();
    let n = 0;
    for (let j = this.olaylar.length - 1; j >= 0 && t - this.olaylar[j].t < 2; j--) n++;
    this.yazmaHizi += (n / 2 - this.yazmaHizi) * Math.min(1, this.dt * 3);
    if (!this.gercekDerinlik) {
      const h = Math.min(1, this.dt * 22);
      for (const k of TUS) this.derinlik[k.i] += ((this.basili.has(k.i) ? 1 : 0) - this.derinlik[k.i]) * h;
    }
  }
}

// ---- örnek kaynak ----------------------------------------------------------------------
// Galerideki küçük önizlemeler için yazı, analog basış, müzik, ekran ve
// sistem yükü taklidi. Gerçek klavyeye hiçbir zaman gönderilmez.
const HARFLER = GRUPLAR['Harfler'] || [];
const WASD = GRUPLAR['WASD'] || [];
const BOSLUK = 4 * SUTUN + 6;
export class DemoKaynak {
  constructor() { this.sonraki = 0; this.kelime = 4; this.basili = new Map(); this.sonVurus = -1; }
  ilerle(z) {
    const t = z.t;
    if (t >= this.sonraki) {
      let i;
      if (this.kelime <= 0) { i = BOSLUK; this.kelime = 3 + Math.floor(Math.random() * 5); this.sonraki = t + 0.25 + Math.random() * 0.6; }
      else { i = HARFLER[Math.floor(Math.random() * HARFLER.length)]; this.kelime--; this.sonraki = t + 0.09 + Math.random() * 0.12; }
      if (i !== undefined) { z.bas(i); this.basili.set(i, { bit: t + 0.07 + Math.random() * 0.05, max: 0.75 + Math.random() * 0.25 }); }
      if (WASD.length && Math.random() < 0.05) { const w = WASD[Math.floor(Math.random() * WASD.length)]; z.bas(w); this.basili.set(w, { bit: t + 0.6 + Math.random(), max: 0.35 + Math.random() * 0.65 }); }
    }
    for (const [i, b] of this.basili) if (t >= b.bit) { z.birak(i); this.basili.delete(i); }
    const h1 = Math.min(1, z.dt * 30), h2 = Math.min(1, z.dt * 18);
    for (const k of TUS) { const b = this.basili.get(k.i); z.derinlik[k.i] += ((b ? b.max : 0) - z.derinlik[k.i]) * (b ? h1 : h2); }
    z.gercekDerinlik = true;

    const faz = t / 0.5; const n = Math.floor(faz); const f = faz - n;
    z.ses.vurus = n !== this.sonVurus;
    if (z.ses.vurus) { this.sonVurus = n; z.ses.vurusGucu = 0.7 + Math.random() * 0.3; z.ses.sonVurus = t; }
    const bas = Math.exp(-f * 5) * (n % 4 === 0 ? 1 : 0.8);
    const hat = Math.exp(-kesir(faz + 0.5) * 9) * 0.7;
    let top = 0;
    for (let j = 0; j < 16; j++) {
      const x = j / 15; const melodi = 0.35 + 0.3 * Math.sin(t * 2.1 + j * 0.9) * Math.sin(t * 0.7 + j * 0.3);
      z.ses.bant[j] = sinirla((1 - x) ** 2 * bas * 1.1 + melodi * (0.5 + 0.5 * Math.sin(Math.PI * x)) * 0.8 + x ** 2 * hat + Math.random() * 0.05);
      top += z.ses.bant[j];
    }
    const ort = (a, b) => { let s = 0; for (let j = a; j <= b; j++) s += z.ses.bant[j]; return s / (b - a + 1); };
    z.ses.bas = ort(0, 2); z.ses.orta = ort(5, 9); z.ses.tiz = ort(11, 15); z.ses.seviye = top / 16;

    const taban = hash(Math.floor(t / 6) * 1.7); const o = [0, 0, 0];
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 16; x++) {
        const c = hsv(taban + 0.12 * Math.sin(x * 0.35 + t * 0.4) + y * 0.03, 0.75, 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(x * 0.5 - t * 0.8 + y)));
        const j = (y * 16 + x) * 3;
        for (let q = 0; q < 3; q++) { z.ekran.hucre[j + q] = c[q]; o[q] += c[q] / 80; }
      }
    }
    z.ekran.ortalama = o;
    z.sistem.cpu = sinirla(0.35 + 0.2 * Math.sin(t * 0.4) + 0.3 * (gurultu(t * 0.8, 0.5, 0.5) - 0.5));
    z.sistem.ram = 0.62 + 0.04 * Math.sin(t * 0.05);
  }
}

// ---- hazır sahneler (birden çok katman) ---------------------------------------------
export const HAZIR_SAHNELER = [
  { ad: 'Gece mavisi', katmanlar: [['halka-dalgasi', { palet: 'okyanus', hiz: 35, olcek: 6 }], ['dalgacik', { renk: '#ffffff', kalinlik: 0.9 }, { karisim: 'ekle' }]] },
  { ad: 'Neon akış', katmanlar: [['gokkusagi-dalgasi', { hiz: 35 }], ['tepki', { renk: '#ffffff', sure: 0.7 }, { karisim: 'ekran' }]] },
  { ad: 'Kamp ateşi', katmanlar: [['ates', { hiz: 55, yukseklik: 55 }], ['kivilcim', { sayi: 8 }, { karisim: 'ekle' }]] },
  { ad: 'Oyun odağı', katmanlar: [['sabit', { renk: '#0b1030' }], ['sabit', { renk: '#ff2a55' }, { maskeGrubu: 'WASD' }], ['basiliyken', { renk: '#ffffff' }, { karisim: 'ekle' }]] },
  { ad: 'Yıldızlı gece', katmanlar: [['yildizli-gece', {}], ['arti', { renk: '#7a8cff', sure: 0.5 }, { karisim: 'ekle' }]] },
  { ad: 'Dijital yağmur', katmanlar: [['dijital-yagmur', {}], ['dalgacik', { renk: '#b8ffcb', kalinlik: 0.7 }, { karisim: 'ekle' }]] },
  { ad: 'Siber şehir', katmanlar: [['plazma', { palet: 'siberpunk', hiz: 40 }], ['lazer', { renk: '#ffffff' }, { karisim: 'ekle' }]] },
  { ad: 'Fırtınalı gece', katmanlar: [['simsek', {}], ['yagmur', { yogunluk: 70, arka: '#000000' }, { karisim: 'ekle' }]] },
  { ad: 'Kış masalı', katmanlar: [['kar', {}], ['yildiz-isigi', { yogunluk: 15, palet: 'buz' }, { karisim: 'ekle', opaklik: 0.6 }]] },
  { ad: 'Kıyı', katmanlar: [['okyanus', {}], ['su-damlasi', {}, { karisim: 'ekran', opaklik: 0.8 }]] },
  { ad: 'Volkan', katmanlar: [['lav-lambasi', {}], ['patlama', {}, { karisim: 'ekle' }]] },
  { ad: 'Gün batımında yazı', katmanlar: [['gradyan', { palet: 'gunbatimi', kayma: 20 }], ['gokkusagi-izi', {}, { karisim: 'ekle' }]] },
  { ad: 'Yılbaşı gecesi', katmanlar: [['yilbasi', {}], ['havai-fisek', { siklik: 30 }, { karisim: 'ekle' }]] },
  { ad: 'Kutup gecesi', katmanlar: [['aurora', {}], ['yildiz-isigi', { yogunluk: 20 }, { karisim: 'ekle' }]] },
  { ad: 'Konser', katmanlar: [['ses-spektrum', {}], ['ritim-halkalari', {}, { karisim: 'ekle' }]] },
  { ad: 'Odaklan', katmanlar: [['odak-zamanlayici', {}], ['tepki', { renk: '#ffffff', sure: 0.4 }, { karisim: 'ekle', opaklik: 0.5 }]] },
];
export const sahneKatmanlari = (s) => s.katmanlar.map(([id, p, ek]) => katmanOlustur(id, p, ek || {})).filter(Boolean);
