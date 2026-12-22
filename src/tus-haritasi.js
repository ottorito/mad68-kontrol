'use strict';
// Windows tuş kancasının bildirdiği kodu klavyedeki fiziksel yere çevirir.
// Kanca, tuşu yeriyle değil klavye düzenindeki koduyla bildirir. ABD düzeninde
// ikisi aynıdır. Türkçe Q'da altı noktalama tuşunun kodu başka bir tuşun yerini
// gösterir; bu tuşlarda hangisine basıldığını klavyenin derinlik ölçümü söyler.

const P = require('./protokol');

const SIRA = [
  ['Escape', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'Minus', 'Equal', 'Backspace', 'Insert'],
  ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'BracketLeft', 'BracketRight', 'Backslash', 'Delete'],
  ['CapsLock', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Semicolon', 'Quote', null, 'Enter', 'PageUp'],
  ['Shift', null, 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'Comma', 'Period', 'Slash', 'ShiftRight', 'ArrowUp', 'PageDown'],
  ['Ctrl', 'Meta', 'Alt', null, null, null, 'Space', null, null, 'AltRight', 'MetaRight', 'CtrlRight', 'ArrowLeft', 'ArrowDown', 'ArrowRight'],
];
// Kancanın bildirdiği ad: Türkçe Q'da o kodu veren tuşun ABD düzenindeki adı
const TURKCE_Q = { Minus: 'Equal', Comma: 'Backslash', Slash: 'Comma', Backslash: 'Period', Period: 'Slash' };
const KODSUZ = 'Minus'; // Türkçe Q'da bu tuş (*) kancaya 0 koduyla gelir
const BASILI_MM = 0.08;

class TusBulucu {
  // K: uiohook-napi'nin UiohookKey tablosu. derinlik(i): i yerindeki tuşun anlık derinliği (mm).
  constructor(K, derinlik) {
    this.derinlik = derinlik;
    const yer = {};
    SIRA.forEach((satir, s) => satir.forEach((ad, c) => { if (ad) yer[ad] = P.indeks(s, c); }));
    this.abd = new Map(Object.entries(yer).map(([ad, i]) => [K[ad], i]));
    this.abd.set(K.Backquote, yer.Escape); // aynı tuş, Fn ile
    this.turkce = new Map(Object.entries(TURKCE_Q).map(([kod, ad]) => [K[kod], yer[ad]]));
    this.turkce.set(0, yer[KODSUZ]);
    this.basili = new Map(); // kod: basılırken bulunan yer. Bırakınca derinlik sıfır olduğu için saklanır.
  }
  bas(kod) {
    if (this.basili.has(kod)) return this.basili.get(kod); // basılı tutma tekrarı
    let i = this.abd.get(kod);
    const j = this.turkce.get(kod);
    if (j !== undefined) {
      const d = this.derinlik(j);
      if (d > BASILI_MM && (i === undefined || d > this.derinlik(i))) i = j;
    }
    if (i !== undefined) this.basili.set(kod, i);
    return i;
  }
  birak(kod) {
    const i = this.basili.has(kod) ? this.basili.get(kod) : this.abd.get(kod);
    this.basili.delete(kod);
    return i;
  }
}

module.exports = { TusBulucu };
