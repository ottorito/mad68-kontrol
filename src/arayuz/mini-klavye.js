// Galerideki küçük canlı önizlemeler. Her kart kendi efektini örnek verilerle
// (yazı, analog basış, müzik, ekran) oynatır; yalnız ekranda görünen kartlar
// hesaplanıp çizilir. Bu kareler klavyeye hiçbir zaman gönderilmez.
import { Oynatici, Baglam, DemoKaynak, TUS, enYakinTus } from './efekt-kutuphanesi.js';
import { GENISLIK, YUKSEKLIK } from './yerlesim.js';
import { pencere } from './ortak.js';

// Işık katmanı 32 x 10 piksellik küçük bir resme çizilir, büyütülürken
// yumuşar ve tuşların arasından sızan bir parıltı verir.
const IG = 32, IY = 10;
const HUCRE_TUS = [];
for (let y = 0; y < IY; y++) for (let x = 0; x < IG; x++) { const k = enYakinTus((x + 0.5) / 2, (y + 0.5) / 2); HUCRE_TUS.push(k ? k.i : -1); }

export function miniCiz(kart, kare) {
  const { tuval } = kart;
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(tuval.clientWidth * dpr); const h = Math.round(tuval.clientHeight * dpr);
  if (!w || !h) return;
  if (tuval.width !== w || tuval.height !== h) { tuval.width = w; tuval.height = h; kart.ctx = null; }
  const ctx = kart.ctx || (kart.ctx = tuval.getContext('2d'));
  if (!kart.isik) {
    kart.isik = document.createElement('canvas'); kart.isik.width = IG; kart.isik.height = IY;
    kart.isikCtx = kart.isik.getContext('2d'); kart.resim = kart.isikCtx.createImageData(IG, IY);
  }
  const px = kart.resim.data;
  for (let j = 0; j < HUCRE_TUS.length; j++) {
    const i = HUCRE_TUS[j]; const o = j * 4;
    if (i < 0) { px[o] = px[o + 1] = px[o + 2] = 0; px[o + 3] = 0; continue; }
    px[o] = kare[i * 3] * 255; px[o + 1] = kare[i * 3 + 1] * 255; px[o + 2] = kare[i * 3 + 2] * 255; px[o + 3] = 255;
  }
  kart.isikCtx.putImageData(kart.resim, 0, 0);

  const pay = h * 0.07;
  const u = Math.min((w - 2 * pay) / GENISLIK, (h - 2 * pay) / YUKSEKLIK);
  const ox = (w - u * GENISLIK) / 2; const oy = (h - u * YUKSEKLIK) / 2;
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = 0.85;
  ctx.drawImage(kart.isik, ox - u * 0.35, oy - u * 0.35, u * (GENISLIK + 0.7), u * (YUKSEKLIK + 0.7));
  ctx.globalAlpha = 1;
  const bosluk = u * 0.11; const r = u * 0.18;
  for (const k of TUS) {
    const o = k.i * 3;
    const R = kare[o], G = kare[o + 1], B = kare[o + 2];
    const v = Math.max(R, G, B);
    // Kapak: sönükken koyu, yandıkça kendi rengine bürünür.
    ctx.fillStyle = `rgb(${24 + R * 225 | 0} ${26 + G * 223 | 0} ${31 + B * 218 | 0})`;
    ctx.beginPath();
    ctx.roundRect(ox + k.x0 * u + bosluk / 2, oy + k.s * u + bosluk / 2, k.g * u - bosluk, u - bosluk, r);
    ctx.fill();
    if (v > 0.55) {
      ctx.fillStyle = `rgb(255 255 255 / ${((v - 0.55) * 0.35).toFixed(3)})`;
      ctx.fillRect(ox + k.x0 * u + bosluk, oy + k.s * u + bosluk * 0.9, k.g * u - bosluk * 2, u * 0.16);
    }
  }
}

export class MiniGaleri {
  constructor({ fps = 24 } = {}) {
    this.z = new Baglam(); this.demo = new DemoKaynak();
    this.kartlar = new Map(); this.gorunen = new Set();
    this.io = new IntersectionObserver((girdiler) => {
      for (const g of girdiler) { if (g.isIntersecting) this.gorunen.add(g.target); else this.gorunen.delete(g.target); }
    }, { rootMargin: '160px 0px' });
    this.t0 = performance.now();
    this.zamanlayici = setInterval(() => this._kare(), 1000 / fps);
  }
  ekle(tuval, katmanlar) { this.kartlar.set(tuval, { tuval, oynatici: new Oynatici(katmanlar) }); this.io.observe(tuval); }
  guncelle(tuval, katmanlar) { const k = this.kartlar.get(tuval); if (k) k.oynatici.ayarla(katmanlar); }
  temizle() { this.io.disconnect(); this.kartlar.clear(); this.gorunen.clear(); }
  kapat() { clearInterval(this.zamanlayici); this.temizle(); }
  _kare() {
    if (!this.gorunen.size || !pencere.gorunur) return;
    const t = (performance.now() - this.t0) / 1000;
    this.demo.ilerle(this.z); this.z.ilerle(t);
    for (const tuval of this.gorunen) {
      const k = this.kartlar.get(tuval);
      if (k) miniCiz(k, k.oynatici.kare(this.z));
    }
  }
}
