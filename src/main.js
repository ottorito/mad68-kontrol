'use strict';
const { app, BrowserWindow, ipcMain, shell, Tray, Menu, nativeImage, nativeTheme, session, desktopCapturer, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { Klavye, cihazBul } = require('./klavye');
const P = require('./protokol');
const { IsikHafiza, renkAyni } = require('./isik-hafiza');
const { PAY, tersRenk, beklenen } = require('./klavye-rengi');
const { RenkDuzeltme } = require('./renk-duzeltme');
const { TusBulucu } = require('./tus-haritasi');

let pencere = null;
let klavye = null;
let sonHata = '';
let tepsi = null;
let cikiyor = false;
let arkaPlanIstegi = false; // arayüz: canlı efekt isteniyor, pencere kapanınca tepside kal
let tepsiBildirildi = false;
const gizliBasla = process.argv.includes('--gizli');
const gunluk = []; // doğrulama günlüğü (oturum boyunca)

// ---------------------------------------------------------------------------
// Bağlantı

function baglan() {
  if (klavye) return klavye;
  const { kanal } = cihazBul();
  if (!kanal) { sonHata = 'Klavye bulunamadı. USB kablosunu kontrol edin.'; return null; }
  try {
    const k = new Klavye(kanal);
    k.yokla();
    klavye = k;
    sonHata = '';
    ilkYedekAl();
    canliKurtar(k);
  } catch (e) {
    sonHata = 'Klavyeye bağlanılamadı: ' + e.message;
    klavye = null;
  }
  return klavye;
}

function koptu(e) {
  sonHata = e.message;
  if (klavye) { klavye.kapat(); klavye = null; }
  if (akis.aktif) { akis.aktif = false; akisBildir('koptu'); }
  durumGonder();
}

function durum() {
  const k = klavye;
  return {
    bagli: !!k,
    hata: sonHata,
    urun: k ? k.bilgi.product : null,
    uretici: k ? k.bilgi.manufacturer : null,
    vid: k ? k.bilgi.vendorId : null,
    pid: k ? k.bilgi.productId : null,
    protokol: k ? k.protokol : null,
    yazilabilir: k ? k.yazilabilir : false,
    neden: k ? k.neden : '',
    yedekKlasoru: yedekKlasoru(),
  };
}

function durumGonder() {
  if (pencere && !pencere.isDestroyed()) pencere.webContents.send('durum', durum());
}

// Her 2 saniyede bağlantıyı kontrol et (takıp çıkarma).
setInterval(() => {
  if (akis.aktif) return;
  if (!klavye) { if (baglan()) durumGonder(); return; }
  try { klavye.yokla(); } catch (e) { koptu(e); }
}, 2000);

// İş yürütücü: klavye işlemini çalıştırır, hatayı arayüze anlaşılır biçimde döndürür.
function calistir(ad, fn, { yazma = false } = {}) {
  const k = baglan();
  if (!k) return { ok: false, hata: sonHata || 'Klavye bağlı değil.' };
  try {
    const sonuc = fn(k);
    if (yazma) gunlukYaz(ad, true, 'Yazıldı ve klavyeden geri okunarak doğrulandı.');
    return { ok: true, sonuc };
  } catch (e) {
    if (yazma) gunlukYaz(ad, false, e.message);
    if (/yanıt vermedi|could not|cannot write|read error|write error/i.test(e.message)) koptu(e);
    return { ok: false, hata: e.message };
  }
}

function gunlukYaz(ad, ok, mesaj) {
  gunluk.unshift({ zaman: new Date().toISOString(), ad, ok, mesaj });
  if (gunluk.length > 200) gunluk.pop();
  if (pencere && !pencere.isDestroyed()) pencere.webContents.send('gunluk', gunluk.slice(0, 50));
}

// ---------------------------------------------------------------------------
// Yedekler (Belgeler\MAD68 Kontrol\yedekler)

// Işık renkleri iki biçimde dolaşır: "asil" ekranda seçilen/gösterilen renk,
// "ham" klavyeye yazılan değer (renk-duzeltme.js). Arayüz yalnız asıl rengi bilir.
let hafiza = null;
const isikHafizasi = () => hafiza || (hafiza = new IsikHafiza(path.join(app.getPath('userData'), 'isik-asil.json')));
let duzeltme = null;
const renkDuzeltme = () => duzeltme || (duzeltme = new RenkDuzeltme(path.join(app.getPath('userData'), 'renk-ayari.json')));

// secildi: asıl rengi kullanıcı seçti. Değilse renk başka bir programdan ya da
// eski sürümden kalmadır; asıl renk klavyedeki değerden hesaplanır.
function isikOkuAsil(k) {
  const o = k.isikOku(); const kayit = isikHafizasi().isikBul(o);
  if (kayit && kayit.secilen) return { ...o, asil: kayit.secilen, ham: kayit.ham, secildi: true };
  const ham = kayit ? kayit.ham : tersRenk([o.r, o.g, o.b], o.parlaklik); const top = Math.max(...ham);
  return { ...o, asil: renkDuzeltme().geri(ham.map((v) => (top ? (v * 255) / top : 0))), ham, secildi: false };
}
// Seçilen renk güncel düzeltmeyle yazılır; bilinmeyen renk klavyedeki hâliyle.
// (ham alanı olmayan kayıtlar eski sürümden kalan yedeklerdir.)
function isikYazAsil(k, i) {
  const ham = i.secildi ? renkDuzeltme().duzelt(i.asil, i.parlaklik) : i.ham || i.asil || [i.r, i.g, i.b];
  const okunan = k.isikYaz({ ...i, r: ham[0], g: ham[1], b: ham[2] });
  isikHafizasi().isikKaydet({ secilen: i.secildi ? i.asil : null, ham, okunan });
  return okunan;
}
// Tuş renkleri tablosu: { secilen, ham, okunan, kestirim }
// kestirim: yazma değeri kayıtta yoktu, okunandan hesaplandı.
function renkOkuAsil(k) {
  const okunan = k.tusRenkleriOku(); const kayit = isikHafizasi().renkBul(okunan);
  return { secilen: kayit ? kayit.secilen : null, ham: kayit ? kayit.ham : okunan.map((c) => tersRenk(c)), okunan, kestirim: !kayit };
}
const ekranRenkleri = (t) => t.secilen || t.ham.map((c) => renkDuzeltme().geri(c));
function renkYazAsil(k, t) {
  const ham = t.secilen ? t.secilen.map((c) => renkDuzeltme().duzelt(c)) : t.ham;
  k.tusRenkleriYaz(ham);
  const okunan = k.tusRenkleriOku();
  // Aynı değerler geri yükleniyorsa okuma da öncekiyle birebir dönmeli.
  const ayni = t.okunan && t.ham && renkAyni(ham, t.ham, 0);
  if (!renkAyni(okunan, ayni ? t.okunan : ham.map((c) => beklenen(c)), ayni && !t.kestirim ? 2 : PAY)) throw new Error('Doğrulama başarısız: tuş renkleri yazıldığı gibi okunmadı');
  isikHafizasi().renkKaydet({ secilen: t.secilen || null, ham, okunan });
  return okunan;
}

function yedekKlasoru() {
  const d = path.join(app.getPath('documents'), 'MAD68 Kontrol', 'yedekler');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function tamOku(k) {
  // Canlı efekt sürerken klavyede geçici kareler var; asıl ayar akış öncesi okunandır.
  const tuslar = akis.aktif && akis.oncekiRenk ? akis.oncekiRenk : renkOkuAsil(k);
  const y = {
    tarih: new Date().toISOString(), urun: k.bilgi.product, pid: k.bilgi.productId, protokol: k.protokol,
    tetikleme: k.tetiklemeOku(), rt: k.rtOku(),
    isik: akis.aktif && akis.onceki ? { ...akis.onceki } : isikOkuAsil(k),
    renkler: ekranRenkleri(tuslar), renkHam: tuslar.ham, renkSecildi: !!tuslar.secilen,
    ozellik: k.ozellikOku(), oluBolge: k.oluBolgeOku(), oyunModu: k.oyunModuOku(), dip: k.dipOku(),
    keymap: k.keymapOku(), makroSayisi: k.makroSayisi(), makroTampon: Array.from(k.makroTamponOku()),
    gelismis: [], dks: [], modTap: [],
  };
  for (let i = 0; i < 20; i++) y.gelismis.push(k.gelismisOku(i));
  for (let i = 0; i < 16; i++) y.dks.push(k.dksOku(i));
  for (let i = 0; i < 8; i++) y.modTap.push(k.modTapOku(i));
  return y;
}

function yedekKaydet(y, ad) {
  const dosya = path.join(yedekKlasoru(), ad);
  fs.writeFileSync(dosya, JSON.stringify(y, null, 1));
  return dosya;
}

function ilkYedekAl() {
  // Uygulamanın klavyeye ilk dokunuşundan önce bir kez "orijinal" yedek.
  const dosya = path.join(yedekKlasoru(), 'orijinal-ayarlar.json');
  if (fs.existsSync(dosya)) return;
  try { yedekKaydet(tamOku(klavye), 'orijinal-ayarlar.json'); } catch { /* sonraki bağlanışta denenir */ }
}

function orijinalYedek() {
  try { return JSON.parse(fs.readFileSync(path.join(yedekKlasoru(), 'orijinal-ayarlar.json'), 'utf8')); } catch { return null; }
}

function yedektenYukle(k, y) {
  if (y.pid !== P.PID) throw new Error('Bu yedek başka bir klavye modeline ait.');
  const adimlar = [];
  k.tetiklemeYaz(y.tetikleme, true); adimlar.push('tetikleme');
  k.rtYaz(y.rt, true); adimlar.push('Rapid Trigger');
  k.ozellikYaz(y.ozellik); k.oluBolgeYaz(y.oluBolge); k.oyunModuYaz(y.oyunModu); k.dipYaz(y.dip); adimlar.push('genel anahtarlar');
  // Eski yedeklerde tuş renkleri klavyeye yazıldığı (renkAsil) ya da
  // klavyeden okunduğu hâliyle kayıtlı.
  if (y.isik.efekt === 1) renkYazAsil(k, { secilen: y.renkSecildi ? y.renkler : null, ham: y.renkHam || (y.renkAsil ? y.renkler : y.renkler.map((c) => tersRenk(c))) });
  isikYazAsil(k, y.isik); k.isikKaydet(); adimlar.push('aydınlatma');
  for (const g of y.gelismis) k.gelismisYaz(g); adimlar.push('gelişmiş tuşlar');
  const simdi = k.keymapOku();
  y.keymap.forEach((kod, i) => {
    if (simdi[i] === kod) return;
    const katman = Math.floor(i / P.TOPLAM_TUS); const [s, c] = P.konum(i % P.TOPLAM_TUS);
    k.tusKoduYaz(katman, s, c, kod);
  });
  adimlar.push('tuş atamaları');
  k.makroTamponYaz(Uint8Array.from(y.makroTampon)); adimlar.push('makrolar');
  return adimlar;
}

// ---------------------------------------------------------------------------
// Canlı ışık akışı (yazılım efektleri). Önceki ışık ayarı saklanır, durdurulunca
// geri yüklenir. Yalnızca değişen 9'luk paketler gönderilir; ara sıra tam kare
// gönderilerek kaybolan bir paketin izi kalmaz. Önceki ayar diske de yazılır:
// uygulama akış sırasında çökerse bir sonraki bağlanışta geri yüklenir.

const akis = { aktif: false, onceki: null, oncekiRenk: null, sonKare: null, sayac: 0 };

const canliKaydi = () => path.join(app.getPath('userData'), 'canli-onceki.json');
function canliKaydiOku() { try { return JSON.parse(fs.readFileSync(canliKaydi(), 'utf8')); } catch { return null; } }
function canliKaydiSil() { try { fs.unlinkSync(canliKaydi()); } catch { /* yoksa sorun değil */ } }

function canliKurtar(k) {
  if (akis.aktif) return;
  const kayit = canliKaydiOku();
  if (!kayit || !kayit.onceki) return;
  try {
    if (k.isikOku().efekt === 1 && k.yazilabilir) {
      if (kayit.oncekiRenk) renkYazAsil(k, kayit.oncekiRenk);
      else if (kayit.oncekiRenkler) renkYazAsil(k, { secilen: null, ham: kayit.oncekiRenkler }); // eski sürümün kaydı
      isikYazAsil(k, kayit.onceki);
      gunlukYaz('Yarım kalan canlı efekt', true, 'Canlı efekt sırasında bağlantı kopmuştu; klavyenin önceki ışık ayarı geri yüklendi.');
    }
    canliKaydiSil();
  } catch { /* bir sonraki bağlanışta yeniden denenir */ }
}

function akisBildir(neden = '') {
  if (pencere && !pencere.isDestroyed()) pencere.webContents.send('akis', { aktif: akis.aktif, neden });
  tepsiMenu();
}

function akisBaslat() {
  const r = calistir('Canlı efekt başladı', (k) => {
    if (!k.yazilabilir) throw new Error(k.neden);
    if (!akis.aktif) {
      akis.onceki = isikOkuAsil(k);
      akis.oncekiRenk = renkOkuAsil(k);
      akis.sonKare = null; akis.sayac = 0;
      fs.writeFileSync(canliKaydi(), JSON.stringify({ tarih: new Date().toISOString(), onceki: akis.onceki, oncekiRenk: akis.oncekiRenk }));
    }
    // Özel (tuş başına) efekt, tam parlaklıkta; parlaklığı arayüz renklerle ayarlar.
    k.isikYaz({ efekt: 1, hiz: akis.onceki.hiz || 128, r: 255, g: 255, b: 255, parlaklik: P.PARLAKLIK_MAX });
    akis.aktif = true;
    return true;
  }, { yazma: true });
  akisBildir(r.ok ? 'basladi' : 'hata');
  return r;
}

function akisKare(kare) {
  if (!akis.aktif || !klavye) return;
  if (!(kare instanceof Uint8Array) || kare.length !== P.TOPLAM_TUS * 3) return;
  try {
    const renkler = renkDuzeltme().kare(kare);
    akis.sayac++;
    if (akis.sayac % 40 === 0) akis.sonKare = null;
    const degisen = new Set();
    for (let i = 0; i < P.TOPLAM_TUS; i += P.PAKET_RENK) {
      if (!akis.sonKare) { degisen.add(i); continue; }
      for (let j = i * 3; j < Math.min(i + P.PAKET_RENK, P.TOPLAM_TUS) * 3; j++) if (renkler[j] !== akis.sonKare[j]) { degisen.add(i); break; }
    }
    if (degisen.size) {
      const uclu = Array.from({ length: P.TOPLAM_TUS }, (_, i) => [renkler[i * 3], renkler[i * 3 + 1], renkler[i * 3 + 2]]);
      klavye.tusRenkleriYaz(uclu, { bekle: false, sadece: degisen });
    }
    akis.sonKare = renkler;
    if (akis.sayac % 10 === 0) klavye.akisBosalt();
  } catch (e) { koptu(e); }
}

function akisDurdur(neden = 'istek') {
  if (!akis.aktif) return { ok: true };
  akis.aktif = false;
  const r = calistir('Canlı efekt durdu, önceki ışığa dönüldü', (k) => {
    k.akisBosalt();
    // Önce efekt: tuş renkleri yazılırken görünmez, geçişte klavye kararmaz.
    isikYazAsil(k, akis.onceki);
    renkYazAsil(k, akis.oncekiRenk);
    return true;
  }, { yazma: true });
  if (r.ok) canliKaydiSil();
  akisBildir(neden);
  return r;
}

// Klavye renk ayarı. Canlı efektte bir sonraki kareden itibaren görünür;
// klavyenin kendi ışığında seçilmiş renkler yeni düzeltmeyle yeniden yazılır.
let tazele = null;
function renkAyarla(yeni) {
  const ayar = renkDuzeltme().ayarla(yeni);
  clearTimeout(tazele);
  tazele = setTimeout(() => {
    if (akis.aktif || !klavye || !klavye.yazilabilir) return;
    calistir('Klavye renk ayarı', (k) => {
      const t = renkOkuAsil(k); if (t.secilen) renkYazAsil(k, t);
      const i = isikOkuAsil(k); if (i.secildi && i.efekt) isikYazAsil(k, i);
    });
  }, 200);
  return ayar;
}

// Basış derinliği (analog efektler). Tek bir yanıtsız istek bağlantıyı
// koparmaz; ardı ardına gelirse ya da yazma hatası olursa kopmuş sayılır.
let derinlikHata = 0;
function derinlikOku() {
  if (!klavye) return { ok: false, hata: 'Klavye bağlı değil.' };
  try {
    const y = klavye.yolOku({ sure: 60, tekrar: 2 });
    derinlikHata = 0;
    return { ok: true, sonuc: y };
  } catch (e) {
    if (/could not|cannot write|read error|write error/i.test(e.message) || ++derinlikHata >= 8) { derinlikHata = 0; koptu(e); }
    return { ok: false, hata: e.message };
  }
}

// İşlemci ve bellek kullanımı (sistem göstergesi efekti)
let cpuOnceki = os.cpus();
function sistemOku() {
  const simdi = os.cpus();
  let bos = 0; let top = 0;
  simdi.forEach((c, j) => {
    const o = cpuOnceki[j]; if (!o) return;
    const t = (x) => x.user + x.nice + x.sys + x.idle + x.irq;
    top += t(c.times) - t(o.times); bos += c.times.idle - o.times.idle;
  });
  cpuOnceki = simdi;
  return { cpu: top > 0 ? Math.min(1, Math.max(0, 1 - bos / top)) : 0, ram: 1 - os.freemem() / os.totalmem() };
}

// ---------------------------------------------------------------------------
// Tuşa basınca tepki veren efektler için global tuş kancası. Yalnız canlı
// önizleme açıkken çalışır; hiçbir tuş kaydedilmez, sadece klavyedeki
// konumu (satır/sütun) arayüze iletilir.

let kanca = null;
let kancaAcik = false;
function kancaKur() {
  if (kanca) return kanca;
  const { uIOhook, UiohookKey } = require('uiohook-napi');
  const bulucu = new TusBulucu(UiohookKey, (i) => { try { return klavye ? klavye.tusYoluOku(i) : 0; } catch { return 0; } });
  const yolla = (tur, i) => { if (i !== undefined && pencere && !pencere.isDestroyed()) pencere.webContents.send('tus', { tur, i }); };
  uIOhook.on('keydown', (e) => yolla('bas', bulucu.bas(e.keycode)));
  uIOhook.on('keyup', (e) => yolla('birak', bulucu.birak(e.keycode)));
  kanca = uIOhook;
  return kanca;
}

function kancaAyarla(ac) {
  try {
    if (ac && !kancaAcik) { kancaKur().start(); kancaAcik = true; }
    if (!ac && kancaAcik) { kanca.stop(); kancaAcik = false; }
    return { ok: true };
  } catch (e) {
    gunlukYaz('Tuş basışlarını dinleme', false, e.message);
    return { ok: false, hata: e.message };
  }
}

// ---------------------------------------------------------------------------
// IPC

const yazmaIslemleri = {
  tetiklemeYaz: (k, a) => k.tetiklemeYaz(a.liste, a.kalici),
  rtYaz: (k, a) => k.rtYaz(a.liste, a.kalici),
  isikYaz: (k, a) => isikYazAsil(k, { ...a, asil: [a.r, a.g, a.b], secildi: true }),
  isikKaydet: (k) => k.isikKaydet(),
  tusRenkleriYaz: (k, a) => {
    const okunan = renkYazAsil(k, { secilen: a.renkler });
    isikYazAsil(k, { ...isikOkuAsil(k), efekt: 1 });
    if (a.kaydet) k.isikKaydet();
    return okunan;
  },
  ozellikYaz: (k, a) => k.ozellikYaz(a),
  oluBolgeYaz: (k, a) => k.oluBolgeYaz(a),
  oyunModuYaz: (k, a) => k.oyunModuYaz(a.deger),
  dipYaz: (k, a) => k.dipYaz(a.deger),
  gelismisYaz: (k, a) => k.gelismisYaz(a),
  tusKoduYaz: (k, a) => k.tusKoduYaz(a.katman, a.satir, a.sutun, a.kod),
  makroYaz: (k, a) => {
    const adet = k.makroSayisi();
    const boyut = k.makroBoyutu();
    const mevcut = k.makroTamponOku();
    const { makrolar, kuyruk } = P.makroTamponBol(mevcut, adet);
    makrolar[a.yuva] = P.makroKodla(a.adimlar);
    const yeni = P.makroTamponBirlestir(makrolar, boyut, kuyruk);
    k.makroTamponYaz(yeni);
    return { kullanilan: makrolar.reduce((t, m) => t + m.length + 1, 0), boyut };
  },
  yedektenYukle: (k, a) => yedektenYukle(k, JSON.parse(fs.readFileSync(a.dosya, 'utf8'))),
};
// Bunlar klavyenin ışığını değiştirir: canlı efekt sürüyorsa önce durdurulur.
const ISIK_ISLEMLERI = new Set(['isikYaz', 'isikKaydet', 'tusRenkleriYaz', 'yedektenYukle']);

const ADLAR = {
  tetiklemeYaz: 'Tetikleme noktası', rtYaz: 'Rapid Trigger', isikYaz: 'Aydınlatma efekti', isikKaydet: 'Aydınlatmayı kalıcı kaydet',
  tusRenkleriYaz: 'Tuş başına renk', ozellikYaz: 'Genel anahtarlar', oluBolgeYaz: 'Ölü bölge', oyunModuYaz: 'Oyun modu',
  dipYaz: 'Dip optimizasyonu', gelismisYaz: 'Gelişmiş tuş (SOCD/RS)', tusKoduYaz: 'Tuş ataması', makroYaz: 'Makro', yedektenYukle: 'Yedekten geri yükleme',
};

function ipcKur() {
  ipcMain.handle('durum', () => { baglan(); return durum(); });
  ipcMain.handle('oku', () => calistir('Okuma', (k) => {
    const y = tamOku(k);
    const { makrolar } = P.makroTamponBol(Uint8Array.from(y.makroTampon), y.makroSayisi);
    y.makrolar = makrolar.map((m) => ({ adimlar: P.makroCoz(Uint8Array.from(m)), bayt: m.length }));
    y.makroBoyutu = y.makroTampon.length;
    delete y.makroTampon;
    y.orijinalKeymap = (orijinalYedek() || {}).keymap || null;
    return y;
  }));
  ipcMain.handle('yolOku', () => calistir('Tuş testi', (k) => k.yolOku({ sure: 400, tekrar: akis.aktif ? 2 : 0 })));
  ipcMain.handle('derinlik', () => derinlikOku());
  ipcMain.handle('sistem', () => sistemOku());
  ipcMain.handle('yaz', (_e, islem, arg) => {
    const fn = yazmaIslemleri[islem];
    if (!fn) return { ok: false, hata: 'Bilinmeyen işlem' };
    if (akis.aktif && ISIK_ISLEMLERI.has(islem)) {
      const r = akisDurdur('isik-yazma');
      if (!r.ok) return r;
    }
    return calistir(ADLAR[islem] || islem, (k) => fn(k, arg), { yazma: true });
  });
  ipcMain.handle('yedekAl', () => calistir('Yedek al', (k) => {
    const ad = 'yedek-' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19) + '.json';
    return yedekKaydet(tamOku(k), ad);
  }));
  ipcMain.handle('yedekler', () => {
    const d = yedekKlasoru();
    return fs.readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => ({ ad: f, dosya: path.join(d, f), zaman: fs.statSync(path.join(d, f)).mtimeMs }))
      .sort((a, b) => b.zaman - a.zaman);
  });
  ipcMain.handle('klasorAc', () => shell.openPath(yedekKlasoru()));
  ipcMain.handle('gunluk', () => gunluk.slice(0, 50));
  ipcMain.handle('akisBaslat', () => akisBaslat());
  ipcMain.handle('akisDurdur', () => akisDurdur());
  ipcMain.on('akisKare', (_e, kare) => akisKare(kare));
  ipcMain.handle('renkAyari', (_e, yeni) => (yeni ? renkAyarla(yeni) : renkDuzeltme().ayar));
  ipcMain.handle('akisDurumu', () => ({ aktif: akis.aktif }));
  ipcMain.handle('ekranKimligi', async () => { const k = await birincilEkran(); return k ? k.id : null; });
  ipcMain.handle('kanca', (_e, ac) => kancaAyarla(ac));
  // Canlı efektin açık olduğu bilgisi hemen diske yazılır: bilgisayar aniden
  // kapansa da bir sonraki açılışta efekt kaldığı yerden başlar.
  ipcMain.on('arkaPlan', (e, ac) => { arkaPlanIstegi = !!ac; tepsiMenu(); setTimeout(() => { if (!e.sender.isDestroyed()) e.sender.session.flushStorageData(); }, 200); });
  ipcMain.handle('baslangic', (_e, ac) => {
    if (typeof ac === 'boolean') app.setLoginItemSettings({ openAtLogin: ac, ...girisAyari() });
    return { acik: app.getLoginItemSettings(girisAyari()).openAtLogin, gizli: gizliBasla };
  });
  ipcMain.handle('efektler', () => ({ efektler: P.EFEKTLER, gelismisMod: P.GELISMIS_MOD, makroKodu: P.MAKRO_TUS_KODU }));
}

// ---------------------------------------------------------------------------

function pencereAc() {
  pencere = new BrowserWindow({
    width: 1440, height: 920, minWidth: 1180, minHeight: 760,
    backgroundColor: '#050607', title: 'MAD68 Kontrol', show: false, autoHideMenuBar: true,
    // Üst şerit sayfanın parçasıdır (stil.css: --baslik), pencere düğmeleri üstüne biner.
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#050607', symbolColor: '#a0a8b4', height: 34 },
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, backgroundThrottling: false },
  });
  pencere.loadFile(path.join(__dirname, 'arayuz', 'index.html'));
  pencere.once('ready-to-show', () => { if (!gizliBasla || process.env.MAD68_EKRAN) pencere.show(); });
  pencere.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  // Canlı efekt sürerken pencereyi kapatmak uygulamayı tepsiye indirir.
  pencere.on('close', (e) => {
    if (cikiyor || !arkaPlanIstegi) return;
    e.preventDefault();
    pencere.hide();
    if (!tepsiBildirildi && tepsi) {
      tepsiBildirildi = true;
      tepsi.displayBalloon({ title: 'MAD68 Kontrol arka planda', content: 'Canlı ışık efekti sürüyor. Tamamen kapatmak için bu simgeye sağ tıklayıp Çıkış\'ı seç.', iconType: 'info' });
    }
  });
  for (const o of ['show', 'hide', 'minimize', 'restore']) pencere.on(o, gorunurlukBildir);
  pencere.webContents.on('did-finish-load', gorunurlukBildir);
  if (process.env.MAD68_EKRAN) ekranDenetimi(process.env.MAD68_EKRAN);
}

// Arayüze görünürlüğü bildir: arka planda önizleme çizip işlemci harcamasın.
function gorunurlukBildir() {
  if (pencere && !pencere.isDestroyed()) pencere.webContents.send('pencere', { gorunur: pencere.isVisible() && !pencere.isMinimized() });
}

function pencereGoster() {
  if (!pencere || pencere.isDestroyed()) return;
  if (pencere.isMinimized()) pencere.restore();
  pencere.show(); pencere.focus();
}

function tepsiKur() {
  if (tepsi) return;
  const simge = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'icon.png')).resize({ width: 16, height: 16 });
  tepsi = new Tray(simge);
  tepsi.on('click', pencereGoster);
  tepsiMenu();
}

function tepsiMenu() {
  if (!tepsi) return;
  const arayuzeGonder = (islem) => { if (pencere && !pencere.isDestroyed()) pencere.webContents.send('tepsi', { islem }); };
  tepsi.setToolTip(akis.aktif ? 'MAD68 Kontrol: canlı efekt çalışıyor' : 'MAD68 Kontrol');
  tepsi.setContextMenu(Menu.buildFromTemplate([
    { label: 'MAD68 Kontrol\'ü aç', click: pencereGoster },
    akis.aktif
      ? { label: 'Canlı efekti durdur', click: () => arayuzeGonder('durdur') }
      : { label: 'Canlı efekti başlat', enabled: !!klavye, click: () => arayuzeGonder('baslat') },
    { type: 'separator' },
    { label: 'Çıkış', click: () => { cikiyor = true; app.quit(); } },
  ]));
}

// Windows açılışında başlatma: pencere açılmadan tepside başlar.
function girisAyari() {
  return app.isPackaged
    ? { path: process.execPath, args: ['--gizli'] }
    : { path: process.execPath, args: [app.getAppPath(), '--gizli'] };
}

// Ses ve ekran efektleri: arayüz kullanıcı izin verince getDisplayMedia ister;
// ana ekran ve (istenirse) bilgisayarın sesi verilir. Veri bu bilgisayarda kalır.
async function birincilEkran() {
  const kaynaklar = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
  const birincil = String(screen.getPrimaryDisplay().id);
  return kaynaklar.find((k) => k.display_id === birincil) || kaynaklar[0] || null;
}
function ekranPaylasimiKur() {
  session.defaultSession.setDisplayMediaRequestHandler((istek, cevap) => {
    birincilEkran().then((kaynak) => {
      if (!kaynak) { cevap({}); return; }
      cevap(istek.audioRequested ? { video: kaynak, audio: 'loopback' } : { video: kaynak });
    }).catch(() => cevap({}));
  });
}

// Geliştirme denetimi: MAD68_EKRAN=klasör ile başlatılırsa sayfaları sırayla
// açar, ekran görüntüsü ve konsol hatalarını klasöre yazıp kapanır.
function ekranDenetimi(klasor) {
  fs.mkdirSync(klasor, { recursive: true });
  const hatalar = [];
  pencere.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') hatalar.push(`${e.level}: ${e.message} (${e.sourceId}:${e.lineNumber})`); });
  const sayfalar = (process.env.MAD68_SAYFALAR || 'genel,isik,manyetik,makro,rehber,durum').split(',');
  pencere.webContents.once('did-finish-load', async () => {
    const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
    await bekle(2500);
    for (const s of sayfalar) {
      const [ad, js] = s.split(':');
      await pencere.webContents.executeJavaScript(`location.hash='${ad}'`);
      await bekle(1200);
      if (js) { await pencere.webContents.executeJavaScript(decodeURIComponent(js)).catch((e) => hatalar.push('js: ' + e.message)); await bekle(1200); }
      const img = await pencere.webContents.capturePage();
      fs.writeFileSync(path.join(klasor, s.replace(/[^a-z0-9]/gi, '_').slice(0, 40) + '.png'), img.toPNG());
    }
    fs.writeFileSync(path.join(klasor, 'hatalar.txt'), hatalar.join('\n') || 'hata yok');
    app.quit();
  });
}

const tekKopya = app.requestSingleInstanceLock();
if (!tekKopya) app.quit();
app.on('second-instance', () => pencereGoster());

app.whenReady().then(() => {
  nativeTheme.themeSource = 'dark';
  ipcKur();
  ekranPaylasimiKur();
  baglan();
  pencereAc();
  tepsiKur();
  // Gizli başlatıldıysa ve canlı efekt istenmiyorsa arka planda boşuna kalma.
  if (gizliBasla && !process.env.MAD68_EKRAN) {
    setTimeout(() => { if (!arkaPlanIstegi && pencere && !pencere.isVisible()) { cikiyor = true; app.quit(); } }, 20000);
  }
});

app.on('before-quit', () => {
  cikiyor = true;
  akisDurdur('cikis');
  kancaAyarla(false);
  if (klavye) klavye.kapat();
});
app.on('window-all-closed', () => app.quit());
