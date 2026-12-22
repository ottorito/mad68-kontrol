'use strict';
// Ekranda seçilen renk ile klavyenin ışığı aynı görünsün diye renkleri çevirir.
//
// Ekranda (sRGB) yeşili yarıda olan bir turuncunun ışığında yeşilin payı beşte
// birdir. Klavye ise kanal oranlarını doğrudan ışık miktarı sayar (ölçüldü:
// 255,128,0 yazılınca LED'ler 255,126,0 sürülür). Renk olduğu gibi gönderilirse
// turuncu sarıya, kızıl turuncuya kayar. Ayrıca RGB LED'in ana renkleri ekranın
// ana renkleri değildir: mavisi aynı sürüşte daha güçlüdür (beyaz mavimsi
// görünür), yeşili daha soğuktur.
//
// Katsayılar, ekran renginin LED'lerin renk konumlarına (625, 522 ve 467 nm)
// göre çözülmesinden ve üç yaygın RGB LED türünün ortalama ışık şiddetinden
// gelir. Klavyedeki LED'in türü bilinmediği için kalan farkı kullanıcı "Klavye
// renk ayarı" sekmesinden giderir (sicaklik, ton: -1..1).
//
// En parlak kanal, yani parlaklık aynı kalır. Saf kırmızı ve saf mavi saf kalır;
// mavisi olmayan renge (ateş, turuncu, sarı) mavi karışmaz. Son adımda firmware'in
// yuvarlaması hesaba katılır (klavye-rengi.js: yazilacak).
const fs = require('fs');
const { CIE, beklenen, yazilacak } = require('./klavye-rengi');

// LED sürüşü = ekranın kırmızı, yeşil ve mavi ışığının katkısı
const YESILDEN_K = 0.513; const MAVIDEN_K = 0.058;                        // kırmızı LED (kırmızıdan 1)
const KIRMIZIDAN_Y = 0.082; const YESIL = 1.527; const MAVIDEN_Y = -0.038; // yeşil LED
const MAVI = 0.678;                                                       // mavi LED
const ESIK = 0.08; // karışım payları saf kırmızı ve saf maviye yaklaştıkça sıfıra iner
const VARSAYILAN = { acik: true, sicaklik: 0, ton: 0 };

const coz = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); // sRGB -> ışık miktarı
const kodla = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const ISIK = Float64Array.from({ length: 256 }, (_, v) => coz(v / 255));
const payi = (v) => (v < ESIK ? v / ESIK : 1);

const aralik = (v, yedek) => (Number.isFinite(v) ? Math.min(1, Math.max(-1, v)) : yedek);

class RenkDuzeltme {
  // dosya verilmezse ayar yalnız bellekte tutulur.
  constructor(dosya = null) {
    this.dosya = dosya; this.ayar = { ...VARSAYILAN };
    if (dosya) { try { this._al(JSON.parse(fs.readFileSync(dosya, 'utf8'))); } catch { /* ilk kullanım ya da bozuk dosya */ } }
    this._hesapla();
  }
  _al(yeni) {
    const a = this.ayar; const y = yeni && typeof yeni === 'object' ? yeni : {};
    this.ayar = { acik: y.acik === undefined ? a.acik : !!y.acik, sicaklik: aralik(y.sicaklik, a.sicaklik), ton: aralik(y.ton, a.ton) };
  }
  _hesapla() {
    const { sicaklik, ton } = this.ayar;
    this.kazancY = 2 ** (0.5 * ton - 0.3 * sicaklik); this.kazancM = 2 ** (-1.1 * sicaklik);
  }
  ayarla(yeni) {
    this._al(yeni); this._hesapla();
    if (this.dosya) { try { fs.writeFileSync(this.dosya, JSON.stringify(this.ayar)); } catch { /* bu oturumda geçerli kalır */ } }
    return this.ayar;
  }

  // Ekran rengi -> klavyeye yazılacak değer (0..255). Genel ışıkta parlaklık
  // renkten değil ayrı ayardan gelir, o zaman parlaklik verilir.
  duzelt([r, g, b], parlaklik) {
    r = Math.round(r); g = Math.round(g); b = Math.round(b);
    const top = Math.max(r, g, b);
    if (!this.ayar.acik || !top) return [r, g, b];
    const kr = ISIK[Math.round((r / top) * 255)]; const ye = ISIK[Math.round((g / top) * 255)]; const ma = ISIK[Math.round((b / top) * 255)];
    const R = kr + YESILDEN_K * ye + MAVIDEN_K * payi(kr + ye) * ma;
    const G = Math.max(0, KIRMIZIDAN_Y * payi(ye) * kr + YESIL * ye + MAVIDEN_Y * ma) * this.kazancY;
    const B = MAVI * ma * this.kazancM;
    const V = CIE[parlaklik || top]; const olcek = V / Math.max(R, G, B);
    return yazilacak([R * olcek, G * olcek, B * olcek], top, V);
  }
  // Klavyeye yazılmış değer -> ekranda karşılığı olan renk
  geri(ham) {
    const top = Math.max(ham[0], ham[1], ham[2]);
    if (!this.ayar.acik || !top) return [ham[0], ham[1], ham[2]].map(Math.round);
    // LED'lerin gerçekten aldığı ışıktan başlanır. duzelt'in tersi payi() yüzünden
    // doğrudan çözülmez, birkaç adımda yakınsar.
    const [R, G, B] = beklenen(ham);
    const ma = B / this.kazancM / MAVI; let kr = R; let ye = G / this.kazancY / YESIL; let M = Math.max(kr, ye, ma);
    for (let n = 0; n < 40; n++) {
      ye = Math.max(0, (G / this.kazancY - KIRMIZIDAN_Y * payi(ye / M) * kr - MAVIDEN_Y * ma) / YESIL);
      kr = Math.max(0, R - YESILDEN_K * ye - MAVIDEN_K * payi((kr + ye) / M) * ma);
      M = Math.max(kr, ye, ma);
    }
    return [kr, ye, ma].map((v) => Math.round(kodla(v / M) * top));
  }
  // Canlı efekt karesi: 75 tuş x 3 bayt. Girdi değişmez.
  kare(bayt) {
    const h = new Uint8Array(bayt.length);
    for (let n = 0; n < bayt.length; n += 3) h.set(this.duzelt(bayt.subarray(n, n + 3)), n);
    return h;
  }
}

module.exports = { RenkDuzeltme };
