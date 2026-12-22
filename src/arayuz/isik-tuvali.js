// Işıklı sanal klavye: plaka, tuş kapakları, yazılar ve ışık tek bir tuvale
// çizilir. Tuş başına gölge ve bulanıklık veren 68 öğe saniyede 40 karede iki
// işlemci çekirdeği harcıyordu; burada ışık küçük bir renk haritasıdır,
// büyütülürken kendiliğinden yumuşar.
import { TUSLAR, GENISLIK, YUKSEKLIK, TOPLAM } from './yerlesim.js';
import { el } from './ortak.js';

// Tuvalin klavye kutusundan taşan payları (kutu genişliği/yüksekliği oranı): masaya vuran ışık
const PAY = { x: 0.09, ust: 0.26, alt: 0.34 };
// Plakanın kutu içindeki yeri (stil.css .klavye .plaka ile aynı)
const PLAKA = { x: 0.009, y: 0.012 };
// Renk haritası: birim tuş başına 3 nokta, çevresinde 1 tuşluk boş pay
const N = 3; const HG = (GENISLIK + 2) * N; const HY = (YUKSEKLIK + 2) * N;
const HUCRE = new Int16Array(HG * HY).fill(-1);
for (const t of TUSLAR) {
  for (let y = 0; y < N; y++) for (let x = Math.round(t.x * N); x < Math.round((t.x + t.g) * N); x++) HUCRE[((t.y + 1) * N + y) * HG + N + x] = t.i;
}
const YAZI = [152, 160, 172];

export class IsikTuvali {
  constructor(kok) {
    this.kok = kok;
    this.tuval = el('canvas', { class: 'isik-tuvali', 'aria-hidden': 'true' });
    this.ctx = this.tuval.getContext('2d');
    this.harita = el('canvas', { width: HG, height: HY }); this.haritaCtx = this.harita.getContext('2d');
    this.haritaVeri = this.haritaCtx.createImageData(HG, HY);
    this.yumusak = el('canvas', { width: HG * 4, height: HY * 4 }); this.yumusakCtx = this.yumusak.getContext('2d');
    this.renk = new Float32Array(TOPLAM * 3); this.parlaklik = 1;
    this.m = new Float32Array(TOPLAM); this.mHedef = new Float32Array(TOPLAM); // imleç mıknatısı
    this.d = new Float32Array(TOPLAM); this.basili = null; // basılı tuşlar aşağı iner
    this.uzerinde = -1; this.kirli = true; this._raf = 0;
    this.kaliplar = new Map();
    this.gozlem = new ResizeObserver(() => this._boyut());
    this.gozlem.observe(kok);
    document.fonts.ready.then(() => { this.kirli = true; this.istek(); });
  }

  _boyut() {
    const w = this.kok.clientWidth; const h = this.kok.clientHeight; if (!w || !h) return;
    const dpr = window.devicePixelRatio || 1;
    const b = this.b = { w, h, dpr };
    b.tw = w * (1 + PAY.x * 2); b.th = h * (1 + PAY.ust + PAY.alt);
    b.px = w * (PAY.x + PLAKA.x); b.py = h * (PAY.ust + PLAKA.y);
    b.pw = w * (1 - PLAKA.x * 2); b.ph = h * (1 - PLAKA.y * 2);
    b.u = b.pw / GENISLIK; b.v = b.ph / YUKSEKLIK; b.k = b.u / 61; // 61 px: büyük görünümdeki tuş
    this.tuval.width = Math.round(b.tw * dpr); this.tuval.height = Math.round(b.th * dpr);
    this.kaliplar.clear(); this._plakaKalibi(); this.kirli = true; this.ciz();
  }

  // Bir kez çizilip her karede kopyalanan parçalar
  _kalip(ad, w, h, fn) {
    let c = this.kaliplar.get(ad);
    if (!c) {
      const { dpr } = this.b;
      c = el('canvas', { width: Math.ceil(w * dpr), height: Math.ceil(h * dpr) });
      const x = c.getContext('2d'); x.scale(dpr, dpr); fn(x); this.kaliplar.set(ad, c);
    }
    return c;
  }
  _plakaKalibi() {
    const { b } = this;
    return this._kalip('plaka', b.tw, b.th, (x) => {
      const r = Math.max(6, 16 * b.k);
      x.save(); x.shadowColor = 'rgba(0,0,0,.9)'; x.shadowBlur = 34 * b.k * b.dpr; x.shadowOffsetY = 16 * b.k * b.dpr;
      x.fillStyle = '#0d0f12'; x.beginPath(); x.roundRect(b.px, b.py, b.pw, b.ph, r); x.fill(); x.restore();
      const g = x.createLinearGradient(0, b.py, 0, b.py + b.ph); g.addColorStop(0, '#15181c'); g.addColorStop(1, '#0a0c0e');
      x.fillStyle = g; x.beginPath(); x.roundRect(b.px, b.py, b.pw, b.ph, r); x.fill();
      x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 1; x.beginPath(); x.roundRect(b.px + 0.5, b.py + 0.5, b.pw - 1, b.ph - 1, r); x.stroke();
    });
  }
  _kapakKalibi(g, acik) {
    const { b } = this; const t = this._kapakOlcu(g);
    return this._kalip(`k${g}${acik ? 'a' : ''}`, t.w + 4, t.h + t.kalin + 4, (x) => {
      x.translate(2, 2);
      x.fillStyle = '#060708'; x.beginPath(); x.roundRect(0, t.kalin, t.w, t.h, t.r); x.fill(); // yan yüz
      const gr = x.createLinearGradient(0, 0, 0, t.h);
      gr.addColorStop(0, acik ? '#3b414b' : '#2b2f36'); gr.addColorStop(1, acik ? '#282c33' : '#1b1e23');
      x.fillStyle = gr; x.beginPath(); x.roundRect(0, 0, t.w, t.h, t.r); x.fill();
      x.save(); x.beginPath(); x.roundRect(0, 0, t.w, t.h, t.r); x.clip();
      x.strokeStyle = 'rgba(255,255,255,.1)'; x.lineWidth = Math.max(0.6, 1 * Math.min(1, b.k * 1.4)); x.beginPath(); x.roundRect(0, 0.5, t.w, t.h + 6, t.r); x.stroke(); x.restore();
    });
  }
  _kapakOlcu(g) {
    const { b } = this; const bos = b.u * 0.062;
    return { w: g * b.u - bos * 2, h: b.v * 0.84, r: Math.max(2.5, 9 * b.k), bos, ust: b.v * 0.075, kalin: Math.max(1, 3 * b.k) };
  }

  // renkler: 0..1 (75 x 3 düz dizi) ya da 75 x [r, g, b] (0..255)
  ayarla(renkler, parlaklik, basili) {
    let degisti = this.kirli || parlaklik !== this.parlaklik;
    const n = this.renk;
    if (renkler.length === n.length) {
      for (let i = 0; i < n.length; i++) if (Math.abs(n[i] - renkler[i]) > 0.001) { n[i] = renkler[i]; degisti = true; }
    } else {
      for (let i = 0; i < TOPLAM; i++) {
        const c = renkler[i];
        for (let j = 0; j < 3; j++) { const v = c ? c[j] / 255 : 0; if (Math.abs(n[i * 3 + j] - v) > 0.001) { n[i * 3 + j] = v; degisti = true; } }
      }
    }
    this.parlaklik = parlaklik; this.basili = basili || null;
    if (degisti || this._hareketli()) this.ciz();
  }
  _hareketli() {
    if (this.basili && this.basili.size) return true;
    for (let i = 0; i < TOPLAM; i++) if (this.d[i] > 0.01 || Math.abs(this.m[i] - this.mHedef[i]) > 0.01) return true;
    return false;
  }
  istek() { if (!this._raf) this._raf = requestAnimationFrame(() => { this._raf = 0; if (this.kirli || this._hareketli()) this.ciz(); if (this._hareketli()) this.istek(); }); }

  ciz() {
    const { b, ctx } = this; if (!b || !this.tuval.isConnected) return;
    this.kirli = false;
    const px = this.haritaVeri.data; let or = 0, og = 0, ob = 0;
    const p = this.parlaklik; const A = this._a || (this._a = new Float32Array(TOPLAM)); const C = this._c || (this._c = new Float32Array(TOPLAM * 3));
    for (const t of TUSLAR) {
      const o = t.i * 3; const r = this.renk[o] * p, g = this.renk[o + 1] * p, bl = this.renk[o + 2] * p;
      const top = Math.max(r, g, bl); const a = top > 0.004 ? top ** 0.8 : 0;
      A[t.i] = a; if (a) { C[o] = r / top; C[o + 1] = g / top; C[o + 2] = bl / top; }
      or += r * t.g; og += g * t.g; ob += bl * t.g;
    }
    for (let j = 0; j < HUCRE.length; j++) {
      const i = HUCRE[j]; const q = j * 4;
      if (i < 0 || !A[i]) { px[q + 3] = 0; continue; }
      px[q] = C[i * 3] * 255; px[q + 1] = C[i * 3 + 1] * 255; px[q + 2] = C[i * 3 + 2] * 255; px[q + 3] = A[i] * 255;
    }
    this.haritaCtx.putImageData(this.haritaVeri, 0, 0);
    const y = this.yumusakCtx; y.clearRect(0, 0, HG * 4, HY * 4); y.imageSmoothingQuality = 'high'; y.drawImage(this.harita, 0, 0, HG * 4, HY * 4);

    ctx.setTransform(b.dpr, 0, 0, b.dpr, 0, 0); ctx.clearRect(0, 0, b.tw, b.th);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    // masaya vuran ortalama ışık
    const alan = GENISLIK * YUKSEKLIK; const ort = [or, og, ob].map((v) => Math.min(255, (v / alan) * 1.5 * 255) | 0).join(' ');
    ctx.save(); ctx.translate(b.tw / 2, b.th * 0.49); ctx.scale(b.tw / 2, b.th / 2);
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, `rgb(${ort} / .42)`); gr.addColorStop(0.55, `rgb(${ort} / .16)`); gr.addColorStop(1, `rgb(${ort} / 0)`);
    ctx.fillStyle = gr; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
    // plakanın dışına taşan hale, plaka, tuş araları
    const harita = (tas, alfa) => { ctx.globalAlpha = alfa; ctx.drawImage(this.yumusak, b.px - b.u * (1 + tas), b.py - b.v * (1 + tas), b.pw + b.u * 2 * (1 + tas), b.ph + b.v * 2 * (1 + tas)); ctx.globalAlpha = 1; };
    harita(0.16, 0.8);
    ctx.drawImage(this._plakaKalibi(), 0, 0, b.tw, b.th);
    harita(0, 1);

    const font = Math.max(6.2, Math.min(15, b.v * 0.185)); const ic = b.u * 0.12;
    ctx.textBaseline = 'alphabetic'; ctx.font = `600 ${font}px Onest, 'Segoe UI', sans-serif`;
    const kucuk = b.k < 0.6;
    for (const t of TUSLAR) {
      const { i } = t; const o = i * 3; const a = A[i];
      this.m[i] += (this.mHedef[i] - this.m[i]) * 0.35;
      this.d[i] += ((this.basili && this.basili.has(i) ? 1 : 0) - this.d[i]) * 0.5;
      const q = this._kapakOlcu(t.g); const inis = (this.m[i] * 2.5 + this.d[i] * 3) * b.k;
      const x = b.px + t.x * b.u + q.bos; const yy = b.py + t.y * b.v + q.ust + inis;
      const s = this._kapakKalibi(t.g, this.uzerinde === i);
      ctx.drawImage(s, x - 2, yy - 2, q.w + 4, q.h + q.kalin + 4 - inis * 0.8);
      const R = C[o] * 255, G = C[o + 1] * 255, B = C[o + 2] * 255;
      if (a) {
        // Kapağın üstüne sızan ışık: aşağıdan yukarı, kenarlarda daha güçlü
        ctx.fillStyle = `rgb(${R | 0} ${G | 0} ${B | 0} / ${(a * 0.26).toFixed(3)})`;
        ctx.beginPath(); ctx.roundRect(x, yy, q.w, q.h, q.r); ctx.fill();
        ctx.strokeStyle = `rgb(${R | 0} ${G | 0} ${B | 0} / ${(a * 0.5).toFixed(3)})`; ctx.lineWidth = Math.max(0.7, 1.6 * b.k);
        ctx.stroke();
      }
      const yazi = t.s === 4 && t.c === 6 ? '' : t.etiket; if (!yazi) continue;
      const k = (v, taban) => (taban + ((v * 0.72 + 71) - taban) * a) | 0;
      ctx.fillStyle = `rgb(${k(R, YAZI[0])} ${k(G, YAZI[1])} ${k(B, YAZI[2])})`;
      ctx.textAlign = 'left'; ctx.fillText(yazi, x + ic, yy + ic + font * 0.78);
      if (t.ust && !kucuk) { ctx.globalAlpha = 0.5; ctx.textAlign = 'right'; ctx.fillText(t.ust, x + q.w - ic, yy + ic + font * 0.78); ctx.globalAlpha = 1; }
    }
  }
}
