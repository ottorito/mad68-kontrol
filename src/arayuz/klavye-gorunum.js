// Sanal MAD68 HE. İmleç bir mıknatıs gibi davranır: yakındaki tuşlar hafifçe
// çöker. Işıklı görünümde (isik: true) tuşları IsikTuvali çizer, buradaki
// düğmeler saydamdır ve yalnız tıklama ile erişilebilirlik için durur.
import { TUSLAR, GENISLIK, YUKSEKLIK } from './yerlesim.js';
import { el } from './ortak.js';
import { IsikTuvali } from './isik-tuvali.js';

const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class KlavyeGorunum {
  constructor({ secim = 'yok', miknatis = true, kucuk = false, isik = false } = {}) {
    this.secimTuru = secim;
    this.secili = new Set();
    this.dinle = { secim: null, tik: null };
    this.tuslar = new Map();
    this.kok = el('div', { class: 'klavye' + (isik ? ' isikli' : '') + (kucuk ? ' kucuk' : '') + (secim !== 'yok' ? ' secilebilir' : '') });
    this.tuval = isik ? new IsikTuvali(this.kok) : null;
    const plaka = el('div', { class: 'plaka' });
    for (const t of TUSLAR) {
      const ad = t.s === 4 && t.c === 6 ? 'Boşluk' : t.etiket;
      const d = el('button', {
        class: 'tus' + (t.g > 1.2 ? ' genis' : ''), 'data-i': t.i, 'aria-label': ad, tabindex: secim === 'yok' ? '-1' : '0',
        style: { left: (t.x / GENISLIK) * 100 + '%', top: (t.y / YUKSEKLIK) * 100 + '%', width: (t.g / GENISLIK) * 100 + '%', height: 100 / YUKSEKLIK + '%' },
      },
      isik ? null : el('span', { class: 'kapak' },
        t.ust ? el('span', { class: 'ust-yazi' }, t.ust) : null,
        el('span', { class: 'yazi' }, t.etiket),
        el('span', { class: 'deger' }),
        el('span', { class: 'derinlik', 'aria-hidden': 'true' })));
      this.tuslar.set(t.i, d);
      plaka.append(d);
    }
    if (this.tuval) {
      this.kok.append(this.tuval.tuval);
      const uzerinde = (i) => { this.tuval.uzerinde = i; this.tuval.kirli = true; this.tuval.istek(); };
      plaka.addEventListener('pointerover', (e) => { const d = e.target.closest('.tus'); uzerinde(d ? +d.dataset.i : -1); });
      plaka.addEventListener('pointerleave', () => uzerinde(-1));
    }
    this.kok.append(plaka);
    this.plaka = plaka;
    if (miknatis && !azHareket) this._miknatis();
    this._secimKur();
  }

  on(olay, fn) { this.dinle[olay] = fn; return this; }

  // Yalnız ışıklı görünümde. renkler: motorun karesi (225 sayı, 0..1) ya da
  // 75 x [r, g, b] (0..255); parlaklik: 0..1; basili: basılı tuşların kümesi.
  renkler(renkler, parlaklik = 1, basili = null) { this.tuval.ayarla(renkler, parlaklik, basili); }

  etiketler(fn) {
    for (const [i, d] of this.tuslar) d.querySelector('.deger').textContent = fn ? (fn(i) ?? '') : '';
  }

  isaretler(fn) { // tuşa ek sınıf
    for (const [i, d] of this.tuslar) {
      d.classList.remove('isaret-a', 'isaret-b', 'isaret-c');
      const s = fn && fn(i); if (s) d.classList.add(s);
    }
  }

  derinlik(i, oran) {
    const d = this.tuslar.get(i); if (!d) return;
    d.style.setProperty('--d', Math.max(0, Math.min(1, oran)).toFixed(3));
    d.classList.toggle('basik', oran > 0.02);
  }

  vurgula(i) {
    const d = this.tuslar.get(i); if (!d) return;
    d.classList.remove('vurgu'); void d.offsetWidth; d.classList.add('vurgu');
  }

  secimAyarla(set) {
    this.secili = new Set(set);
    for (const [i, d] of this.tuslar) d.classList.toggle('secili', this.secili.has(i));
    this.dinle.secim && this.dinle.secim(this.secili);
  }

  _secimKur() {
    let surukle = null;
    const tusBul = (e) => e.target.closest && e.target.closest('.tus');
    this.plaka.addEventListener('pointerdown', (e) => {
      const d = tusBul(e); if (!d) return;
      const i = +d.dataset.i;
      this.dinle.tik && this.dinle.tik(i, e);
      if (this.secimTuru === 'yok') return;
      e.preventDefault();
      if (this.secimTuru === 'tek') { this.secimAyarla([i]); return; }
      const ekle = !this.secili.has(i);
      surukle = { ekle };
      const s = new Set(this.secili); ekle ? s.add(i) : s.delete(i); this.secimAyarla(s);
    });
    this.plaka.addEventListener('pointerover', (e) => {
      if (!surukle) return;
      const d = tusBul(e); if (!d) return;
      const i = +d.dataset.i; const s = new Set(this.secili);
      surukle.ekle ? s.add(i) : s.delete(i); this.secimAyarla(s);
    });
    window.addEventListener('pointerup', () => { surukle = null; });
    this.plaka.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const d = tusBul(e); if (!d || this.secimTuru === 'yok') return;
      e.preventDefault();
      const i = +d.dataset.i;
      if (this.secimTuru === 'tek') this.secimAyarla([i]);
      else { const s = new Set(this.secili); s.has(i) ? s.delete(i) : s.add(i); this.secimAyarla(s); }
    });
  }

  _miknatis() {
    let hedef = null; let bekliyor = false;
    const merkez = TUSLAR.map((t) => ({ i: t.i, x: t.cx, y: t.cy }));
    const uygula = () => {
      bekliyor = false;
      for (const m of merkez) {
        const d = this.tuslar.get(m.i);
        let v = 0;
        if (hedef) { const u = Math.hypot(m.x - hedef.x, (m.y - hedef.y) * 1.05); v = Math.max(0, 1 - u / 2.4) ** 2; }
        if (this.tuval) this.tuval.mHedef[m.i] = v; else d.style.setProperty('--m', v.toFixed(3));
      }
      if (this.tuval) this.tuval.istek();
    };
    this.plaka.addEventListener('pointermove', (e) => {
      const r = this.plaka.getBoundingClientRect();
      hedef = { x: ((e.clientX - r.left) / r.width) * GENISLIK, y: ((e.clientY - r.top) / r.height) * YUKSEKLIK };
      if (!bekliyor) { bekliyor = true; requestAnimationFrame(uygula); }
    });
    this.plaka.addEventListener('pointerleave', () => { hedef = null; requestAnimationFrame(uygula); });
  }
}
