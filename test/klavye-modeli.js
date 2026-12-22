'use strict';
// Testler için klavyenin renk modeli. firmware(): yazılan rengin LED'lere nasıl
// gittiği (klavyede ölçüldü). gorunen(): o LED ışığının göze hangi ekran rengi
// gibi göründüğü; üç yaygın RGB LED türünün veri sayfası değerleriyle
// hesaplanır (klavyedeki LED'in türü bilinmiyor, o yüzden üçü de denenir).
const { beklenen: firmware } = require('../src/klavye-rengi');

const kodla = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const UC = [[0.693, 0.307], [0.17, 0.71], [0.135, 0.065]]; // kırmızı, yeşil, mavi LED'in x, y renk konumu
const LEDLER = { A: [400, 700, 190], B: [450, 1200, 350], C: [350, 900, 250] }; // aynı sürüşte ışık şiddeti (mcd)
const XYZ_RGB = [[3.2406, -1.5372, -0.4986], [-0.9689, 1.8758, 0.0415], [0.0557, -0.204, 1.057]];

// LED'lerin aldığı 0..255 değerler -> göze görünen ekran rengi (0..255, en parlak kanal tam)
function gorunen(led, tur = 'B') {
  const xyz = [0, 0, 0];
  UC.forEach(([x, y], j) => { const Y = led[j] * LEDLER[tur][j]; xyz[0] += (x / y) * Y; xyz[1] += Y; xyz[2] += ((1 - x - y) / y) * Y; });
  const l = XYZ_RGB.map((s) => Math.max(0, s[0] * xyz[0] + s[1] * xyz[1] + s[2] * xyz[2])); const M = Math.max(...l);
  return M ? l.map((v) => kodla(v / M) * 255) : [0, 0, 0];
}

// Renk tonu (0..360) ve doygunluk (0..1)
function ton([r, g, b]) {
  const M = Math.max(r, g, b); const d = M - Math.min(r, g, b);
  if (!d) return { h: 0, s: 0 };
  const h = M === r ? ((g - b) / d) * 60 : M === g ? 120 + ((b - r) / d) * 60 : 240 + ((r - g) / d) * 60;
  return { h: (h + 360) % 360, s: d / M };
}
const tonFarki = (a, b) => { const d = Math.abs(ton(a).h - ton(b).h); return Math.min(d, 360 - d); };

// Tuşun rengini insanın söyleyeceği adla sınıflar.
function renkAdi(c, karanlik = 40) {
  if (Math.max(...c) < karanlik) return 'karanlık';
  const { h, s } = ton(c);
  if (s < 0.42) return 'beyaz';
  return h < 16 || h > 340 ? 'kırmızı' : h < 38 ? 'turuncu' : h < 70 ? 'sarı' : h < 170 ? 'yeşil' : h < 260 ? 'mavi' : 'mor';
}

module.exports = { firmware, gorunen, ton, tonFarki, renkAdi, LEDLER };
