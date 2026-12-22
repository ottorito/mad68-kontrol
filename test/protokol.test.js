'use strict';
const test = require('node:test');
const assert = require('node:assert');
const P = require('../src/protokol');

test('tehlikeli komutlar izin listesinde yok', () => {
  for (const k of [0x06, 0x09, 0x0a, 0x0b, 0x10]) assert.strictEqual(P.raporIzinliMi(Uint8Array.from([k])), false, k.toString(16));
  for (const alt of [0x08, 0x15, 0x18, 0x19, 0x98, 0x01, 0x02, 0x0f]) {
    assert.strictEqual(P.raporIzinliMi(Uint8Array.from([0x03, 0x96, alt])), false, 'yaz ' + alt.toString(16));
  }
  assert.strictEqual(P.raporIzinliMi(Uint8Array.from([0xfe, 0x0d, 0x02])), false, 'mod-tap yazma kapalı');
  assert.throws(() => P.rapor([0x0b]));
});

test('belgelenmiş okuma/yazma komutlarına izin var', () => {
  assert.ok(P.raporIzinliMi(Uint8Array.from([0x01])));
  assert.ok(P.raporIzinliMi(Uint8Array.from([0x02, 0x96, 0x0d])));
  assert.ok(P.raporIzinliMi(Uint8Array.from([0x03, 0x96, 0x0e])));
  assert.ok(P.raporIzinliMi(Uint8Array.from([0x07, 0x42])));
});

test('toplu yazma paket düzeni', () => {
  const r = P.topluYazma(P.ALT.TOPLU_TETIK, 11, 2, P.FLASH.NORMAL, [0, 120, 1, 44]);
  assert.deepStrictEqual(Array.from(r.slice(0, 13)), [3, 0x96, 0x0d, 0, 0, 0, 11, 2, 0, 0, 120, 1, 44]);
  assert.deepStrictEqual(P.flashSirasi(7), [1, 0, 0, 0, 0, 0, 2]);
  assert.deepStrictEqual(P.flashSirasi(1), [3]);
});

test('ışık paketi ve parlaklık sınırı', () => {
  const r = P.isikYazma({ efekt: 6, hiz: 128, r: 1, g: 2, b: 3, parlaklik: 255 });
  assert.deepStrictEqual(Array.from(r.slice(0, 9)), [7, 0x41, 6, 0, 128, 1, 2, 3, 210]);
});

test('makro kodlama gidiş-dönüş', () => {
  const adimlar = [
    { tur: 'metin', metin: 'gg wp' },
    { tur: 'bekle', ms: 1234 },
    { tur: 'bas', kod: 0xe0 },
    { tur: 'dokun', kod: 0x06 },
    { tur: 'birak', kod: 0xe0 },
    { tur: 'dokun', kod: 0x5220 },
  ];
  const b = P.makroKodla(adimlar);
  assert.deepStrictEqual(P.makroCoz(Uint8Array.from(b)), adimlar);
  assert.deepStrictEqual(P.gecikmeKodla(0), [1, 1]);
  assert.strictEqual(P.gecikmeCoz(...P.gecikmeKodla(65000)), 65000);
  assert.ok(!b.includes(0), 'makro içinde NUL olmamalı');
});

test('makro tamponu böl/birleştir diğer yuvaları korur', () => {
  const t = P.makroTamponBirlestir([[97], [], [98, 99]], 16, []);
  const { makrolar, kuyruk } = P.makroTamponBol(t, 3);
  assert.deepStrictEqual(makrolar, [[97], [], [98, 99]]);
  const yeni = P.makroTamponBirlestir([[97], [100], [98, 99]], 16, kuyruk);
  assert.deepStrictEqual(Array.from(yeni.slice(0, 7)), [97, 0, 100, 0, 98, 99, 0]);
  assert.throws(() => P.makroTamponBirlestir([[1, 2, 3, 4]], 3));
});

test('gelişmiş tuş paket düzeni', () => {
  const r = P.gelismisYazma({ no: 0, mod: 2, kimlik: 0, rsMesafe: 50, gapc: 0, rt: 1, tus1: [1, 1], tus2: [1, 3], katman: 0 });
  assert.deepStrictEqual(Array.from(r.slice(0, 17)), [3, 0x96, 0x20, 0, 0, 3, 0, 2, 0, 0, 50, 0, 1, 1, 1, 1, 3]);
  const g = P.gelismisCoz(Uint8Array.from([2, 0x96, 0x20, 0, 0, 1, 0, 2, 0, 0, 0x32, 0, 1, 1, 1, 1, 3, 0]));
  assert.deepStrictEqual(g.tus1, [1, 1]); assert.deepStrictEqual(g.tus2, [1, 3]); assert.strictEqual(g.mod, 2);
});
