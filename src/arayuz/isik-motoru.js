// Canlı ışık motoru. Seçili sahneyi (tek efekt ya da stüdyodaki katmanlar)
// gerçek kaynaklarla her kare hesaplar; canlı mod açıksa klavyeye gönderir,
// açık önizlemelere dağıtır. Uygulama açılınca kurulur, sayfa değişse de,
// pencere tepsiye inse de çalışmayı sürdürür.
import { api, olay, bildir, durum as veri, pencere } from './ortak.js';
import {
  Oynatici, Baglam, baytDizisi, katmanOlustur, katmanDuzelt, gerekenKaynaklar, EFEKT, tamAyar, varsayilanlar, varsayilanYenile,
  HAZIR_SAHNELER, sahneKatmanlari, sinirla,
} from './efekt-kutuphanesi.js';

const KARE_MS = 25; // 40 kare/sn
const kayitOku = (a, yedek) => { try { const v = JSON.parse(localStorage.getItem(a)); return v ?? yedek; } catch { return yedek; } };
const kayitYaz = (a, v) => { try { localStorage.setItem(a, JSON.stringify(v)); } catch { /* yer yoksa sessizce geç */ } };
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

// Ekran ve ses yakalama. Önce standart getDisplayMedia denenir (ana süreç
// birincil ekranı ve sistem sesini verir); kullanıcı hareketi gerektiği için
// reddedilirse masaüstü kaynağıyla getUserMedia kullanılır.
async function yakala(ses) {
  try {
    return await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: ses ? 1 : 10 }, audio: ses });
  } catch (ilk) {
    const kimlik = await api.ekranKimligi();
    if (!kimlik) throw ilk;
    const video = { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: kimlik, maxWidth: 640, maxHeight: 360, maxFrameRate: ses ? 1 : 10 } };
    return navigator.mediaDevices.getUserMedia(ses ? { audio: { mandatory: { chromeMediaSource: 'desktop' } }, video } : { audio: false, video });
  }
}

// --- bilgisayarın sesi ------------------------------------------------------
const BANT_SINIR = Array.from({ length: 17 }, (_, j) => 40 * (16000 / 40) ** (j / 16));
class SesKaynagi {
  constructor() { this.durum = 'kapali'; this.hata = ''; this.ham = new Float32Array(16); this.yumusak = new Float32Array(16); this.tepe = 0.35; this.gecmis = []; this.sonVurus = -9; this._kapatma = null; }
  async ac() {
    clearTimeout(this._kapatma); this._kapatma = null;
    if (this.durum === 'acik' || this.durum === 'aciliyor') return;
    this.durum = 'aciliyor'; this.hata = '';
    try {
      const akim = await yakala(true);
      const izler = akim.getAudioTracks();
      if (!izler.length) { akim.getTracks().forEach((t) => t.stop()); throw new Error('Bilgisayarın sesi alınamadı.'); }
      // Görüntü kullanılmaz; yakalama sürsün diye iz açık kalır ama boş kare üretir.
      akim.getVideoTracks().forEach((t) => { t.enabled = false; });
      const ctx = new AudioContext();
      const analiz = ctx.createAnalyser();
      analiz.fftSize = 2048; analiz.smoothingTimeConstant = 0.5; analiz.minDecibels = -90; analiz.maxDecibels = -22;
      ctx.createMediaStreamSource(new MediaStream(izler)).connect(analiz);
      Object.assign(this, { akim, ctx, analiz, veri: new Uint8Array(analiz.frequencyBinCount), durum: 'acik' });
      izler[0].addEventListener('ended', () => this.kapat('Ses yakalama sona erdi.'));
    } catch (e) {
      this.kapat(e && e.message ? e.message : 'Ses alınamadı.');
    }
  }
  kapat(hata = '') {
    clearTimeout(this._kapatma); this._kapatma = null;
    if (this.akim) this.akim.getTracks().forEach((t) => t.stop());
    if (this.ctx) this.ctx.close().catch(() => {});
    this.akim = null; this.ctx = null; this.analiz = null;
    this.durum = hata ? 'hata' : 'kapali'; this.hata = hata;
  }
  // Efekt sık değişince yakalama açılıp kapanmasın diye kapatma birkaç saniye bekler.
  birak() { if (this.durum === 'acik' && !this._kapatma) this._kapatma = setTimeout(() => this.kapat(), 6000); }
  ilerle(z, t) {
    const s = z.ses;
    if (this.durum !== 'acik') {
      if (s.seviye || s.vurus) { s.bant.fill(0); s.seviye = s.bas = s.orta = s.tiz = 0; s.vurus = false; }
      return;
    }
    this.analiz.getByteFrequencyData(this.veri);
    const binHz = this.ctx.sampleRate / this.analiz.fftSize;
    let enYuksek = 0;
    for (let j = 0; j < 16; j++) {
      const a = Math.max(1, Math.floor(BANT_SINIR[j] / binHz)); const b = Math.max(a + 1, Math.floor(BANT_SINIR[j + 1] / binHz));
      let top = 0;
      for (let q = a; q < b && q < this.veri.length; q++) top += this.veri[q];
      this.ham[j] = top / (b - a) / 255;
      if (this.ham[j] > enYuksek) enYuksek = this.ham[j];
    }
    // Otomatik kazanç: en yüksek bant yavaşça izlenir, sessizlik büyütülmez.
    this.tepe = Math.max(enYuksek, this.tepe * 0.997, 0.3);
    let top = 0;
    for (let j = 0; j < 16; j++) {
      const v = sinirla((this.ham[j] - 0.1) / (this.tepe - 0.1));
      const y = this.yumusak[j];
      this.yumusak[j] = v > y ? v : y + (v - y) * 0.2;
      s.bant[j] = this.yumusak[j]; top += this.yumusak[j];
    }
    const ort = (a, b) => { let x = 0; for (let j = a; j <= b; j++) x += s.bant[j]; return x / (b - a + 1); };
    s.bas = ort(0, 2); s.orta = ort(5, 9); s.tiz = ort(11, 15); s.seviye = top / 16;
    // Vuruş: bas enerjisinin son bir saniyenin ortalamasını belirgin aşması.
    const e = (this.ham[0] + this.ham[1] + this.ham[2]) / 3;
    const g = this.gecmis; g.push(e); if (g.length > 40) g.shift();
    let o = 0; for (const x of g) o += x; o /= g.length;
    s.vurus = false;
    if (e > o * 1.25 + 0.03 && e > 0.3 && t - this.sonVurus > 0.22) {
      s.vurus = true; s.vurusGucu = sinirla((e - o) / (o + 0.1) * 2); s.sonVurus = t; this.sonVurus = t;
    }
  }
}

// --- ekran görüntüsü (16 x 5 hücre ortalaması) ------------------------------
class EkranKaynagi {
  constructor() { this.durum = 'kapali'; this.hata = ''; this.hucre = new Float32Array(16 * 5 * 3); this.ortalama = [0, 0, 0]; this._kapatma = null; }
  async ac() {
    clearTimeout(this._kapatma); this._kapatma = null;
    if (this.durum === 'acik' || this.durum === 'aciliyor') return;
    this.durum = 'aciliyor'; this.hata = '';
    try {
      const akim = await yakala(false);
      const video = document.createElement('video');
      video.muted = true; video.srcObject = akim;
      await video.play();
      const tuval = document.createElement('canvas'); tuval.width = 64; tuval.height = 20;
      const ctx = tuval.getContext('2d', { willReadFrequently: true });
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      Object.assign(this, { akim, video, ctx, durum: 'acik' });
      this.zaman = setInterval(() => this._ornekle(), 100);
      akim.getVideoTracks()[0].addEventListener('ended', () => this.kapat('Ekran yakalama sona erdi.'));
    } catch (e) {
      this.kapat(e && e.message ? e.message : 'Ekran alınamadı.');
    }
  }
  _ornekle() {
    const v = this.video;
    if (!v || v.readyState < 2 || !v.videoWidth) return;
    this.ctx.drawImage(v, 0, 0, 64, 20);
    const d = this.ctx.getImageData(0, 0, 64, 20).data;
    const o = [0, 0, 0];
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 16; x++) {
        let r = 0, g = 0, b = 0;
        for (let yy = 0; yy < 4; yy++) {
          for (let xx = 0; xx < 4; xx++) { const j = ((y * 4 + yy) * 64 + x * 4 + xx) * 4; r += d[j]; g += d[j + 1]; b += d[j + 2]; }
        }
        const h = (y * 16 + x) * 3;
        this.hucre[h] = r / 4080; this.hucre[h + 1] = g / 4080; this.hucre[h + 2] = b / 4080;
        o[0] += this.hucre[h] / 80; o[1] += this.hucre[h + 1] / 80; o[2] += this.hucre[h + 2] / 80;
      }
    }
    this.ortalama = o;
  }
  kapat(hata = '') {
    clearTimeout(this._kapatma); this._kapatma = null;
    clearInterval(this.zaman);
    if (this.akim) this.akim.getTracks().forEach((t) => t.stop());
    if (this.video) this.video.srcObject = null;
    this.akim = null; this.video = null;
    this.durum = hata ? 'hata' : 'kapali'; this.hata = hata;
  }
  birak() { if (this.durum === 'acik' && !this._kapatma) this._kapatma = setTimeout(() => this.kapat(), 6000); }
  doldur(z) {
    if (this.durum !== 'acik') return;
    z.ekran.hucre.set(this.hucre); z.ekran.ortalama = this.ortalama;
  }
}

// --- basış derinliği (klavyeden ~30 kez/sn) -----------------------------------
class DerinlikKaynagi {
  constructor() { this.acik = false; this.hata = 0; }
  ac(z) { if (this.acik) return; this.acik = true; this._dongu(z); }
  kapat(z) { this.acik = false; z.gercekDerinlik = false; }
  async _dongu(z) {
    while (this.acik) {
      const bas = performance.now();
      if (veri.cihaz && veri.cihaz.bagli) {
        const r = await api.derinlik();
        if (!this.acik) break;
        if (r.ok) {
          for (let i = 0; i < r.sonuc.length; i++) z.derinlik[i] = sinirla(r.sonuc[i] / 3.4);
          z.gercekDerinlik = true; this.hata = 0;
        } else if (++this.hata >= 3) z.gercekDerinlik = false;
      } else z.gercekDerinlik = false;
      await bekle(this.hata >= 3 || !z.gercekDerinlik ? 800 : Math.max(4, 33 - (performance.now() - bas)));
    }
    z.gercekDerinlik = false;
  }
}

// --- işlemci ve bellek ---------------------------------------------------------
class SistemKaynagi {
  constructor() { this.zaman = null; }
  ac(z) {
    if (this.zaman) return;
    const oku = async () => { try { Object.assign(z.sistem, await api.sistem()); } catch { /* bir sonraki turda */ } };
    oku(); this.zaman = setInterval(oku, 1000);
  }
  kapat() { clearInterval(this.zaman); this.zaman = null; }
}

// Bir kez çalışır: önceki sürümün varsayılan renkleriyle kaydedilmiş ayar ve
// sahneler yeni varsayılanlara geçer (bkz. varsayilanYenile).
function renkGecisi() {
  if (kayitOku('isik-renk-surumu', 1) >= 2) return;
  const nesne = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : null);
  const liste = (x) => (Array.isArray(x) ? x.map(varsayilanYenile) : x);
  const a = nesne(kayitOku('efekt-ayarlari', null));
  if (a) { for (const id of Object.keys(a)) a[id] = varsayilanYenile({ efekt: id, p: a[id] }).p; kayitYaz('efekt-ayarlari', a); }
  const s = nesne(kayitOku('studyo-sahneler', null));
  if (s) { for (const ad of Object.keys(s)) s[ad] = liste(s[ad]); kayitYaz('studyo-sahneler', s); }
  const k = nesne(kayitOku('isik-aktif', null)); if (k) kayitYaz('isik-aktif', { ...k, katmanlar: liste(k.katmanlar) });
  const e = kayitOku('studyo-son', null); if (e) kayitYaz('studyo-son', liste(e));
  kayitYaz('isik-renk-surumu', 2);
}

class Motor {
  constructor() {
    renkGecisi();
    this.z = new Baglam();
    this.t0 = performance.now();
    this.izleyiciler = new Map();
    this.dinleyiciler = new Set();
    this.ses = new SesKaynagi(); this.ekran = new EkranKaynagi(); this.derinlik = new DerinlikKaynagi(); this.sistem = new SistemKaynagi();
    this.efektAyarlari = kayitOku('efekt-ayarlari', {});
    if (!this.efektAyarlari || typeof this.efektAyarlari !== 'object') this.efektAyarlari = {};

    const studyo = kayitOku('studyo-son', null);
    this.studyo = (Array.isArray(studyo) ? studyo : []).map(katmanDuzelt).filter(Boolean);
    if (!this.studyo.length) this.studyo = sahneKatmanlari(HAZIR_SAHNELER[0]);
    const a = kayitOku('isik-aktif', null);
    if (a && a.kaynak === 'studyo') this.aktif = { kaynak: 'studyo', katmanlar: this.studyo };
    else {
      const k = (a && Array.isArray(a.katmanlar) ? a.katmanlar : []).map(katmanDuzelt).filter(Boolean);
      this.aktif = { kaynak: 'kutuphane', katmanlar: k.length ? k.slice(0, 1) : [katmanOlustur('gokkusagi-dalgasi', this.efektAyarlari['gokkusagi-dalgasi'])] };
    }
    this.parlaklik = sinirla(Number(kayitOku('isik-parlaklik', 1)) || 0);
    this.canliIstek = kayitOku('isik-canli', false) === true;
    this.izin = { ses: kayitOku('isik-izin-ses', false) === true, ekran: kayitOku('isik-izin-ekran', false) === true };
    this.canli = false; this.baslatiliyor = false; this.hata = '';
    // Renk ayarı: sahnenin yerine gönderilen sabit kare (test) ve son istenen kare.
    this.test = null; this.testIstek = null; this.testBaslatti = false; this._testIsi = Promise.resolve();
    this.oynatici = new Oynatici(this.aktif.katmanlar);
    this.kancaAcik = false; this.kancaHata = ''; this.zamanlayici = null;

    olay('tus', (e) => { if (e.tur === 'bas') this.z.bas(e.i); else this.z.birak(e.i); });
    olay('akis', (e) => this._akisOlayi(e));
    olay('tepsi', (e) => { if (e.islem === 'durdur') this.canliKapat(); else if (e.islem === 'baslat') this.canliAc(); });
    olay('durum', (c) => { if (c.bagli) this._baslatmayiDene(); });
    api.arkaPlan(this.canliIstek);
    // Arayüz yeniden yüklendiyse ve akış sürüyorsa kaldığı yerden devam et.
    api.akisDurumu().then((r) => { if (r && r.aktif) { this.canli = true; this._guncelle(); } else this._baslatmayiDene(); });
  }

  // ---- durum ve abonelik
  dinle(fn) { this.dinleyiciler.add(fn); return () => this.dinleyiciler.delete(fn); }
  // fn(kare, z): kare, etkin sahnenin bu karesi (0..1, 75 x 3). katmanlar
  // verilirse abone kendi katmanlarını çizer; o katmanların kaynakları da açılır.
  izle(fn, { katmanlar = null } = {}) {
    this.izleyiciler.set(fn, { katmanlar });
    this._guncelle();
    return () => { this.izleyiciler.delete(fn); this._guncelle(); };
  }
  get sahneAdi() {
    if (this.test) return 'Renk testi';
    if (this.aktif.kaynak === 'studyo') return 'Stüdyo sahnesi';
    const L = this.aktif.katmanlar[0];
    return L && EFEKT[L.efekt] ? EFEKT[L.efekt].ad : 'Efekt';
  }
  get aktifEfekt() { return this.aktif.kaynak === 'kutuphane' && this.aktif.katmanlar[0] ? this.aktif.katmanlar[0].efekt : null; }

  // ---- sahne
  efektSec(id, p) {
    if (!EFEKT[id]) return;
    if (p) this._ayarSakla(id, tamAyar(id, p));
    this.aktif = { kaynak: 'kutuphane', katmanlar: [katmanOlustur(id, this.efektAyarlari[id] || {})] };
    this.oynatici.ayarla(this.aktif.katmanlar);
    this._sahneKaydet(); this._guncelle();
  }
  efektAyari(id) { return tamAyar(id, this.efektAyarlari[id] || {}); }
  efektAyarla(id, p) {
    this._ayarSakla(id, p);
    const L = this.aktif.kaynak === 'kutuphane' ? this.aktif.katmanlar[0] : null;
    if (L && L.efekt === id) { L.p = p; this._sahneKaydet(); }
  }
  efektSifirla(id) {
    delete this.efektAyarlari[id]; kayitYaz('efekt-ayarlari', this.efektAyarlari);
    const L = this.aktif.kaynak === 'kutuphane' ? this.aktif.katmanlar[0] : null;
    if (L && L.efekt === id) { L.p = varsayilanlar(id); this._sahneKaydet(); }
    return varsayilanlar(id);
  }
  _ayarSakla(id, p) { this.efektAyarlari[id] = p; kayitYaz('efekt-ayarlari', this.efektAyarlari); }
  studyoKullan() {
    this.aktif = { kaynak: 'studyo', katmanlar: this.studyo };
    this.oynatici.ayarla(this.studyo);
    this._sahneKaydet(); this._guncelle();
  }
  // Stüdyo katmanları değişti (ekleme, silme, sıra, ayar).
  studyoDegisti() {
    kayitYaz('studyo-son', this.studyo);
    if (this.aktif.kaynak === 'studyo') { this.oynatici.ayarla(this.studyo); this._sahneKaydet(); }
    this._guncelle();
  }
  // Yalnız katman ayarı değişti: kaydet, kaynakları yeniden hesaplamaya gerek yok.
  studyoKaydet() { kayitYaz('studyo-son', this.studyo); if (this.aktif.kaynak === 'studyo') this._sahneKaydet(); }
  studyoYukle(katmanlar) { this.studyo.splice(0, this.studyo.length, ...katmanlar); this.studyoDegisti(); }
  _sahneKaydet() { kayitYaz('isik-aktif', { kaynak: this.aktif.kaynak, katmanlar: this.aktif.kaynak === 'studyo' ? [] : this.aktif.katmanlar }); }
  parlaklikAyarla(v) { this.parlaklik = sinirla(v); kayitYaz('isik-parlaklik', this.parlaklik); }
  tikla(i) { this.z.bas(i); setTimeout(() => this.z.birak(i), 150); }

  // ---- izinler (ses ve ekran yalnız kullanıcı açıkça izin verince dinlenir)
  izinVer(kaynak) { this.izin[kaynak] = true; kayitYaz('isik-izin-' + kaynak, true); this._guncelle(); }
  izinKaldir(kaynak) {
    this.izin[kaynak] = false; kayitYaz('isik-izin-' + kaynak, false);
    (kaynak === 'ses' ? this.ses : this.ekran).kapat();
    this._guncelle();
  }
  kaynakDurumu(k) {
    if (k === 'ses' || k === 'ekran') { const s = this[k]; return { izin: this.izin[k], durum: s.durum, hata: s.hata }; }
    if (k === 'derinlik') return { gercek: this.z.gercekDerinlik };
    if (k === 'tus') return { hata: this.kancaHata };
    return {};
  }

  // ---- canlı mod
  async canliAc() {
    this.canliIstek = true; kayitYaz('isik-canli', true); api.arkaPlan(true);
    await this._baslatmayiDene();
    if (!this.canli && this.hata) bildir(this.hata, 'hata', 7000);
    this._guncelle();
    return this.canli;
  }
  async canliKapat() {
    this.canliIstek = false; kayitYaz('isik-canli', false); api.arkaPlan(false);
    this._testiUnut();
    if (this.canli) {
      const r = await api.akisDurdur();
      this.canli = false;
      if (!r.ok) bildir(r.hata, 'hata', 7000);
    }
    this.hata = '';
    this._guncelle();
  }
  async _baslatmayiDene() {
    if (!this.canliIstek || this.canli || this.baslatiliyor) return;
    this.baslatiliyor = true; this._bildir();
    try {
      const c = await api.durum();
      if (!c.bagli) { this.hata = ''; return; }
      if (!c.yazilabilir) { this.hata = 'Klavyeye yazılamıyor: ' + c.neden; return; }
      const r = await api.akisBaslat();
      if (r.ok) { this.canli = true; this.hata = ''; } else this.hata = r.hata;
    } finally { this.baslatiliyor = false; this._guncelle(); }
  }
  // ---- renk ayarı: klavyede sahnenin yerine sabit test renkleri gösterilir.
  // Canlı efekt kapalıysa akış yalnız test için açılır, bitince önceki ışığa
  // dönülür. İstekler sıraya girer; hızlı tıklamalarda sonuncusu geçerli olur.
  testGoster(kare) { this.testIstek = kare; return this._testSirala(); }
  testBitir() { this.testIstek = null; return this._testSirala(); }
  _testSirala() { return (this._testIsi = this._testIsi.then(() => this._testUygula()).catch((e) => console.error(e))); }
  async _testUygula() {
    if (this.testIstek && !this.canli) {
      const r = await api.akisBaslat();
      if (r.ok) { this.canli = true; this.testBaslatti = true; } else { this.testIstek = null; bildir(r.hata, 'hata', 7000); }
    }
    this.test = this.testIstek;
    if (!this.test && this.testBaslatti) {
      this.testBaslatti = false;
      if (this.canli && !this.canliIstek) {
        const r = await api.akisDurdur();
        this.canli = false;
        if (!r.ok) bildir(r.hata, 'hata', 7000);
      }
    }
    this._guncelle();
  }
  _testiUnut() { this.test = null; this.testIstek = null; this.testBaslatti = false; }
  _akisOlayi(e) {
    this.canli = !!e.aktif;
    if (!e.aktif && e.neden !== 'istek') this._testiUnut(); // bağlantı koptu ya da başka bir ışık yazıldı
    if (!e.aktif && e.neden === 'isik-yazma' && this.canliIstek) {
      this.canliIstek = false; kayitYaz('isik-canli', false); api.arkaPlan(false);
      bildir('Canlı efekt durduruldu; klavyenin kendi ışığı uygulandı.', 'bilgi', 6000);
    }
    this._guncelle();
  }

  // ---- döngü
  _guncelle() {
    const calismali = this.canli || this.izleyiciler.size > 0;
    if (calismali && !this.zamanlayici) this.zamanlayici = setInterval(() => this._kare(), KARE_MS);
    if (!calismali && this.zamanlayici) { clearInterval(this.zamanlayici); this.zamanlayici = null; }
    this._kaynaklar(calismali);
    this._bildir();
  }
  // Dinleyiciler bir sonraki mikro adımda, bir kez çağrılır: bir dinleyici
  // motoru değiştirirse çağrı iç içe geçmez, art arda değişiklikler birleşir.
  _bildir() {
    if (this._bildirimVar) return;
    this._bildirimVar = true;
    queueMicrotask(() => {
      this._bildirimVar = false;
      for (const fn of [...this.dinleyiciler]) { try { fn(this); } catch (e) { console.error(e); } }
    });
  }
  _aktifGerekli() { return this.canli || [...this.izleyiciler.values()].some((o) => !o.katmanlar); }
  _kaynaklar(calismali) {
    const g = new Set();
    if (calismali) {
      const ekle = (k) => { for (const x of gerekenKaynaklar(k)) g.add(x); };
      if (this._aktifGerekli()) ekle(this.aktif.katmanlar);
      for (const o of this.izleyiciler.values()) if (o.katmanlar) ekle(typeof o.katmanlar === 'function' ? o.katmanlar() : o.katmanlar);
    }
    this.gereken = g;
    const tus = g.has('tus') || g.has('derinlik');
    if (tus !== this.kancaAcik) { this.kancaAcik = tus; this._kancaAyarla(tus); }
    if (g.has('derinlik')) this.derinlik.ac(this.z); else this.derinlik.kapat(this.z);
    if (g.has('sistem')) this.sistem.ac(this.z); else this.sistem.kapat();
    for (const k of ['ses', 'ekran']) {
      if (g.has(k) && this.izin[k]) this[k].ac().then(() => this._bildir());
      else if (!g.has(k) || !this.izin[k]) this[k].birak();
    }
  }
  // Tuş basışları dinlenemezse tepki efektleri karanlık kalır; bunu açıkça söyle.
  async _kancaAyarla(ac) {
    const r = await api.kanca(ac);
    const hata = ac && !r.ok ? r.hata : '';
    if (hata === this.kancaHata) return;
    this.kancaHata = hata;
    if (hata) bildir('Tuş basışları okunamıyor; tuşa tepki veren efektler çalışmaz.', 'hata', 7000);
    this._bildir();
  }
  _kare() {
    const t = (performance.now() - this.t0) / 1000;
    const z = this.z;
    this.ses.ilerle(z, t);
    this.ekran.doldur(z);
    z.tetik = veri.veri ? veri.veri.tetikleme : null;
    z.ilerle(t);
    const kare = this._aktifGerekli() ? this.oynatici.kare(z) : null;
    if (this.canli && (this.test || kare)) api.akisKare(baytDizisi(this.test || kare, this.parlaklik));
    if (!pencere.gorunur) return; // pencere tepside: önizleme çizme
    for (const fn of this.izleyiciler.keys()) { try { fn(kare, z); } catch (e) { console.error(e); } }
  }
}

export const motor = new Motor();
