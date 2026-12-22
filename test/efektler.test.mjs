// Yazılım ışık efektleri: her efekt, örnek kaynaklarla (yazı, analog basış,
// müzik, ekran, sistem yükü) çalıştırılır; çıktı sonlu ve 0..1 aralığında
// olmalı, efekt gerçekten ışık üretmeli ve kare süresi makul kalmalı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  EFEKTLER, EFEKT, KLASIKLER, GRUPLAR_EFEKT, PALETLER, KAYNAK_ADLARI, Oynatici, Baglam, DemoKaynak, bayta, baytDizisi,
  katmanOlustur, katmanDuzelt, tamAyar, varsayilanlar, varsayilanYenile, rastgeleAyar, HAZIR_SAHNELER, sahneKatmanlari, gerekenKaynaklar,
} from '../src/arayuz/efekt-kutuphanesi.js';
import { TOPLAM, DOLU } from '../src/arayuz/yerlesim.js';

const gerek = createRequire(import.meta.url);
const { firmware, gorunen, renkAdi, LEDLER } = gerek('./klavye-modeli.js');
const { RenkDuzeltme } = gerek('../src/renk-duzeltme.js');
const duzeltme = new RenkDuzeltme();

const KARE = 1 / 40;
const SAAT0 = Date.UTC(2026, 11, 18, 17, 30, 0);

function calistir(katmanlar, kareSayisi = 160) {
  const o = new Oynatici(katmanlar); const z = new Baglam(); const d = new DemoKaynak();
  let enParlak = 0; let ilk = null; let degisti = false; let sure = 0;
  for (let n = 0; n < kareSayisi; n++) {
    const t = n * KARE;
    d.ilerle(z); z.ilerle(t, SAAT0 + t * 1000 * 60);
    const bas = performance.now();
    const c = o.kare(z);
    sure += performance.now() - bas;
    for (let j = 0; j < c.length; j++) {
      const v = c[j];
      if (!Number.isFinite(v) || v < 0 || v > 1) throw new Error(`kare ${n}, hücre ${j}: ${v}`);
      if (v > enParlak && DOLU.has(Math.floor(j / 3))) enParlak = v;
    }
    const iz = Array.from(c).join(',');
    if (ilk === null) ilk = iz; else if (iz !== ilk) degisti = true;
  }
  return { enParlak, degisti, ortMs: sure / kareSayisi, hatalar: o.hatalar };
}

test('efekt tanımları eksiksiz ve kimlikler eşsiz', () => {
  assert.ok(EFEKTLER.length >= 90, `efekt sayısı ${EFEKTLER.length}`);
  const kimlik = new Set();
  const gruplar = new Set(GRUPLAR_EFEKT.map(([id]) => id));
  for (const e of EFEKTLER) {
    assert.ok(!kimlik.has(e.id), `yinelenen kimlik ${e.id}`); kimlik.add(e.id);
    assert.ok(e.ad && e.aciklama, `${e.id}: ad/açıklama`);
    assert.ok(gruplar.has(e.grup), `${e.id}: grup ${e.grup}`);
    assert.equal(typeof e.renk, 'function');
    for (const k of e.kaynak) assert.ok(KAYNAK_ADLARI[k], `${e.id}: kaynak ${k}`);
    const ayarKimlik = new Set();
    for (const a of e.ayarlar) {
      assert.ok(!ayarKimlik.has(a.id), `${e.id}: ayar ${a.id} iki kez`); ayarKimlik.add(a.id);
      assert.ok(a.ad, `${e.id}.${a.id}: ad`);
      if (a.tur === 'sayi') assert.ok(a.min <= a.v && a.v <= a.max && a.adim > 0, `${e.id}.${a.id}: varsayılan aralıkta değil`);
      else if (a.tur === 'renk') assert.match(a.v, /^#[0-9a-f]{6}$/i, `${e.id}.${a.id}`);
      else if (a.tur === 'palet') assert.ok(PALETLER[a.v], `${e.id}.${a.id}: palet ${a.v}`);
      else if (a.tur === 'secim') assert.ok(a.v in a.secenekler, `${e.id}.${a.id}: seçim ${a.v}`);
      else if (a.tur === 'anahtar') assert.equal(typeof a.v, 'boolean');
      else assert.fail(`${e.id}.${a.id}: bilinmeyen tür ${a.tur}`);
    }
    assert.deepEqual(tamAyar(e.id, varsayilanlar(e.id)), varsayilanlar(e.id), `${e.id}: varsayılanlar tamAyar'dan geçmeli`);
  }
  for (const [id] of GRUPLAR_EFEKT) assert.ok(EFEKTLER.some((e) => e.grup === id), `boş grup ${id}`);
});

test('her efekt varsayılan ayarlarla sonlu, 0..1 aralığında ve görünür ışık üretir', () => {
  const yavas = [];
  const durgun = [];
  for (const e of EFEKTLER) {
    const r = calistir([katmanOlustur(e.id)]);
    assert.equal(r.hatalar.size, 0, `${e.id}: ${[...r.hatalar.values()].join('; ')}`);
    assert.ok(r.enParlak > 0.05, `${e.id}: hiç ışık yok (en parlak ${r.enParlak})`);
    if (!r.degisti && !['sabit', 'gradyan'].includes(e.id)) durgun.push(e.id);
    yavas.push([e.id, r.ortMs]);
  }
  assert.deepEqual(durgun, [], `hareket etmeyen efektler: ${durgun.join(', ')}`);
  yavas.sort((a, b) => b[1] - a[1]);
  console.log('en yavaş efektler (ms/kare):', yavas.slice(0, 8).map(([id, ms]) => `${id} ${ms.toFixed(3)}`).join(', '));
  assert.ok(yavas[0][1] < 4, `çok yavaş efekt: ${yavas[0][0]} ${yavas[0][1].toFixed(2)} ms`);
});

test('rastgele ayarlar ve özel palet de güvenli', () => {
  for (const e of EFEKTLER) {
    for (let n = 0; n < 3; n++) {
      const p = rastgeleAyar(e.id);
      const r = calistir([katmanOlustur(e.id, p)], 60);
      assert.equal(r.hatalar.size, 0, `${e.id} ${JSON.stringify(p)}: ${[...r.hatalar.values()].join('; ')}`);
    }
    if (e.ayarlar.some((a) => a.tur === 'palet')) {
      const r = calistir([katmanOlustur(e.id, { palet: 'ozel', ozel: ['#ff0000', '#00ff00', '#0000ff'] })], 40);
      assert.equal(r.hatalar.size, 0, `${e.id} özel palet`);
    }
  }
});

test('ayar uçları (en küçük ve en büyük değerler) güvenli', () => {
  for (const e of EFEKTLER) {
    for (const uc of ['min', 'max']) {
      const p = {};
      for (const a of e.ayarlar) if (a.tur === 'sayi') p[a.id] = a[uc];
      const r = calistir([katmanOlustur(e.id, p)], 60);
      assert.equal(r.hatalar.size, 0, `${e.id} ${uc}: ${[...r.hatalar.values()].join('; ')}`);
    }
  }
});

test('tamAyar bozuk değerleri ayıklar ve sınırlar', () => {
  const p = tamAyar('gokkusagi-dalgasi', { hiz: 900, palet: 'yok-boyle', yon: 'zikzak', olcek: Number.NaN, ozel: ['kirmizi'] });
  assert.equal(p.hiz, 100);
  assert.equal(p.palet, 'gokkusagi');
  assert.equal(p.yon, 'saga');
  assert.equal(p.olcek, 16);
  assert.deepEqual(p.ozel, varsayilanlar('gokkusagi-dalgasi').ozel);
  assert.equal(katmanDuzelt({ efekt: 'olmayan-efekt' }), null);
  assert.equal(katmanDuzelt({ efekt: 'sabit', opaklik: 7, karisim: 'garip', maskeGrubu: 'Yok' }).opaklik, 1);
});

test('eski stüdyo katmanları yeni efektlere çevrilir', () => {
  const eski = [
    { tur: 'sabit', p: { renk: '#101030' } },
    { tur: 'dalga', p: { renk: '#00e5ff', renk2: '#000000', hiz: 0.5, yon: 'sola', genislik: 0.4 }, karisim: 'ekle' },
    { tur: 'gokkusagi', p: { hiz: 0.3 } },
    { tur: 'nefes', p: { renk: '#ff0000', hiz: 0.4 } },
    { tur: 'yildiz', p: { renk: '#ffffff', yogunluk: 0.2 } },
    { tur: 'yagmur', p: {} }, { tur: 'ates', p: { yukseklik: 0.5 } },
    { tur: 'halka', p: { renk: '#ffffff' } }, { tur: 'iz', p: { renk: '#ffffff', sure: 0.8 } },
    { tur: 'hac', p: {} }, { tur: 'basili', p: { renk: '#ff00ff' } },
  ];
  const yeni = eski.map(katmanDuzelt);
  assert.ok(yeni.every(Boolean), 'her eski katman çevrilmeli');
  assert.deepEqual(yeni.map((L) => L.efekt), ['sabit', 'renk-dalgasi', 'gokkusagi-dalgasi', 'nefes', 'yildiz-isigi', 'yagmur', 'ates', 'dalgacik', 'tepki', 'arti', 'basiliyken']);
  assert.equal(yeni[1].karisim, 'ekle');
  assert.equal(yeni[1].p.yon, 'sola');
  assert.equal(yeni[3].p.palet, 'ozel');
  assert.equal(katmanDuzelt({ tur: 'bilinmeyen' }), null);
});

test('hazır sahneler kurulur ve çalışır', () => {
  assert.ok(HAZIR_SAHNELER.length >= 12);
  for (const s of HAZIR_SAHNELER) {
    const k = sahneKatmanlari(s);
    assert.equal(k.length, s.katmanlar.length, `${s.ad}: kurulamayan katman`);
    const r = calistir(k, 80);
    assert.equal(r.hatalar.size, 0, `${s.ad}`);
    assert.ok(r.enParlak > 0.05, `${s.ad}: ışık yok`);
  }
  assert.deepEqual([...gerekenKaynaklar(sahneKatmanlari(HAZIR_SAHNELER.find((s) => s.ad === 'Konser')))], ['ses']);
});

test('bayta 75 x [r,g,b] (0..255) döndürür ve parlaklığı uygular', () => {
  const c = new Float32Array(TOPLAM * 3).fill(1);
  const tam = bayta(c, 1); const yarim = bayta(c, 0.5);
  assert.equal(tam.length, TOPLAM);
  assert.deepEqual(tam[0], [255, 255, 255]);
  assert.deepEqual(yarim[0], [128, 128, 128]);
});

test('klavyeye giden bayt dizisi önizlemeyle aynı renkleri taşır', () => {
  const o = new Oynatici([katmanOlustur('gokkusagi-dalgasi')]); const z = new Baglam(); z.ilerle(1);
  const kare = o.kare(z); const dizi = baytDizisi(kare, 0.6); const uclu = bayta(kare, 0.6);
  assert.ok(dizi instanceof Uint8Array);
  assert.deepEqual(Array.from(dizi), uclu.flat());
});

test('klasikler listesi geçerli ve tekrarsız', () => {
  assert.ok(KLASIKLER.length >= 20);
  assert.equal(new Set(KLASIKLER).size, KLASIKLER.length);
  for (const id of KLASIKLER) assert.ok(EFEKT[id], id);
});

test('bir efekt hata verirse sahne durmaz', () => {
  EFEKT['test-bozuk'] = { id: 'test-bozuk', kaynak: [], ayarlar: [], renk: () => { throw new Error('bilerek'); } };
  try {
    const o = new Oynatici([{ efekt: 'test-bozuk', p: {}, gorunur: true, opaklik: 1 }, katmanOlustur('sabit', { renk: '#ff0000' })]);
    const z = new Baglam(); z.ilerle(0);
    const c = o.kare(z);
    assert.equal(c[0], 1);
    assert.equal(o.hatalar.get('test-bozuk'), 'bilerek');
  } finally { delete EFEKT['test-bozuk']; }
});

// ---- renk gerçekçiliği: tuşların renk adlarına göre dağılımı (yanan tuşlarda, 0..1).
// Hem ekrandaki renge hem klavye modelinin gösterdiği renge bakılır.

// led: null ekrandaki renk, 'A' / 'B' / 'C' o LED türünde klavyedeki görünüm.
const GORUNUM = [null, ...Object.keys(LEDLER)];
function dagilim(id, { led = null, sure = 14 } = {}) {
  const o = new Oynatici([katmanOlustur(id)]); const z = new Baglam(); const d = new DemoKaynak();
  const n = {}; let yanan = 0; let hepsi = 0;
  for (let t = 0; t < sure * 40; t++) {
    d.ilerle(z); z.ilerle(t / 40); const c = o.kare(z);
    if (t < 120 || t % 4) continue;
    for (const i of DOLU) {
      const ekran = [c[i * 3] * 255, c[i * 3 + 1] * 255, c[i * 3 + 2] * 255].map(Math.round); hepsi++;
      if (Math.max(...ekran) < 40) continue; // karanlık tuş
      const ad = renkAdi(led ? gorunen(firmware(duzeltme.duzelt(ekran)), led) : ekran);
      n[ad] = (n[ad] || 0) + 1; yanan++;
    }
  }
  return { pay: (...adlar) => adlar.reduce((t, a) => t + (n[a] || 0), 0) / yanan, yanan: yanan / hepsi, ozet: Object.entries(n).map(([k, v]) => `${k} %${Math.round((v / yanan) * 100)}`).join(', ') };
}

test('ateş ekranda da klavyede de çoğunlukla kırmızıdır; mavi ve beyaz hiç çıkmaz', () => {
  for (const led of GORUNUM) {
    const d = dagilim('ates', { led }); const yer = led ? `klavyede (LED ${led})` : 'ekranda';
    assert.ok(d.pay('kırmızı') >= 0.6, `${yer} kırmızı az: ${d.ozet}`);
    assert.ok(d.pay('sarı') <= 0.06, `${yer} sarı çok: ${d.ozet}`);
    assert.strictEqual(d.pay('beyaz', 'mavi', 'mor', 'yeşil'), 0, `${yer}: ${d.ozet}`);
    assert.ok(d.yanan > 0.55 && d.yanan < 0.97, `alevlerin arası karanlık kalmalı, yanan tuş payı ${d.yanan.toFixed(2)}`);
  }
});

test('kor, lav, patlama, mum ve ses ateşi kırmızı-turuncu kalır', () => {
  for (const id of ['kor', 'lav-lambasi', 'patlama', 'mum', 'ses-atesi']) {
    for (const led of GORUNUM) {
      const d = dagilim(id, { led });
      assert.ok(d.pay('kırmızı', 'turuncu') >= 0.9, `${id}, LED ${led}: ${d.ozet}`);
      assert.strictEqual(d.pay('beyaz', 'mavi', 'mor', 'yeşil'), 0, `${id}: ${d.ozet}`);
    }
  }
});

test('kutup ışıkları yeşil ağırlıklı ve görünür, duman nötr gridir', () => {
  for (const led of [null, 'B', 'C']) {
    const a = dagilim('aurora', { led, sure: 24 });
    assert.ok(a.pay('yeşil') >= 0.5 && a.pay('mor', 'mavi') >= 0.1, `kutup ışıkları: ${a.ozet}`);
    assert.ok(a.yanan > 0.5, `kutup ışıkları sönük, yanan tuş payı ${a.yanan.toFixed(2)}`);
    const s = dagilim('duman', { led });
    assert.ok(s.pay('beyaz') >= 0.95, `duman: ${s.ozet}`);
  }
});

test('üst üste binen ışık tonunu korur: iki turuncu sarı olmaz', () => {
  const turuncu = () => katmanOlustur('sabit', { renk: '#ff6a00' }, { karisim: 'ekle' });
  const z = new Baglam(); z.ilerle(0.025); const c = new Oynatici([turuncu(), turuncu(), turuncu()]).kare(z); const i = [...DOLU][0] * 3;
  assert.equal(renkAdi([c[i] * 255, c[i + 1] * 255, c[i + 2] * 255]), 'turuncu');
  assert.ok(Math.abs(c[i + 1] / c[i] - 106 / 255) < 0.01);
});

test('önceki sürümün varsayılan rengiyle kaydedilmiş ayar yeni renge geçer, kullanıcının seçtiği renk kalır', () => {
  const eski = { mum: { renk: '#ff8c1a' }, simsek: { bulut: '#0a0d1c' }, duman: { palet: 'ay' }, bulutlar: { gok: '#2f7bff' } };
  for (const [efekt, p] of Object.entries(eski)) {
    const [k] = Object.keys(p); const y = varsayilanYenile({ efekt, p: { ...varsayilanlar(efekt), ...p, hiz: 33 }, opaklik: 0.4 });
    assert.equal(y.p[k], varsayilanlar(efekt)[k], efekt); assert.notEqual(y.p[k], p[k], efekt); assert.equal(y.p.hiz, 33); assert.equal(y.opaklik, 0.4);
  }
  const secilen = { efekt: 'mum', p: { renk: '#00ff00' } }; assert.deepEqual(varsayilanYenile(secilen), secilen);
  for (const x of [null, undefined, 5, {}, { efekt: 'yok', p: {} }, { efekt: 'mum' }, { tur: 'ates', p: { hiz: 1 } }]) assert.deepEqual(varsayilanYenile(x), x);
});
