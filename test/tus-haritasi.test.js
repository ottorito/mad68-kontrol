'use strict';
// Tuş kancasının bildirdiği kodun klavyedeki fiziksel yere çevrilmesi.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { UiohookKey: K } = require('uiohook-napi');
const P = require('../src/protokol');
const { TusBulucu } = require('../src/tus-haritasi');

const YER = { Escape: [0, 0], 5: [0, 5], Minus: [0, 11], Equal: [0, 12], Backspace: [0, 13], Insert: [0, 14], Q: [1, 1], Backslash: [1, 13], Delete: [1, 14], A: [2, 1], Enter: [2, 13], PageUp: [2, 14], Shift: [3, 0], Z: [3, 2], Comma: [3, 9], Period: [3, 10], Slash: [3, 11], ShiftRight: [3, 12], ArrowUp: [3, 13], PageDown: [3, 14], Ctrl: [4, 0], Meta: [4, 1], Alt: [4, 2], Space: [4, 6], AltRight: [4, 9], CtrlRight: [4, 11], ArrowLeft: [4, 12], ArrowDown: [4, 13], ArrowRight: [4, 14] };
const yer = (ad) => P.indeks(...YER[ad]);
// basili: o an fiziksel olarak basılı tuşların derinliği (mm)
const kur = (basili = {}) => { const istek = []; return { istek, b: new TusBulucu(K, (i) => { istek.push(i); return basili[i] || 0; }) }; };

test('ABD düzeninde her tuş kendi yerine düşer', () => {
  const kodlar = [...kur().b.abd.keys()]; assert.ok(!kodlar.includes(undefined)); assert.equal(new Set(kur().b.abd.values()).size, 68);
  for (const ad of Object.keys(YER)) { const { b } = kur({ [yer(ad)]: 1.4 }); assert.equal(b.bas(K[ad]), yer(ad), ad); assert.equal(b.birak(K[ad]), yer(ad), ad); }
});

test('Türkçe Q düzeninde kodu değişen altı tuş, derinliğe bakılarak doğru yere düşer', () => {
  // Windows Türkçe Q'da bu fiziksel tuşların kancaya verdiği kodlar (MapVirtualKeyEx ile ölçüldü)
  const kod = { Minus: 0, Equal: K.Minus, Backslash: K.Comma, Comma: K.Slash, Period: K.Backslash, Slash: K.Period };
  for (const [ad, k] of Object.entries(kod)) {
    const basili = { [yer(ad)]: 0.6 }; const { b } = kur(basili); assert.equal(b.bas(k), yer(ad), ad);
    basili[yer(ad)] = 0; assert.equal(b.birak(k), yer(ad), ad + ' bırakma'); // bırakınca derinlik sıfırdır
  }
});

test('derinlik okunamazsa ya da başka bir klavyede yazılıyorsa ABD yeri kullanılır', () => {
  const { b } = kur(); assert.equal(b.bas(K.Comma), yer('Comma')); assert.equal(b.bas(0), undefined); assert.equal(b.birak(0), undefined);
});

test('yalnız belirsiz tuşlarda klavyeye sorulur, basılı tutarken yeniden sorulmaz', () => {
  const { b, istek } = kur({ [yer('Comma')]: 1 });
  for (const ad of ['A', 'Space', 'Shift', 'Enter']) b.bas(K[ad]);
  assert.equal(istek.length, 0); b.bas(K.Comma); const n = istek.length; assert.ok(n > 0); b.bas(K.Comma); b.bas(K.Comma); assert.equal(istek.length, n);
});

test('klavyede olmayan tuş yok sayılır', () => { const { b } = kur(); for (const ad of ['F5', 'Numpad3', 'Home']) { assert.equal(b.bas(K[ad]), undefined); assert.equal(b.birak(K[ad]), undefined); } });
