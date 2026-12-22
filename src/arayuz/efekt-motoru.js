// Klavyenin kendi (firmware) efektlerinin yaklaşık önizlemesi ve renk
// yardımcıları. Yazılım efektleri efekt-kutuphanesi.js içinde.
import { TUSLAR, TOPLAM, GENISLIK, YUKSEKLIK } from './yerlesim.js';

export const hsv = (h, s = 1, v = 1) => {
  h = ((h % 1) + 1) % 1;
  const i = Math.floor(h * 6); const f = h * 6 - i;
  const p = v * (1 - s); const q = v * (1 - f * s); const t = v * (1 - (1 - f) * s);
  const [r, g, b] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6];
  return [r * 255, g * 255, b * 255];
};
export const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const rgbHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const karistir = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const bos = () => Array.from({ length: TOPLAM }, () => [0, 0, 0]);

// --- Donanım efekti önizlemesi (firmware'in gerçek çıktısı bunun birebir aynısı değildir)
export function donanimKaresi(no, t, { renk = [255, 255, 255], hiz = 128, tuslar = null } = {}) {
  // Klavye rengin parlaklığını yok sayar, onu ayrı parlaklık ayarı belirler.
  const top = Math.max(...renk); if (top > 0 && top < 255) renk = renk.map((v) => (v * 255) / top);
  const out = bos();
  const hz = 0.15 + (hiz / 255) * 1.6; // saniyede tur
  const tt = t * hz;
  for (const k of TUSLAR) {
    const nx = k.cx / GENISLIK; const ny = k.cy / YUKSEKLIK;
    let c = [0, 0, 0];
    switch (no) {
      case 0: break;
      case 1: c = tuslar ? tuslar[k.i] : [0, 0, 0]; break;
      case 2: c = renk; break;
      case 3: c = (k.s === 1 && k.c >= 1 && k.c <= 4) || (k.s === 2 && k.c >= 1 && k.c <= 4) ? renk : karistir([0, 0, 0], renk, 0.25); break;
      case 4: c = hsv(nx); break;
      case 5: c = hsv(ny); break;
      case 6: c = karistir([0, 0, 0], renk, (Math.sin(tt * Math.PI * 2) + 1) / 2); break;
      case 7: case 8: { const d = no === 7 ? nx : 1 - nx; const f = ((d - tt) % 1 + 1) % 1; c = karistir([0, 0, 0], renk, Math.max(0, 1 - f * 4)); break; }
      case 9: case 11: {
        const a = Math.atan2(ny - 0.5, (nx - 0.5) * 3) / (Math.PI * 2) + 0.5; const yon = no === 9 ? 1 : -1;
        const f = ((a - tt * yon) % 1 + 1) % 1; c = karistir([0, 0, 0], renk, Math.max(0, 1 - f * 3)); break;
      }
      case 13: c = hsv(tt * 0.5); break;
      case 19: case 23: {
        const a = Math.atan2(ny - 0.5, (nx - 0.5) * 3) / (Math.PI * 2);
        c = hsv(a + (no === 19 ? tt : -tt) + Math.hypot(nx - 0.5, ny - 0.5) * 0.6); break;
      }
      case 25: c = (k.c + k.s) % 2 ? [220, 20, 30] : [20, 170, 60]; break;
      case 26: { const n = Math.floor(tt); c = karistir([0, 0, 0], hsv(n * 0.17), (Math.sin((tt % 1) * Math.PI)) ** 2); break; }
      case 28: c = hsv(nx * 0.6 + tt * 0.4, 1, 0.8 + 0.2 * Math.sin(ny * 6 + tt * 4)); break;
      case 30: {
        const tohum = (k.c * 7.31) % 1; const f = ((ny - tt * 1.3 - tohum) % 1 + 1) % 1;
        c = karistir([0, 0, 0], [40, 255, 90], Math.max(0, 1 - f * 3)); break;
      }
      case 31: { const f = (tt % 1.4); c = nx < f ? renk : [0, 0, 0]; break; }
      case 36: case 39: c = [0, 0, 0]; break; // tepkili: tuşa basılınca yanar (önizlemede tıklayın)
      default: c = renk;
    }
    out[k.i] = c;
  }
  return out;
}
