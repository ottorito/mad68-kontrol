'use strict';
// MADLIONS MAD68 HE (VID 0x373B, PID 0x1058) yapılandırma protokolü.
//
// Klavye QMK/VIA "raw HID" kanalını (usage page 0xFF60, usage 0x61) 32 baytlık
// raporlarla konuşur. Hall Effect özellikleri, 0x96 "özel kanal" üzerinden
// taşınır. Paket düzenleri, bu kart (protokol sürümü 9) üzerinde donanımla
// doğrulanmış açık kaynak çalışmalardan alınmıştır:
//   - github.com/NasirA1991/madlions-control (docs/PROTOCOL.md)
//   - github.com/acciaw/OpenMAD
// Bu dosyada yalnızca saf (donanıma dokunmayan) yardımcılar bulunur; böylece
// testlerle doğrulanabilir.

const VID = 0x373b;
const PID = 0x1058;
const USAGE_PAGE = 0xff60;
const USAGE = 0x61;
const RAPOR = 32;
const DOGRULANMIS_PROTOKOL = 9;

const SATIR = 5;
const SUTUN = 15;
const TOPLAM_TUS = SATIR * SUTUN; // 75 matris hücresi (68'i dolu)
const KATMAN = 4;
const KEYMAP_BOYUT = KATMAN * SATIR * SUTUN * 2; // 600 bayt

const KOMUT = {
  PROTOKOL_SURUMU: 0x01,
  DEGER_OKU: 0x02,
  DEGER_YAZ: 0x03,
  TUS_KODU_OKU: 0x04,
  TUS_KODU_YAZ: 0x05,
  ISIK_YAZ: 0x07,
  ISIK_OKU: 0x08,
  MAKRO_SAYISI: 0x0c,
  MAKRO_BOYUTU: 0x0d,
  MAKRO_OKU: 0x0e,
  MAKRO_YAZ: 0x0f,
  KATMAN_SAYISI: 0x11,
  KEYMAP_OKU: 0x12,
  KEYMAP_YAZ: 0x13,
  VIAL: 0xfe,
};

const KANAL = 0x96;

const ALT = {
  TEK_TETIK: 0x03,
  TEK_RT: 0x07,
  TEK_ADC: 0x09,
  TEK_YOL: 0x0a,
  OLU_BOLGE: 0x0b,
  TOPLU_TETIK: 0x0d,
  TOPLU_RT: 0x0e,
  DKS: 0x0f,
  OZELLIK: 0x11,
  ISIK_KAYDET: 0x12,
  ADC_TAMPON: 0x16,
  YOL_TAMPON: 0x17,
  DIP_OPTIMIZE: 0x1d,
  OYUN_MODU: 0x1e,
  KALIBRASYON_DURUMU: 0x1f,
  GELISMIS_TUS: 0x20,
};

const ISIK = { GENEL: 0x41, TUS_RENGI_YAZ: 0x42, TUS_RENGI_OKU: 0x45 };

// Flash işlemi (toplu yazmalarda 8. bayt). Üreticinin web aracı kalıcı
// kayıtta ilk pakette SİL, aradakilerde NORMAL, sonda YAZ gönderir.
const FLASH = { NORMAL: 0x00, SIL: 0x01, YAZ: 0x02, SIL_VE_YAZ: 0x03 };

// ---------------------------------------------------------------------------
// GÜVENLİK: izin listesi. Burada olmayan hiçbir rapor klavyeye gönderilmez.
// Fabrika sıfırlama (0x06, 0x0A, 0x10), bootloader (0x0B), kalibrasyon
// (0x96/0x08, 0x18, 0x19), tümünü sıfırla (0x96/0x15) ve firmware yazma
// (0x96/0x98) bilinçli olarak listede YOK.
const IZINLI_OKUMA_ALT = new Set([
  ALT.TEK_ADC, ALT.TEK_YOL, ALT.OLU_BOLGE, ALT.TOPLU_TETIK, ALT.TOPLU_RT, ALT.DKS,
  ALT.OZELLIK, ALT.ADC_TAMPON, ALT.YOL_TAMPON, ALT.DIP_OPTIMIZE, ALT.OYUN_MODU,
  ALT.KALIBRASYON_DURUMU, ALT.GELISMIS_TUS,
]);
const IZINLI_YAZMA_ALT = new Set([
  ALT.TEK_TETIK, ALT.TEK_RT, ALT.OLU_BOLGE, ALT.TOPLU_TETIK, ALT.TOPLU_RT,
  ALT.OZELLIK, ALT.ISIK_KAYDET, ALT.DIP_OPTIMIZE, ALT.OYUN_MODU, ALT.GELISMIS_TUS,
]);

function raporIzinliMi(r) {
  const k = r[0];
  switch (k) {
    case KOMUT.PROTOKOL_SURUMU:
    case KOMUT.MAKRO_SAYISI:
    case KOMUT.MAKRO_BOYUTU:
    case KOMUT.KATMAN_SAYISI:
    case KOMUT.TUS_KODU_OKU:
    case KOMUT.KEYMAP_OKU:
    case KOMUT.MAKRO_OKU:
    case KOMUT.TUS_KODU_YAZ:
    case KOMUT.MAKRO_YAZ:
      return true;
    case KOMUT.DEGER_OKU:
      if (r[1] === 0x04) return true; // VIA: firmware sürümü (salt okuma)
      return r[1] === KANAL && IZINLI_OKUMA_ALT.has(r[2]);
    case KOMUT.DEGER_YAZ:
      return r[1] === KANAL && IZINLI_YAZMA_ALT.has(r[2]);
    case KOMUT.ISIK_OKU:
      return r[1] === ISIK.GENEL || r[1] === ISIK.TUS_RENGI_OKU;
    case KOMUT.ISIK_YAZ:
      return r[1] === ISIK.GENEL || r[1] === ISIK.TUS_RENGI_YAZ;
    case KOMUT.VIAL:
      return r[1] === 0x0d && r[2] === 0x01; // Mod-Tap yuvası OKUMA (yazma kapalı)
    default:
      return false;
  }
}

function rapor(baytlar) {
  if (baytlar.length > RAPOR) throw new Error('Rapor 32 baytı aşamaz');
  const r = new Uint8Array(RAPOR);
  r.set(baytlar);
  if (!raporIzinliMi(r)) {
    throw new Error(`Güvenlik: izin listesinde olmayan komut engellendi (${hex(r.slice(0, 3))})`);
  }
  return r;
}

function hex(b) {
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(' ');
}

// ---------------------------------------------------------------------------
// Ölçüler

const YOL_MIN = 0.1;
const YOL_MAX = 3.4;
const mmHam = (mm) => Math.max(0, Math.min(0xffff, Math.round(mm * 100)));
const hamMm = (h) => Math.round(h) / 100;
const yolSinirla = (mm) => Math.max(YOL_MIN, Math.min(YOL_MAX, Math.round(mm * 100) / 100));
const u16 = (v) => [(v >> 8) & 0xff, v & 0xff];
const oku16 = (b, i) => (b[i] << 8) | b[i + 1];

const indeks = (satir, sutun) => satir * SUTUN + sutun;
const konum = (i) => [Math.floor(i / SUTUN), i % SUTUN];

// Toplu okuma: [02 96 ALT 00 00 OFF_HI OFF_LO ADET]
function topluOkuma(alt, ofset, adet) {
  return rapor([KOMUT.DEGER_OKU, KANAL, alt, 0, 0, ...u16(ofset), adet]);
}
// Toplu yazma: [03 96 ALT 00 00 OFF_HI OFF_LO ADET FLASH VERI...]
function topluYazma(alt, ofset, adet, flash, veri) {
  return rapor([KOMUT.DEGER_YAZ, KANAL, alt, 0, 0, ...u16(ofset), adet, flash, ...veri]);
}

// Kalıcı kayıt için paket başına flash işlemleri (üretici aracıyla aynı sıra).
function flashSirasi(paketSayisi) {
  if (paketSayisi === 1) return [FLASH.SIL_VE_YAZ];
  return [FLASH.SIL, ...Array(paketSayisi - 2).fill(FLASH.NORMAL), FLASH.YAZ];
}

// ---------------------------------------------------------------------------
// Aydınlatma

const PARLAKLIK_MAX = 210; // 210 üstü firmware tarafından sessizce yok sayılır

// Klavyenin kendi (donanım) efektleri. Numara = firmware efekt kimliği.
const EFEKTLER = [
  { no: 0, ad: 'Kapalı', renk: false, hareket: false, tarif: 'Tüm ışıklar söner.' },
  { no: 1, ad: 'Özel (tuş başına)', renk: false, hareket: false, tarif: 'Her tuş, tuş başına renk tablosundaki rengini gösterir.' },
  { no: 2, ad: 'Sabit renk', renk: true, hareket: false, tarif: 'Tüm klavye tek renk.' },
  { no: 3, ad: 'Odak', renk: true, hareket: false, tarif: 'Seçilen renkte, bazı tuş gruplarını öne çıkaran sabit desen.' },
  { no: 4, ad: 'Dikey gökkuşağı', renk: true, hareket: false, tarif: 'Sabit gökkuşağı, renkler sütunlar boyunca değişir.' },
  { no: 5, ad: 'Yatay gökkuşağı', renk: true, hareket: false, tarif: 'Sabit gökkuşağı, renkler satırlar boyunca değişir.' },
  { no: 6, ad: 'Nefes', renk: true, hareket: true, tarif: 'Seçilen renk yavaşça yanıp söner.' },
  { no: 7, ad: 'Şerit 1', renk: true, hareket: true, tarif: 'Klavye boyunca kayan ışık şeridi.' },
  { no: 8, ad: 'Şerit 2', renk: true, hareket: true, tarif: 'Kayan şeridin ikinci deseni.' },
  { no: 9, ad: 'Dönen kuşak 1', renk: true, hareket: true, tarif: 'Merkez etrafında dönen ışık kuşağı.' },
  { no: 11, ad: 'Dönen kuşak 2', renk: true, hareket: true, tarif: 'Dönen kuşağın ikinci deseni.' },
  { no: 13, ad: 'Renk döngüsü', renk: false, hareket: true, tarif: 'Tüm klavye birlikte bütün renklerde dolaşır.' },
  { no: 19, ad: 'Renk girdabı 1', renk: false, hareket: true, tarif: 'Gökkuşağı merkezden dönerek akar.' },
  { no: 23, ad: 'Renk girdabı 2', renk: false, hareket: true, tarif: 'Girdabın ikinci deseni.' },
  { no: 25, ad: 'Yılbaşı', renk: false, hareket: false, tarif: 'Kırmızı-yeşil bayram deseni.' },
  { no: 26, ad: 'Renkli nefes', renk: true, hareket: true, tarif: 'Her nefeste renk değişir.' },
  { no: 28, ad: 'Süzülen renkler', renk: true, hareket: true, tarif: 'Renkler klavye üzerinde süzülür.' },
  { no: 30, ad: 'Dijital yağmur', renk: false, hareket: false, tarif: 'Yukarıdan aşağı akan yeşil karakter yağmuru.' },
  { no: 31, ad: 'Yanarak açılma', renk: true, hareket: true, tarif: 'Tuşlar sırayla yanarak dolar.' },
  { no: 36, ad: 'Haç', renk: true, hareket: true, tarif: 'Basılan tuştan satır ve sütun boyunca yayılan ışık (tepkili).' },
  { no: 39, ad: 'Parmak ucu gökkuşağı', renk: false, hareket: true, tarif: 'Bastığın tuş gökkuşağı rengiyle yanar (tepkili).' },
];

// Genel ışık: [07 41 EFEKT 00 HIZ R G B PARLAKLIK]
function isikYazma({ efekt, hiz, r, g, b, parlaklik }) {
  return rapor([
    KOMUT.ISIK_YAZ, ISIK.GENEL, efekt & 0xff, 0, Math.max(1, Math.min(255, hiz)) & 0xff,
    r & 0xff, g & 0xff, b & 0xff, Math.max(0, Math.min(PARLAKLIK_MAX, parlaklik)),
  ]);
}
function isikCoz(y) {
  return { efekt: y[2], hiz: y[4], r: y[5], g: y[6], b: y[7], parlaklik: y[8] };
}

const PAKET_RENK = 9; // bir pakette en çok 9 tuş rengi
// Tuş başına renk: [07 42 SATIR SUTUN ADET R G B ...]
function tusRengiYazma(satir, sutun, renkler) {
  const veri = [];
  for (const [r, g, b] of renkler) veri.push(r & 0xff, g & 0xff, b & 0xff);
  return rapor([KOMUT.ISIK_YAZ, ISIK.TUS_RENGI_YAZ, satir, sutun, renkler.length, ...veri]);
}
function tusRengiOkuma(satir, sutun, adet) {
  return rapor([KOMUT.ISIK_OKU, ISIK.TUS_RENGI_OKU, satir, sutun, adet]);
}

// ---------------------------------------------------------------------------
// Özellik anahtarları: [03 96 11 rgbAlan wasd mac winKilit nkro]
function ozellikCoz(y) {
  return { rgbAlan: y[3], wasd: y[4], mac: y[5], winKilit: y[6], nkro: y[7] };
}

// Gelişmiş tuş (SOCD / RS / OKS)
const GELISMIS_MOD = {
  0: 'Yok', 1: 'Hızlı geçiş (RS)', 2: 'SOCD — son basılan kazanır', 3: 'SOCD — 1. tuş öncelikli',
  4: 'SOCD — 2. tuş öncelikli', 5: 'SOCD — nötr (ikisi de iptal)', 6: 'Bırakınca tetikle (OKS)',
};
function gelismisOkuma(no) {
  return rapor([KOMUT.DEGER_OKU, KANAL, ALT.GELISMIS_TUS, 0, 0, 0x01, no, no]);
}
function gelismisCoz(y) {
  return {
    no: y[6], mod: y[7], kimlik: y[8], rsMesafe: oku16(y, 9), gapc: y[11], rt: y[12],
    tus1: [y[13], y[14]], tus2: [y[15], y[16]], katman: y[17],
  };
}
function gelismisYazma(g) {
  const kimlik = g.kimlik >= 0x1a ? g.kimlik - 0x1a : g.kimlik;
  return rapor([
    KOMUT.DEGER_YAZ, KANAL, ALT.GELISMIS_TUS, 0, 0, 0x03, g.no, g.mod, kimlik & 0xff,
    ...u16(Math.min(0xffff, g.rsMesafe || 0)), g.gapc & 0xff, g.rt & 0xff,
    g.tus1[0], g.tus1[1], g.tus2[0], g.tus2[1], g.katman & 0xff,
  ]);
}

// ---------------------------------------------------------------------------
// Makrolar (VIA/Vial biçimi). Tampon, NUL ile ayrılmış 16 makrodan oluşur.
// 0x01 kaçış baytıdır: 01 01 kk = dokun, 01 02 kk = bas, 01 03 kk = bırak,
// 01 04 a b = bekle ((a-1) + (b-1)*255 ms), 01 05..07 = 16 bit tuş kodu.

function gecikmeKodla(ms) {
  ms = Math.max(0, Math.min(255 * 255 + 254, Math.round(ms)));
  return [(ms % 255) + 1, Math.floor(ms / 255) + 1];
}
function gecikmeCoz(a, b) {
  return Math.max(0, a - 1 + (b - 1) * 255);
}

function makroKodla(adimlar) {
  const out = [];
  for (const a of adimlar) {
    if (a.tur === 'metin') {
      for (const ch of a.metin) {
        const c = ch.charCodeAt(0);
        if (c <= 1 || c > 0x7e) throw new Error(`Makro metni yalnız İngilizce ASCII karakter içerebilir: "${ch}"`);
        out.push(c);
      }
    } else if (a.tur === 'bekle') {
      out.push(0x01, 0x04, ...gecikmeKodla(a.ms));
    } else if (a.tur === 'ham') {
      out.push(...a.baytlar);
    } else if (a.tur === 'dokun' || a.tur === 'bas' || a.tur === 'birak') {
      const k = a.kod;
      if (!(k > 0 && k <= 0xffff)) throw new Error('Geçersiz tuş kodu');
      const op = { dokun: 1, bas: 2, birak: 3 }[a.tur];
      if (k > 0xff) out.push(0x01, op + 4, k & 0xff, (k >> 8) & 0xff);
      else out.push(0x01, op, k);
    } else {
      throw new Error('Bilinmeyen makro adımı: ' + a.tur);
    }
  }
  return out;
}

function makroCoz(b) {
  const adimlar = [];
  let metin = '';
  let i = 0;
  const metniBitir = () => { if (metin) { adimlar.push({ tur: 'metin', metin }); metin = ''; } };
  while (i < b.length) {
    const x = b[i];
    if (x === 0) break;
    if (x !== 0x01) { metin += String.fromCharCode(x); i++; continue; }
    metniBitir();
    const op = b[i + 1];
    if ((op === 1 || op === 2 || op === 3) && i + 2 < b.length) {
      adimlar.push({ tur: ['', 'dokun', 'bas', 'birak'][op], kod: b[i + 2] });
      i += 3;
    } else if ((op === 5 || op === 6 || op === 7) && i + 3 < b.length) {
      adimlar.push({ tur: ['', '', '', '', '', 'dokun', 'bas', 'birak'][op], kod: b[i + 2] | (b[i + 3] << 8) });
      i += 4;
    } else if (op === 4 && i + 3 < b.length) {
      adimlar.push({ tur: 'bekle', ms: gecikmeCoz(b[i + 2], b[i + 3]) });
      i += 4;
    } else {
      adimlar.push({ tur: 'ham', baytlar: Array.from(b.slice(i, i + 2)) });
      i += 2;
    }
  }
  metniBitir();
  return adimlar;
}

function makroTamponBol(tampon, adet) {
  const makrolar = [];
  let bas = 0;
  for (let n = 0; n < adet; n++) {
    let son = tampon.indexOf(0, bas);
    if (son < 0) son = tampon.length;
    makrolar.push(Array.from(tampon.slice(bas, son)));
    bas = Math.min(tampon.length, son + 1);
  }
  return { makrolar, kuyruk: Array.from(tampon.slice(bas)) };
}

function makroTamponBirlestir(makrolar, boyut, kuyruk = []) {
  const govde = [];
  for (const m of makrolar) govde.push(...m, 0);
  if (govde.length > boyut) throw new Error(`Makrolar ${govde.length} bayt tutuyor, klavyenin alanı ${boyut} bayt`);
  const out = new Uint8Array(boyut);
  out.set(govde);
  out.set(kuyruk.slice(0, boyut - govde.length), govde.length);
  return out;
}

const MAKRO_TUS_KODU = 0x7700; // M1 = 0x7700, M16 = 0x770F

module.exports = {
  VID, PID, USAGE_PAGE, USAGE, RAPOR, DOGRULANMIS_PROTOKOL, SATIR, SUTUN, TOPLAM_TUS, KATMAN,
  KEYMAP_BOYUT, KOMUT, KANAL, ALT, ISIK, FLASH, YOL_MIN, YOL_MAX, PARLAKLIK_MAX, EFEKTLER,
  PAKET_RENK, GELISMIS_MOD, MAKRO_TUS_KODU,
  raporIzinliMi, rapor, hex, mmHam, hamMm, yolSinirla, u16, oku16, indeks, konum,
  topluOkuma, topluYazma, flashSirasi, isikYazma, isikCoz, tusRengiYazma, tusRengiOkuma,
  ozellikCoz, gelismisOkuma, gelismisCoz, gelismisYazma, gecikmeKodla, gecikmeCoz,
  makroKodla, makroCoz, makroTamponBol, makroTamponBirlestir,
};
