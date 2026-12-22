'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { CIE, PAY, beklenen, tersRenk, yazilacak, yakin } = require('../src/klavye-rengi');

test('CIE tablosu klavyede ölçülen değerlerle birebir aynıdır', () => {
  for (const [yaz, oku] of [[17, 2], [34, 5], [52, 8], [69, 14], [86, 21], [103, 30], [121, 42], [138, 57], [155, 74], [172, 95], [190, 122], [207, 150], [210, 156], [241, 221], [255, 255]]) {
    assert.strictEqual(CIE[yaz], oku, `yazılan ${yaz}`);
  }
});

test('beklenen okuma klavyede ölçülenle birebir aynıdır', () => {
  // [yazılan, parlaklık (genel ışık) ya da yok (tuş rengi), klavyeden okunan]
  for (const [yaz, parlaklik, oku] of [
    [[255, 0, 0], 210, [156, 0, 0]], [[61, 75, 255], 210, [37, 43, 156]], [[255, 42, 85], 210, [156, 25, 47]], [[100, 200, 50], 210, [78, 156, 39]],
    [[61, 75, 255], 120, [9, 11, 41]], [[255, 42, 85], 120, [41, 6, 12]], [[100, 200, 50], 120, [20, 41, 10]], [[100, 200, 50], 40, [3, 6, 1]], [[40, 40, 40], 40, [6, 6, 6]],
    [[255, 128, 0], undefined, [255, 126, 0]], [[128, 64, 200], undefined, [90, 44, 138]], [[0, 0, 255], undefined, [6, 0, 255]], [[10, 20, 30], undefined, [1, 2, 4]],
    [[61, 75, 255], undefined, [60, 70, 255]], [[255, 42, 85], undefined, [255, 41, 77]],
  ]) assert.deepStrictEqual(beklenen(yaz, parlaklik), oku, `${yaz} @${parlaklik}`);
  // farklı bir renk doğrulamadan geçmemeli
  assert.ok(!yakin(beklenen([255, 0, 0], 210), [37, 43, 156], PAY));
});

test('ters eğri, geri yazılınca aynı okumayı verir', () => {
  for (const c of [[90, 44, 138], [74, 74, 74], [156, 0, 0], [255, 41, 77], [8, 2, 0], [0, 0, 0]]) {
    const tekrar = beklenen(tersRenk(c));
    assert.ok(yakin(tekrar, c, 1), `${c} -> ${tekrar}`);
  }
  // ters çevrilmeden yazılsaydı renk belirgin kararırdı
  assert.ok(beklenen([90, 44, 138])[2] < 70);
});

// Başka bir programın yazdığı rengin yazma değeri bilinmez. Canlı efekt durunca
// aynı renge dönülebilmeli; küçük bir kayma bile her aç-kapada birikir.
test('tanınmayan renk okunup geri yazılınca yerinde kalır', () => {
  const kotu = [];
  for (const parlaklik of [undefined, 210, 60]) {
    for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15) {
      const ilk = beklenen([r, g, b], parlaklik); let c = ilk;
      for (let n = 0; n < 3; n++) c = beklenen(tersRenk(c, parlaklik), parlaklik);
      if (!yakin(c, ilk, 1)) kotu.push(`${[r, g, b]} @${parlaklik}: ${ilk} -> ${c}`);
    }
  }
  assert.strictEqual(kotu.length, 0, `${kotu.length} renk kaydı, örnek: ${kotu.slice(0, 3).join(' | ')}`);
});

// Yuvarlama hesaba katılmazsa ara kanallar hep aşağı kesilir: koyu gri yeşile kayar.
test('istenen ışığa klavyenin verebildiği kadar yaklaşılır', () => {
  let toplam = 0; let say = 0; let enBuyuk = 0;
  for (const top of [17, 40, 60, 90, 130, 190, 255]) {
    const V = CIE[top];
    for (let x = 0; x <= 10; x++) for (let y = 0; y <= 10; y++) for (const u of [0, 1, 2]) {
      const hedef = [0, 0, 0]; hedef[u] = V; hedef[(u + 1) % 3] = (V * x) / 10; hedef[(u + 2) % 3] = (V * y) / 10;
      const c = yazilacak(hedef, top); const o = beklenen(c);
      assert.ok(c.every((v) => Number.isInteger(v) && v >= 0 && v <= top) && Math.max(...c) === top, `${hedef} için ${c}`);
      for (const j of [(u + 1) % 3, (u + 2) % 3]) { toplam += o[j] - hedef[j]; say++; enBuyuk = Math.max(enBuyuk, Math.abs(o[j] - hedef[j]) - V * 0.018); }
    }
  }
  assert.ok(Math.abs(toplam / say) < 0.35, `ışık tek yana kayıyor: ortalama ${(toplam / say).toFixed(2)}`);
  assert.ok(enBuyuk <= 1.2, `en büyük sapma ${enBuyuk.toFixed(2)}`);
});

test('saf renkler saf kalır, gri gri kalır', () => {
  assert.deepStrictEqual(yazilacak([255, 0, 0], 255), [255, 0, 0]);
  // firmware saf maviye kırmızı karıştırır (0,0,255 -> 6,0,255); buna göre yazılır
  for (const top of [40, 61, 130, 255]) assert.deepStrictEqual(beklenen(yazilacak([0, 0, CIE[top]], top)), [0, 0, CIE[top]]);
  assert.deepStrictEqual(yazilacak([6, 6, 6], 40), [40, 40, 40]);
  assert.deepStrictEqual(yazilacak([0, 0, 0], 0), [0, 0, 0]);
});
