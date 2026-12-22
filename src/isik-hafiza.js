'use strict';
// Klavye renkleri yazıldığı gibi saklamaz (klavye-rengi.js); okunan renk
// olduğu gibi yeniden yazılırsa her turda koyulaşır ve kayar. Bu modül klavyeye
// yazılan değerleri hatırlar.
//
// Kayıt: { secilen, ham, okunan }
//   secilen  kullanıcının ekranda seçtiği renk; bilinmiyorsa null
//   ham      klavyeye yazılan değer (seçilenin renk düzeltmesinden geçmiş hâli)
//   okunan   yazdıktan sonra klavyeden geri okunan
const fs = require('fs');
const { yakin } = require('./klavye-rengi');

// Matriste tuşu, dolayısıyla ışığı olmayan hücreler hep 0 okunur.
const ISIKSIZ = new Set([42, 46, 63, 64, 65, 67, 68]);

// İki renk tablosu kanal başına en çok `pay` kadar farklıysa aynı sayılır.
function renkAyni(a, b, pay = 1) {
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((c, i) => ISIKSIZ.has(i) || yakin(c, b[i], pay));
}
const isikAyni = (a, b) => ['efekt', 'r', 'g', 'b', 'parlaklik'].every((x) => a[x] === b[x]);

// Eski sürümün kaydı: yazılan değer düzeltmesiz gönderilmişti.
const kayitDuzelt = (k) => (k && k.yazilan ? { secilen: null, ham: k.yazilan, okunan: k.okunan } : k && k.ham && k.okunan ? k : null);

class IsikHafiza {
  constructor(dosya) {
    this.dosya = dosya; this.kayit = { isik: null, renkler: null };
    try {
      const k = JSON.parse(fs.readFileSync(dosya, 'utf8'));
      this.kayit = { isik: kayitDuzelt(k.isik), renkler: kayitDuzelt(k.renkler) };
    } catch { /* ilk kullanım */ }
  }
  _yaz() { try { fs.writeFileSync(this.dosya, JSON.stringify(this.kayit)); } catch { /* hafıza olmadan da çalışır */ } }
  isikKaydet(kayit) { this.kayit.isik = kayit; this._yaz(); }
  renkKaydet(kayit) { this.kayit.renkler = kayit; this._yaz(); }
  // Klavyede şu an okunan değer bizim yazdığımızsa kaydı, değilse null.
  isikBul(okunan) { const k = this.kayit.isik; return k && isikAyni(k.okunan, okunan) ? k : null; }
  renkBul(okunan) { const k = this.kayit.renkler; return k && renkAyni(k.okunan, okunan) ? k : null; }
}

module.exports = { IsikHafiza, ISIKSIZ, renkAyni };
