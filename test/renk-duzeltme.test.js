'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { RenkDuzeltme } = require('../src/renk-duzeltme');
const { firmware, gorunen, ton, tonFarki, renkAdi, LEDLER } = require('./klavye-modeli');

const rgb = (h) => [1, 3, 5].map((j) => parseInt(h.slice(j, j + 2), 16));
const klavyede = (d, c, tur) => gorunen(firmware(d.duzelt(c)), tur);

test('turuncu ve kızıl klavyede sarıya kaymaz', () => {
  const d = new RenkDuzeltme();
  for (const tur of Object.keys(LEDLER)) {
    assert.strictEqual(renkAdi(klavyede(d, rgb('#ff3000'), tur)), 'kırmızı', `kızıl, LED ${tur}: ${klavyede(d, rgb('#ff3000'), tur).map(Math.round)}`);
    assert.strictEqual(renkAdi(klavyede(d, rgb('#ff6a00'), tur)), 'turuncu', `turuncu, LED ${tur}: ${klavyede(d, rgb('#ff6a00'), tur).map(Math.round)}`);
  }
});

test('beyaz klavyede mavileşmez', () => {
  const d = new RenkDuzeltme();
  for (const tur of Object.keys(LEDLER)) {
    const g = klavyede(d, [255, 255, 255], tur);
    assert.ok(ton(g).s < 0.2, `beyaz, LED ${tur}: ${g.map(Math.round)}`);
  }
});

test('renk tonları klavyede ekrandakine yakın kalır', () => {
  const d = new RenkDuzeltme();
  for (const h of ['#ff2400', '#ff8c1a', '#ffb000', '#ffd400', '#c6ff00', '#3dff7a', '#00ff00', '#00ffc8', '#0096ff', '#3d4bff', '#7b2ff7', '#b967ff', '#ff3dd2', '#ff2a55']) {
    const fark = Object.keys(LEDLER).map((tur) => tonFarki(klavyede(d, rgb(h), tur), rgb(h)));
    const ort = fark.reduce((a, b) => a + b) / fark.length;
    assert.ok(ort < 20, `${h}: ortalama ton farkı ${ort.toFixed(1)} derece (${fark.map((x) => x.toFixed(0))})`);
  }
});

test('parlaklık korunur; saf kırmızı ve mavi saf kalır, mavisiz renge mavi karışmaz', () => {
  const d = new RenkDuzeltme();
  for (const c of [[0, 0, 0], [255, 0, 0], [1, 0, 0]]) assert.deepStrictEqual(d.duzelt(c), c);
  for (const m of [255, 120, 40]) assert.deepStrictEqual(firmware(d.duzelt([0, 0, m])).slice(0, 2), [0, 0], `mavi ${m}: LED'lere ${firmware(d.duzelt([0, 0, m]))} gidiyor`);
  for (const c of [[255, 60, 0], [200, 120, 0], [90, 200, 0], [40, 9, 0]]) { assert.strictEqual(d.duzelt(c)[2], 0); assert.strictEqual(firmware(d.duzelt(c))[2], 0); }
  for (const c of [[255, 255, 255], [200, 120, 40], [12, 40, 90], [3, 2, 1]]) assert.strictEqual(Math.max(...d.duzelt(c)), Math.max(...c));
});

test('geri çevirme seçilen rengi verir', () => {
  const d = new RenkDuzeltme();
  for (const ayar of [{}, { sicaklik: 0.6, ton: -0.4 }, { sicaklik: -1, ton: 1 }]) {
    d.ayarla(ayar);
    for (const h of ['#ff6a00', '#ffffff', '#3d4bff', '#b967ff', '#8a6100', '#00ffc8']) {
      const t = d.geri(d.duzelt(rgb(h)));
      // koyu kanallarda 8 bitlik yuvarlama birkaç adım oynatır; ışık farkına bakılır
      assert.ok(t.every((v, j) => Math.abs((v / 255) ** 2.2 - (rgb(h)[j] / 255) ** 2.2) <= 0.025), `${h} -> ${d.duzelt(rgb(h))} -> ${t}`);
    }
  }
});

test('kare çevirisi tek tek çeviriyle aynıdır ve girdiyi bozmaz', () => {
  const d = new RenkDuzeltme(); d.ayarla({ sicaklik: 0.3 });
  const kare = Uint8Array.from({ length: 225 }, (_, i) => (i * 37) % 256); const asil = Uint8Array.from(kare);
  const c = d.kare(kare);
  assert.deepStrictEqual(kare, asil);
  for (let i = 0; i < 225; i += 3) assert.deepStrictEqual([...c.subarray(i, i + 3)], d.duzelt([...kare.subarray(i, i + 3)]));
});

test('ince ayar doğru yöne çalışır, kapatınca renk aynen gider', () => {
  const d = new RenkDuzeltme(); const orta = d.duzelt([255, 255, 255]);
  d.ayarla({ sicaklik: 1 }); assert.ok(d.duzelt([255, 255, 255])[2] < orta[2], 'sıcak: mavi azalır');
  d.ayarla({ sicaklik: -1 }); assert.ok(d.duzelt([255, 255, 255])[2] > orta[2], 'soğuk: mavi artar');
  d.ayarla({ sicaklik: 0, ton: 1 }); const y = d.duzelt([255, 255, 255]); assert.ok(y[1] > y[0], 'yeşil: yeşil öne geçer');
  d.ayarla({ ton: -1 }); const p = d.duzelt([255, 255, 255]); assert.ok(p[1] < p[0], 'pembe: yeşil azalır');
  d.ayarla({ acik: false }); assert.deepStrictEqual(d.duzelt([255, 106, 40]), [255, 106, 40]); assert.deepStrictEqual(d.geri([255, 106, 40]), [255, 106, 40]);
});

test('ayar diske yazılır; bozuk ya da sınır dışı değerler düzeltilir', () => {
  const k = fs.mkdtempSync(path.join(os.tmpdir(), 'mad68-renk-')); const dosya = path.join(k, 'renk-ayari.json');
  try {
    new RenkDuzeltme(dosya).ayarla({ sicaklik: 0.25, ton: -0.5 });
    assert.deepStrictEqual(new RenkDuzeltme(dosya).ayar, { acik: true, sicaklik: 0.25, ton: -0.5 });
    assert.deepStrictEqual(new RenkDuzeltme(dosya).ayarla({ sicaklik: 9, ton: 'x', acik: 0 }), { acik: false, sicaklik: 1, ton: -0.5 });
    fs.writeFileSync(dosya, '{bozuk'); assert.deepStrictEqual(new RenkDuzeltme(dosya).ayar, { acik: true, sicaklik: 0, ton: 0 });
  } finally { fs.rmSync(k, { recursive: true, force: true }); }
});

test('koyu tonlar da istenen ışığı verir', () => {
  const d = new RenkDuzeltme(); let toplam = 0; let say = 0;
  for (const top of [25, 40, 60, 90, 130]) {
    for (const [r, g, b] of [[1, 1, 1], [1, 0.9, 0.7], [0.5, 0.7, 1], [1, 0.4, 0.1], [0.3, 1, 0.5], [0.8, 0.3, 1]]) {
      const c = [r, g, b].map((v) => Math.round(v * top)); const acik = c.map((v) => Math.round((v * 255) / top));
      const oran = gorunen(firmware(d.duzelt(acik)), 'B'); const koyu = gorunen(firmware(d.duzelt(c)), 'B');
      toplam += Math.abs(oran[0] - koyu[0]) + Math.abs(oran[1] - koyu[1]) + Math.abs(oran[2] - koyu[2]); say += 3;
    }
  }
  assert.ok(toplam / say < 10, `koyulaşınca renk ortalama ${(toplam / say).toFixed(1)} birim kayıyor`);
});
