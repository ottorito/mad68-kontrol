'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { IsikHafiza, renkAyni } = require('../src/isik-hafiza');
const { beklenen } = require('../src/klavye-rengi');

const klavyede = (c) => beklenen(c);
const klasorler = [];
const gecici = () => {
  const k = fs.mkdtempSync(path.join(os.tmpdir(), 'mad68-')); klasorler.push(k);
  return path.join(k, 'isik-asil.json');
};
test.after(() => { for (const k of klasorler) fs.rmSync(k, { recursive: true, force: true }); });

test('tuşu olmayan hücreler karşılaştırmaya girmez', () => {
  const a = Array.from({ length: 75 }, () => [200, 10, 10]); const b = a.map((c) => [...c]);
  b[65] = [0, 0, 0]; assert.ok(renkAyni(a, b));
  b[0] = [0, 0, 0]; assert.ok(!renkAyni(a, b));
});

test('seçilen ve yazılan renkler hatırlanır, diskten geri gelir', () => {
  const dosya = gecici(); const h = new IsikHafiza(dosya);
  const secilen = Array.from({ length: 75 }, (_, i) => [i * 3, 255 - i, (i * 7) % 256]); const ham = secilen.map((c) => [c[0], c[1] >> 1, c[2]]); const okunan = ham.map(klavyede);
  const isik = { efekt: 2, hiz: 26, r: 36, g: 43, b: 156, parlaklik: 210 };
  h.renkKaydet({ secilen, ham, okunan }); h.isikKaydet({ secilen: [61, 75, 255], ham: [51, 70, 255], okunan: isik });
  const h2 = new IsikHafiza(dosya);
  assert.deepStrictEqual(h2.renkBul(okunan), { secilen, ham, okunan });
  assert.deepStrictEqual(h2.isikBul({ ...isik, hiz: 90 }).secilen, [61, 75, 255]); // hız rengi etkilemez
  assert.strictEqual(h2.isikBul({ ...isik, parlaklik: 100 }), null);
});

test('başkasının yazdığı renkler tanınmaz', () => {
  const h = new IsikHafiza(gecici());
  const okunan = Array.from({ length: 75 }, () => [90, 44, 138]);
  assert.strictEqual(h.renkBul(okunan), null);
  h.renkKaydet({ secilen: null, ham: okunan.map(() => [10, 20, 30]), okunan: okunan.map(() => [1, 2, 4]) });
  assert.strictEqual(h.renkBul(okunan), null);
});

test('eski sürümün kaydı yazılan ham değer olarak okunur', () => {
  const dosya = gecici(); const okunan = { efekt: 2, hiz: 26, r: 156, g: 0, b: 0, parlaklik: 210 };
  fs.writeFileSync(dosya, JSON.stringify({ isik: { yazilan: [255, 0, 0], okunan }, renkler: null }));
  assert.deepStrictEqual(new IsikHafiza(dosya).isikBul(okunan), { secilen: null, ham: [255, 0, 0], okunan });
  fs.writeFileSync(dosya, JSON.stringify({ isik: { okunan }, renkler: 5 }));
  assert.strictEqual(new IsikHafiza(dosya).isikBul(okunan), null);
});
