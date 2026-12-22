import { api, el, durum, abone, bildir, yaz, pencere, kaydirici, sekmeler, yenidenOku, isikRengi, anahtar } from './ortak.js';
import { KlavyeGorunum } from './klavye-gorunum.js';
import { donanimKaresi, hexRgb, rgbHex } from './efekt-motoru.js';
import {
  EFEKTLER, EFEKT, KLASIKLER, GRUPLAR_EFEKT, PALETLER, KARISIMLAR, HAZIR_SAHNELER, sahneKatmanlari,
  katmanOlustur, katmanDuzelt, rastgeleAyar, Oynatici, Baglam, hsv, hex,
} from './efekt-kutuphanesi.js';
import { motor } from './isik-motoru.js';
import { MiniGaleri } from './mini-klavye.js';
import { TUSLAR, TOPLAM, GRUPLAR, GENISLIK, DOLU } from './yerlesim.js';

const RENKLER = ['#ffffff', '#ff2a55', '#ff7a1a', '#ffd400', '#3dff7a', '#00e5ff', '#3d4bff', '#9b3dff', '#ff3dd2'];
const GRUP_ACIKLAMA = {
  klasik: 'Oyuncu klavyelerinde en çok görülen efektler, en bilinenden başlayarak.',
  temel: 'Tek renk, nefes, renk döngüsü: sade ve sakin.',
  desen: 'Klavye boyunca akan dalgalar, spiraller ve desenler.',
  doga: 'Yağmur, ateş, kar, kutup ışıkları, yıldızlar.',
  tepki: 'Bastığın tuştan yayılan ışıklar.',
  analog: 'Tuşu ne kadar derine bastırdığına göre değişir.',
  ses: 'Bilgisayarda çalan müziğe göre oynar.',
  akilli: 'Ekranın renkleri, saat, işlemci yükü.',
  oyun: 'Kendi kendine oynayan küçük oyunlar ve benzetimler.',
};
const GRUP_ADI = Object.fromEntries(GRUPLAR_EFEKT);
const KAYNAK_KISA = { tus: 'Tuş', derinlik: 'Derinlik', ses: 'Ses', ekran: 'Ekran', sistem: 'Sistem' };
const YILDIZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.9l2.75 5.75 6.3.83-4.62 4.37 1.17 6.26L12 17.06l-5.6 3.05 1.17-6.26L2.95 9.48l6.3-.83z"/></svg>';

const simgeSvg = (yollar) => `<svg viewBox="0 0 24 24" aria-hidden="true">${yollar}</svg>`;
const SIMGE = {
  yukari: simgeSvg('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  asagi: simgeSvg('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  goz: simgeSvg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'),
  gozKapali: simgeSvg('<path d="M4 4l16 16M9.9 5.7A9.7 9.7 0 0 1 12 5.5c6 0 9.500 6.500 9.500 6.500a16 16 0 0 1-2.700 3.400M6.200 7.400A15.700 15.700 0 0 0 2.500 12S6 18.500 12 18.500a9.300 9.300 0 0 0 4-.9"/>'),
  kopya: simgeSvg('<rect x="8.500" y="8.500" width="11" height="11" rx="2.500"/><path d="M15.500 8.500v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>'),
  sil: simgeSvg('<path d="M5 7h14M10 7V5h4v2M7 7l.8 12h8.400L17 7"/>'),
};

const kayitOku = (a, yedek) => { try { return JSON.parse(localStorage.getItem(a)) ?? yedek; } catch { return yedek; } };
const favoriler = new Set(kayitOku('isik-favoriler', []).filter((id) => EFEKT[id]));
let sekme = 'kutuphane';
const filtre = { grup: 'tumu', arama: '' };
let EFEKTLER_DONANIM = [];

// ---------------------------------------------------------------- yardımcılar
function paletGradyan(id, ozel) {
  if (id === 'ozel') return `linear-gradient(90deg, ${(Array.isArray(ozel) && ozel.length >= 2 ? ozel : ['#ff2a55', '#3d4bff']).join(', ')})`;
  return `linear-gradient(90deg, ${(PALETLER[id] || PALETLER.gokkusagi).renkler.join(', ')})`;
}
// Katmanın küçük renk örneği (stüdyo listesinde)
function katmanOrnegi(L) {
  const e = EFEKT[L.efekt];
  if (e.ayarlar.some((a) => a.tur === 'palet')) return paletGradyan(L.p.palet, L.p.ozel);
  const renkler = e.ayarlar.filter((a) => a.tur === 'renk' && a.id !== 'arka').map((a) => L.p[a.id]);
  if (renkler.length >= 2) return `linear-gradient(135deg, ${renkler.join(', ')})`;
  return renkler[0] || 'linear-gradient(135deg, #ff2a55, #ffd400, #3dff7a, #3d4bff)';
}
const sayiBicim = (a) => (v) => {
  if (a.bicim === 'yuzde') return '%' + Math.round(v);
  if (a.bicim === 'sn') return v.toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' sn';
  if (a.bicim === 'dk') return v + ' dk';
  return v.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
};

function renkSecici(ad, deger, degisti) {
  const giris = el('input', { type: 'color', value: deger, 'aria-label': ad });
  const ornekler = el('div', { class: 'renk-paleti kucuk' });
  const ciz = () => ornekler.replaceChildren(...RENKLER.map((r) => el('button', {
    class: 'renk-ornek' + (r === giris.value ? ' secili' : ''), style: { background: r }, title: r, 'aria-label': `${ad}: ${r}`,
    onclick: () => { giris.value = r; degisti(r); ciz(); },
  })));
  giris.addEventListener('input', () => { degisti(giris.value); ciz(); });
  ciz();
  return el('div', { class: 'alan' }, el('span', {}, ad), el('div', { class: 'satir' }, giris, ornekler));
}

function paletSecici(p, degisti) {
  const ad = el('span', { class: 'palet-adi' });
  const izgara = el('div', { class: 'palet-izgara', role: 'radiogroup', 'aria-label': 'Renk paleti' });
  const ozelAlan = el('div', { class: 'ozel-palet' });
  const ciz = () => {
    ad.textContent = p.palet === 'ozel' ? 'Kendi renklerin' : (PALETLER[p.palet] || PALETLER.gokkusagi).ad;
    izgara.replaceChildren(...[...Object.keys(PALETLER), 'ozel'].map((id) => {
      const isim = id === 'ozel' ? 'Kendi renklerin' : PALETLER[id].ad;
      return el('button', {
        class: 'palet' + (p.palet === id ? ' secili' : '') + (id === 'ozel' ? ' ozel' : ''), role: 'radio', 'aria-checked': String(p.palet === id),
        title: isim, 'aria-label': isim, style: { background: paletGradyan(id, p.ozel) },
        onclick: () => { p.palet = id; degisti(); ciz(); },
      });
    }));
    ozelAlan.replaceChildren();
    if (p.palet !== 'ozel') return;
    if (!Array.isArray(p.ozel) || p.ozel.length < 2) p.ozel = ['#ff2a55', '#ffd400', '#3d4bff'];
    p.ozel.forEach((r, n) => {
      const g = el('input', { type: 'color', value: r, 'aria-label': `${n + 1}. renk` });
      g.addEventListener('input', () => { const l = [...p.ozel]; l[n] = g.value; p.ozel = l; degisti(); izgara.querySelector('.palet.ozel').style.background = paletGradyan('ozel', p.ozel); });
      ozelAlan.append(g);
    });
    if (p.ozel.length < 6) ozelAlan.append(el('button', { class: 'dugme kucuk', onclick: () => { p.ozel = [...p.ozel, '#ffffff']; degisti(); ciz(); } }, 'Renk ekle'));
    if (p.ozel.length > 2) ozelAlan.append(el('button', { class: 'dugme kucuk hayalet', onclick: () => { p.ozel = p.ozel.slice(0, -1); degisti(); ciz(); } }, 'Sonuncuyu çıkar'));
  };
  ciz();
  return el('div', { class: 'alan' }, el('span', {}, 'Renk paleti ', ad), izgara, ozelAlan);
}

function secimAlani(a, p, degisti) {
  const secenekler = Object.entries(a.secenekler);
  if (secenekler.length <= 3) {
    const grup = el('div', { class: 'bolumlu', role: 'radiogroup', 'aria-label': a.ad });
    const ciz = () => grup.replaceChildren(...secenekler.map(([k, ad]) => el('button', {
      class: 'bolum' + (p[a.id] === k ? ' secili' : ''), role: 'radio', 'aria-checked': String(p[a.id] === k),
      onclick: () => { p[a.id] = k; degisti(); ciz(); },
    }, ad)));
    ciz();
    return el('div', { class: 'alan' }, el('span', {}, a.ad), grup);
  }
  const s = el('select', {}, ...secenekler.map(([k, ad]) => el('option', { value: k, selected: p[a.id] === k }, ad)));
  s.addEventListener('change', () => { p[a.id] = s.value; degisti(); });
  return el('label', { class: 'alan' }, el('span', {}, a.ad), s);
}

// Efektin ayar şemasından düzenleyici kurar; p yerinde değiştirilir.
function ayarEditoru(e, p, degisti) {
  const kap = el('div', { class: 'ayarlar' });
  for (const a of e.ayarlar) {
    if (a.tur === 'sayi') {
      const k = kaydirici({ etiket: a.ad, min: a.min, max: a.max, adim: a.adim, deger: p[a.id], bicim: sayiBicim(a), girdi: (v) => { p[a.id] = v; degisti(); } });
      k.classList.add('sik'); kap.append(k);
    } else if (a.tur === 'renk') kap.append(renkSecici(a.ad, p[a.id], (v) => { p[a.id] = v; degisti(); }));
    else if (a.tur === 'palet') kap.append(paletSecici(p, degisti));
    else if (a.tur === 'secim') kap.append(secimAlani(a, p, degisti));
    else if (a.tur === 'anahtar') kap.append(anahtar({ etiket: a.ad, acik: p[a.id], degisti: (v) => { p[a.id] = v; degisti(); } }));
  }
  return kap;
}

const not = (metin, dugme, tur = 'bilgi') => el('div', { class: 'kaynak-not ' + tur }, el('span', {}, metin), dugme || null);
// Efektin kullandığı veri kaynakları için açıklama ve izin düğmeleri.
function kaynakNotlari(kap, kaynaklar) {
  kap.replaceChildren();
  for (const k of kaynaklar) {
    if (k === 'ses' || k === 'ekran') {
      const d = motor.kaynakDurumu(k); const ses = k === 'ses';
      if (!d.izin) {
        kap.append(not(ses
          ? 'Bu efekt bilgisayarında çalan sesi dinler: müzik, oyun, video. Ses bu bilgisayarda frekanslara ayrılır; kaydedilmez, hiçbir yere gönderilmez.'
          : 'Bu efekt ekranının renklerini kullanır. Görüntü bu bilgisayarda 80 renk noktasına indirgenir; kaydedilmez, hiçbir yere gönderilmez.',
        el('button', { class: 'dugme kucuk ana', onclick: () => motor.izinVer(k) }, ses ? 'Sesi dinlemeye izin ver' : 'Ekranı okumaya izin ver')));
      } else if (d.durum === 'hata') {
        kap.append(not(`${ses ? 'Ses' : 'Ekran görüntüsü'} alınamadı: ${d.hata}`, el('button', { class: 'dugme kucuk', onclick: () => motor.izinVer(k) }, 'Yeniden dene'), 'uyari'));
      } else {
        kap.append(not(d.durum === 'acik' ? (ses ? 'Bilgisayarın sesi dinleniyor.' : 'Ekranın renkleri okunuyor.') : 'Bağlanıyor…',
          el('button', { class: 'dugme kucuk hayalet', onclick: () => motor.izinKaldir(k) }, 'İzni kaldır'), 'sakin'));
      }
    } else if (k === 'derinlik') {
      kap.append(not(motor.kaynakDurumu('derinlik').gercek
        ? 'Tuşların basış derinliği klavyeden canlı okunuyor.'
        : 'Klavye bağlanınca basış derinliği okunur. Şimdilik tuşlar yalnız basıldı ya da bırakıldı olarak algılanıyor.', null, 'sakin'));
    } else if (k === 'tus' && motor.kaynakDurumu('tus').hata) {
      kap.append(not('Tuş basışları okunamıyor, bu yüzden efekt yazarken tepki vermez. Uygulamayı kapatıp yeniden aç. Düzelmezse ayrıntı Genel bakış sayfasındaki doğrulama listesinde.', null, 'uyari'));
    } else if (k === 'tus') {
      kap.append(not('Tuşa bastığında tepki verir. Uygulama yalnız tuşun klavyedeki yerini kullanır; ne yazdığın kaydedilmez. Önizlemedeki tuşlara tıklayarak da deneyebilirsin.', null, 'sakin'));
    }
  }
}

// Canlı mod denetimi: durum satırı, parlaklık ve Windows ile başlatma.
function canliBlok({ studyo = false } = {}) {
  const satir = el('div', { class: 'canli-durum' });
  const parlaklik = kaydirici({
    etiket: 'Parlaklık', min: 5, max: 100, adim: 1, deger: Math.round(motor.parlaklik * 100), bicim: (x) => '%' + x,
    girdi: (x) => motor.parlaklikAyarla(x / 100),
  });
  parlaklik.classList.add('sik');
  const giris = anahtar({
    etiket: 'Bilgisayar açılınca başlat',
    aciklama: 'Windows açılınca son canlı efektin pencere açmadan başlar. Durdurduysan başlamaz.',
    acik: false,
    degisti: async (v, g) => { const r = await api.baslangic(v); g.checked = r.acik; },
  });
  api.baslangic().then((r) => { giris.querySelector('input').checked = !!r.acik; });
  const kok = el('section', { class: 'canli-blok' }, satir, parlaklik);
  const acilis = el('div', { class: 'acilis-satiri' }, giris);

  const ciz = () => {
    const bagli = durum.cihaz && durum.cihaz.bagli;
    const buSahne = studyo ? motor.aktif.kaynak === 'studyo' : motor.aktif.kaynak === 'kutuphane';
    const calistir = async (ev) => {
      const b = ev.currentTarget; b.classList.add('mesgul');
      if (studyo) motor.studyoKullan();
      await motor.canliAc();
      b.classList.remove('mesgul');
    };
    if (motor.canli && (buSahne || !studyo)) {
      satir.replaceChildren(el('div', { class: 'canli-satir' },
        el('div', {}, el('span', { class: 'canli-isaret' }, 'Klavyede çalışıyor'),
          el('div', { class: 'ipucu' }, buSahne
            ? 'Pencereyi kapatırsan uygulama tepside çalışmayı sürdürür.'
            : 'Şu an stüdyo sahnesi çalışıyor. Soldan bir efekt seçersen klavyede onun yerine geçer.')),
        el('button', { class: 'dugme kucuk', onclick: () => motor.canliKapat() }, 'Durdur')));
    } else if (motor.canli && studyo) {
      satir.replaceChildren(el('button', { class: 'dugme ana genis', onclick: () => motor.studyoKullan() }, 'Bu sahneyi klavyede çalıştır'),
        el('p', { class: 'ipucu' }, `Klavyede şu an "${motor.sahneAdi}" çalışıyor.`));
    } else if (motor.canliIstek && !motor.canli) {
      const metin = motor.baslatiliyor ? 'Başlatılıyor…' : !bagli ? 'Klavye bağlanınca kendiliğinden başlayacak.' : (motor.hata || 'Başlatılıyor…');
      satir.replaceChildren(el('div', { class: 'canli-satir' }, el('span', { class: 'ipucu' }, metin),
        el('div', { class: 'satir' },
          motor.hata && bagli ? el('button', { class: 'dugme kucuk', onclick: calistir }, 'Yeniden dene') : null,
          el('button', { class: 'dugme kucuk hayalet', onclick: () => motor.canliKapat() }, 'Vazgeç'))));
    } else {
      satir.replaceChildren(
        el('button', { class: 'dugme ana genis', disabled: !bagli, onclick: calistir }, studyo ? 'Sahneyi klavyede çalıştır' : 'Klavyede çalıştır'),
        el('p', { class: 'ipucu' }, bagli
          ? 'Uygulama açıkken çalışır. Durdurunca klavye önceki ışığına döner.'
          : 'Klavye bağlanınca canlı çalıştırabilirsin. Önizleme şimdiden çalışıyor.'));
    }
  };
  ciz();
  const birak1 = motor.dinle(ciz);
  const birak2 = abone(ciz); // klavye takılınca ya da çıkarılınca düğme durumu
  return { kok, acilis, birak: () => { birak1(); birak2(); } };
}

// ======================================================================= sayfa
export function ciz(kok) {
  const gorunum = new KlavyeGorunum({ isik: true });
  const alt = el('div', { class: 'sahne-alt' });
  const sahne = el('div', { class: 'sahne' });
  const govde = el('div');
  let temizleSekme = null;
  let kareFn = null;
  let parlaklik = 1;
  const SEKMELER = [['kutuphane', 'Efekt kütüphanesi'], ['studyo', 'Katman stüdyosu'], ['donanim', 'Klavyenin kendi efektleri'], ['boya', 'Tuş tuş boya'], ['renk', 'Renk ayarı']];
  const sekmeKap = sekmeler(SEKMELER, sekme, (s) => { sekme = s; sekmeCiz(); });
  const sekmeAc = (id) => { sekmeKap.children[SEKMELER.findIndex(([x]) => x === id)].click(); kok.closest('main').scrollTo({ top: 0 }); };

  kok.append(
    el('header', { class: 'sayfa-bas' }, el('div', {}, el('h1', {}, 'Aydınlatma'),
      el('p', {}, `Bilgisayarda hesaplanan ${EFEKTLER.length} canlı efekt ve ${Object.keys(PALETLER).length} renk paleti. Katman stüdyosunda bunları üst üste koyabilir, klavyenin kendi efektlerini kullanabilir ya da tuşları tek tek boyayabilirsin.`))),
    sekmeKap, sahne, govde,
  );

  // Klavyenin kendi efektleri ve boyama için önizleme döngüsü
  const baslangic = performance.now();
  const zamanlayici = setInterval(() => {
    if (!kareFn || !pencere.gorunur) return;
    const r = kareFn((performance.now() - baslangic) / 1000);
    if (r) gorunum.renkler(r, parlaklik);
  }, 25);

  function sekmeCiz() {
    if (temizleSekme) { temizleSekme(); temizleSekme = null; }
    govde.replaceChildren(); alt.replaceChildren(); kareFn = null; parlaklik = 1;
    gorunum.on('tik', null);
    gorunum.kok.classList.remove('secilebilir');
    if (sekme === 'kutuphane' || sekme === 'renk') { sahne.hidden = true; sahne.replaceChildren(); } else { sahne.hidden = false; sahne.replaceChildren(gorunum.kok, alt); }
    temizleSekme = { kutuphane: kutuphaneSekmesi, studyo: studyoSekmesi, donanim: donanimSekmesi, boya: boyaSekmesi, renk: renkSekmesi }[sekme]() || null;
  }

  // ------------------------------------------------------------ kütüphane
  function kutuphaneSekmesi() {
    const galeri = new MiniGaleri();
    const kartlar = new Map(); // efekt -> { kart, sec, tuval, katman }
    const arama = el('input', { type: 'search', class: 'arama', placeholder: 'Efekt ara: yağmur, müzik, dalga…', 'aria-label': 'Efekt ara', value: filtre.arama });
    const filtreler = el('div', { class: 'galeri-filtre' });
    const liste = el('div', { class: 'galeri' });
    const notlar = el('div', { class: 'kaynak-notlari' });
    const panoGovde = el('section', { class: 'pano-govde' });
    const sahneNot = el('p', { class: 'sahne-not' });
    const canli = canliBlok();
    const renkNotu = el('p', { class: 'ipucu renk-notu' }, 'Klavyedeki renkler ekrandakinden farklı mı? ', el('button', { class: 'metin-dugme', onclick: () => sekmeAc('renk') }, 'Renk ayarını aç'));
    const pano = el('aside', { class: 'efekt-pano' }, el('div', { class: 'pano-sahne' }, gorunum.kok, sahneNot), canli.kok, renkNotu, panoGovde, canli.acilis);

    const onizleme = motor.izle((kare, z) => { if (kare) gorunum.renkler(kare, motor.parlaklik, z.basili); });
    gorunum.on('tik', (i) => motor.tikla(i));

    const kartOlustur = (e) => {
      const tuval = el('canvas', { class: 'kart-tuval', 'aria-hidden': 'true' });
      const secili = motor.aktifEfekt === e.id;
      const sec = el('button', { class: 'kart-sec', 'aria-pressed': String(secili), title: e.aciklama, onclick: () => efektSec(e.id) },
        el('span', { class: 'kart-ekran' }, tuval),
        el('span', { class: 'kart-alt' }, el('span', { class: 'kart-ad' }, e.ad), ...e.kaynak.map((k) => el('span', { class: 'kart-etiket' }, KAYNAK_KISA[k]))));
      const fav = favoriler.has(e.id);
      const yildiz = el('button', {
        class: 'kart-yildiz' + (fav ? ' acik' : ''), 'aria-pressed': String(fav), title: fav ? 'Favorilerden çıkar' : 'Favorilere ekle',
        'aria-label': `${e.ad}: ${fav ? 'favorilerden çıkar' : 'favorilere ekle'}`, html: YILDIZ, onclick: () => favDegistir(e.id),
      });
      const kart = el('div', { class: 'efekt-kart' + (secili ? ' secili' : '') }, sec, yildiz);
      const katman = katmanOlustur(e.id, motor.efektAyari(e.id));
      if (secili && motor.aktif.katmanlar[0]) katman.p = motor.aktif.katmanlar[0].p;
      galeri.ekle(tuval, [katman]);
      kartlar.set(e.id, { kart, sec, tuval, katman, yildiz });
      return kart;
    };

    const grupta = (e) => filtre.grup === 'tumu' || (filtre.grup === 'favori' ? favoriler.has(e.id) : filtre.grup === 'klasik' ? KLASIKLER.includes(e.id) : e.grup === filtre.grup);
    const bos = (metin, dugme) => el('div', { class: 'galeri-bos' }, el('p', {}, metin), dugme || null);
    const galeriCiz = () => {
      galeri.temizle(); kartlar.clear();
      const q = filtre.arama.trim().toLocaleLowerCase('tr');
      const uygun = (e) => (!q || `${e.ad} ${e.aciklama} ${GRUP_ADI[e.grup]}`.toLocaleLowerCase('tr').includes(q))
        && grupta(e);
      const bulunan = EFEKTLER.filter(uygun);
      if (filtre.grup === 'klasik') bulunan.sort((a, b) => KLASIKLER.indexOf(a.id) - KLASIKLER.indexOf(b.id));
      liste.replaceChildren();
      if (!bulunan.length) {
        liste.append(filtre.grup === 'favori' && !q
          ? bos('Henüz favorin yok. Beğendiğin efektin köşesindeki yıldıza bas, burada toplansın.')
          : bos(`"${filtre.arama}" için efekt bulunamadı.`, el('button', { class: 'dugme kucuk', onclick: () => { filtre.arama = ''; arama.value = ''; galeriCiz(); } }, 'Aramayı temizle')));
        return;
      }
      if (filtre.grup === 'tumu' && !q) {
        for (const [g, ad] of GRUPLAR_EFEKT) {
          const ef = bulunan.filter((e) => e.grup === g);
          liste.append(el('section', { class: 'galeri-grup' },
            el('div', { class: 'galeri-grup-bas' }, el('h3', {}, ad), el('span', { class: 'ipucu' }, GRUP_ACIKLAMA[g])),
            el('div', { class: 'kart-izgara' }, ...ef.map(kartOlustur))));
        }
      } else {
        if (!q && GRUP_ACIKLAMA[filtre.grup]) liste.append(el('p', { class: 'aciklama' }, GRUP_ACIKLAMA[filtre.grup]));
        liste.append(el('div', { class: 'kart-izgara' }, ...bulunan.map(kartOlustur)));
      }
    };

    const filtreCiz = () => {
      const cip = (id, ad, n) => el('button', {
        class: 'cip' + (filtre.grup === id ? ' secili' : ''), 'aria-pressed': String(filtre.grup === id),
        onclick: () => { filtre.grup = id; filtreCiz(); galeriCiz(); },
      }, ad, el('span', { class: 'cip-sayi' }, String(n)));
      filtreler.replaceChildren(cip('tumu', 'Tümü', EFEKTLER.length), cip('klasik', 'Klasikler', KLASIKLER.length), cip('favori', 'Favoriler', favoriler.size),
        ...GRUPLAR_EFEKT.map(([g, ad]) => cip(g, ad, EFEKTLER.filter((e) => e.grup === g).length)));
    };

    const favDegistir = (id) => {
      favoriler.has(id) ? favoriler.delete(id) : favoriler.add(id);
      localStorage.setItem('isik-favoriler', JSON.stringify([...favoriler]));
      const k = kartlar.get(id);
      if (k) {
        const fav = favoriler.has(id);
        k.yildiz.classList.toggle('acik', fav); k.yildiz.setAttribute('aria-pressed', String(fav));
        k.yildiz.title = fav ? 'Favorilerden çıkar' : 'Favorilere ekle';
      }
      filtreCiz();
      if (filtre.grup === 'favori') galeriCiz();
    };

    // Seçili efekt bu sayfanın dışından da değişebilir; kart ve pano motoru izler.
    let gosterilen = motor.aktifEfekt;
    const secimCiz = () => {
      const isaretle = (k, secili) => { if (k) { k.kart.classList.toggle('secili', secili); k.sec.setAttribute('aria-pressed', String(secili)); } };
      isaretle(kartlar.get(gosterilen), false);
      gosterilen = motor.aktifEfekt;
      isaretle(kartlar.get(gosterilen), true);
      panoCiz();
    };
    const efektSec = (id, p) => { motor.efektSec(id, p); secimCiz(); };

    const rastgele = () => {
      const adaylar = EFEKTLER.filter((e) => e.id !== motor.aktifEfekt && (filtre.grup === 'favori' || grupta(e)));
      const e = adaylar[Math.floor(Math.random() * adaylar.length)] || EFEKTLER[0];
      efektSec(e.id, rastgeleAyar(e.id));
      const k = kartlar.get(e.id);
      if (k) k.kart.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };

    function panoCiz() {
      const id = motor.aktifEfekt;
      panoGovde.replaceChildren();
      if (!id) {
        sahneNot.textContent = '';
        panoGovde.append(el('div', { class: 'pano-baslik' }, el('h2', {}, 'Stüdyo sahnesi seçili'),
          el('p', {}, 'Katman stüdyosunda kurduğun sahne oynuyor. Soldan bir efekt seçersen onun yerine geçer.')));
        return;
      }
      const e = EFEKT[id];
      const L = motor.aktif.katmanlar[0];
      const p = L.p;
      const kart = kartlar.get(id);
      if (kart) kart.katman.p = p;
      sahneNot.textContent = e.kaynak.includes('tus') || e.kaynak.includes('derinlik')
        ? 'Klavyende yaz ya da önizlemedeki tuşlara tıkla.' : '';
      kaynakNotlari(notlar, e.kaynak);
      panoGovde.append(
        el('div', { class: 'pano-baslik' }, el('h2', {}, e.ad), el('p', {}, e.aciklama)),
        notlar,
        e.ayarlar.length ? ayarEditoru(e, p, () => motor.efektAyarla(id, p)) : el('p', { class: 'ipucu' }, 'Bu efektin ayarı yok.'),
        el('div', { class: 'pano-eylem' },
          el('button', { class: 'dugme kucuk', onclick: () => { motor.efektSifirla(id); panoCiz(); } }, 'Varsayılana dön'),
          el('button', { class: 'dugme kucuk', onclick: () => { motor.efektAyarla(id, rastgeleAyar(id)); panoCiz(); } }, 'Ayarları karıştır'),
          el('button', { class: 'dugme kucuk', onclick: () => {
            motor.studyo.push(katmanOlustur(id, JSON.parse(JSON.stringify(p)), { karisim: motor.studyo.length ? (e.grup === 'tepki' ? 'normal' : 'ekle') : 'normal' }));
            motor.studyoDegisti();
            bildir(`"${e.ad}" katman stüdyosuna eklendi.`, 'ok');
          } }, 'Stüdyoya katman olarak ekle')));
    }

    arama.addEventListener('input', () => { filtre.arama = arama.value; galeriCiz(); });
    const birakMotor = motor.dinle(() => {
      if (motor.aktifEfekt !== gosterilen) secimCiz();
      else if (gosterilen) kaynakNotlari(notlar, EFEKT[gosterilen].kaynak);
    });
    const notZamani = setInterval(() => { if (motor.aktifEfekt && EFEKT[motor.aktifEfekt].kaynak.includes('derinlik')) kaynakNotlari(notlar, EFEKT[motor.aktifEfekt].kaynak); }, 2000);

    govde.append(el('div', { class: 'kutuphane' },
      el('div', { class: 'galeri-sutun' },
        el('div', { class: 'galeri-arac' }, arama, el('button', { class: 'dugme', onclick: rastgele, title: 'Rastgele bir efekti rastgele ayarlarla dene' }, 'Şansıma bir efekt')),
        filtreler, liste),
      pano));
    filtreCiz(); galeriCiz(); panoCiz();
    return () => { galeri.kapat(); onizleme(); canli.birak(); birakMotor(); clearInterval(notZamani); };
  }

  // ------------------------------------------------------------ stüdyo
  function studyoSekmesi() {
    const oynatici = new Oynatici(motor.studyo);
    let acik = motor.studyo.length - 1;
    const onizleme = motor.izle((kare, z) => {
      const k = motor.aktif.kaynak === 'studyo' && kare ? kare : oynatici.kare(z);
      gorunum.renkler(k, motor.parlaklik, z.basili);
    }, { katmanlar: () => motor.studyo });
    gorunum.on('tik', (i) => motor.tikla(i));

    const liste = el('div', { class: 'katman-listesi' });
    const notlar = el('div', { class: 'kaynak-notlari' });
    const yapiDegisti = () => { oynatici.ayarla(motor.studyo); motor.studyoDegisti(); notlarCiz(); };
    const notlarCiz = () => {
      const k = new Set(); for (const L of motor.studyo) if (L.gorunur !== false) for (const x of EFEKT[L.efekt].kaynak) k.add(x);
      kaynakNotlari(notlar, [...k].filter((x) => x === 'ses' || x === 'ekran'));
    };

    const katmanCiz = () => {
      liste.replaceChildren();
      if (!motor.studyo.length) { liste.append(el('p', { class: 'galeri-bos' }, 'Sahnede katman yok. Yukarıdan bir efekt ekle ya da sağdaki hazır sahnelerden birini seç.')); return; }
      for (let n = motor.studyo.length - 1; n >= 0; n--) liste.append(katmanKarti(motor.studyo[n], n));
    };

    const katmanKarti = (L, n) => {
      const e = EFEKT[L.efekt];
      const ornek = el('span', { class: 'katman-renk', style: { background: katmanOrnegi(L) } });
      const kart = el('div', { class: 'katman' + (L.gorunur === false ? ' kapali' : '') + (acik === n ? ' acik' : '') });
      const k = motor.studyo;
      const tasi = (d) => () => { const m = n + d; if (m < 0 || m >= k.length) return; [k[n], k[m]] = [k[m], k[n]]; acik = m; yapiDegisti(); katmanCiz(); };
      const simge = (etiket, svg, fn, kapali = false) => el('button', { class: 'simge-dugme', title: etiket, 'aria-label': `${e.ad}: ${etiket}`, disabled: kapali, html: svg, onclick: fn });
      kart.append(el('div', { class: 'katman-bas' },
        el('button', { class: 'katman-ac', 'aria-expanded': String(acik === n), onclick: () => { acik = acik === n ? -1 : n; katmanCiz(); } },
          ornek, el('span', { class: 'katman-ad' }, e.ad), el('span', { class: 'katman-tur' }, n === 0 ? 'Zemin' : KARISIMLAR[L.karisim])),
        simge('Yukarı taşı', SIMGE.yukari, tasi(1), n === k.length - 1),
        simge('Aşağı taşı', SIMGE.asagi, tasi(-1), n === 0),
        simge(L.gorunur === false ? 'Göster' : 'Gizle', L.gorunur === false ? SIMGE.gozKapali : SIMGE.goz, () => { L.gorunur = L.gorunur === false; yapiDegisti(); katmanCiz(); }),
        simge('Kopyala', SIMGE.kopya, () => { k.splice(n + 1, 0, katmanDuzelt(JSON.parse(JSON.stringify(L)))); acik = n + 1; yapiDegisti(); katmanCiz(); }),
        simge('Sil', SIMGE.sil, () => { k.splice(n, 1); acik = -1; yapiDegisti(); katmanCiz(); })));
      if (acik !== n) return kart;
      const kaydet = () => { motor.studyoKaydet(); ornek.style.background = katmanOrnegi(L); };
      const maske = el('select', {}, el('option', { value: '' }, 'Bütün klavye'),
        ...Object.keys(GRUPLAR).filter((x) => x !== 'Tümü').map((x) => el('option', { value: x, selected: L.maskeGrubu === x }, 'Yalnız ' + (x === x.toLocaleUpperCase('tr') ? x : x.toLocaleLowerCase('tr')))));
      maske.addEventListener('change', () => { L.maskeGrubu = maske.value || null; kaydet(); });
      const karisim = el('select', {}, ...Object.entries(KARISIMLAR).map(([x, ad]) => el('option', { value: x, selected: L.karisim === x }, ad)));
      karisim.addEventListener('change', () => { L.karisim = karisim.value; kaydet(); katmanCiz(); });
      const opak = kaydirici({ etiket: 'Görünürlük', min: 0, max: 100, adim: 1, deger: Math.round((L.opaklik ?? 1) * 100), bicim: (x) => '%' + x, girdi: (x) => { L.opaklik = x / 100; kaydet(); } });
      opak.classList.add('sik');
      kart.append(el('div', { class: 'katman-govde' },
        el('p', { class: 'ipucu', style: { margin: 0 } }, e.aciklama),
        ayarEditoru(e, L.p, kaydet),
        el('div', { class: 'iki-alan' }, el('label', { class: 'alan' }, el('span', {}, 'Nerede'), maske), el('label', { class: 'alan' }, el('span', {}, 'Alttakilerle karışım'), karisim)),
        opak));
      return kart;
    };

    const ekle = el('select', { class: 'katman-ekle', 'aria-label': 'Katman ekle' }, el('option', { value: '' }, 'Katman ekle…'),
      ...GRUPLAR_EFEKT.map(([g, ad]) => {
        const og = document.createElement('optgroup'); og.label = ad;
        og.append(...EFEKTLER.filter((e) => e.grup === g).map((e) => el('option', { value: e.id }, e.ad)));
        return og;
      }));
    ekle.addEventListener('change', () => {
      const id = ekle.value; if (!id) return;
      const ust = motor.studyo.length > 0;
      motor.studyo.push(katmanOlustur(id, motor.efektAyari(id), { karisim: !ust ? 'normal' : EFEKT[id].grup === 'tepki' ? 'normal' : 'ekle' }));
      acik = motor.studyo.length - 1; ekle.value = '';
      yapiDegisti(); katmanCiz();
    });

    // Hazır ve kayıtlı sahneler
    const hazir = el('div', { class: 'satir' });
    const kayitli = el('div', { class: 'satir' });
    const adGir = el('input', { type: 'text', placeholder: 'Sahne adı', 'aria-label': 'Sahne adı', maxlength: '40' });
    const sahneler = () => { const s = kayitOku('studyo-sahneler', {}); return s && typeof s === 'object' ? s : {}; };
    const yukle = (katmanlar) => { motor.studyoYukle(katmanlar); oynatici.ayarla(motor.studyo); acik = -1; katmanCiz(); notlarCiz(); };
    const sahneCiz = () => {
      hazir.replaceChildren(...HAZIR_SAHNELER.map((s) => el('button', { class: 'cip', onclick: () => yukle(sahneKatmanlari(s)) }, s.ad)));
      const s = sahneler();
      kayitli.replaceChildren(...(Object.keys(s).length ? Object.keys(s).map((ad) => el('span', { class: 'cip-grup' },
        el('button', { class: 'cip', onclick: () => yukle((s[ad] || []).map(katmanDuzelt).filter(Boolean)) }, ad),
        el('button', { class: 'cip-sil', title: `"${ad}" sahnesini sil`, 'aria-label': `"${ad}" sahnesini sil`, onclick: () => {
          const y = sahneler(); delete y[ad]; localStorage.setItem('studyo-sahneler', JSON.stringify(y)); sahneCiz();
        } }, '×'))) : [el('span', { class: 'ipucu' }, 'Henüz kaydettiğin sahne yok.')]));
    };
    const sahneKaydet = () => {
      const ad = adGir.value.trim();
      if (!ad) { adGir.focus(); bildir('Sahneye bir ad ver.', 'bilgi'); return; }
      const y = sahneler(); y[ad] = JSON.parse(JSON.stringify(motor.studyo));
      localStorage.setItem('studyo-sahneler', JSON.stringify(y)); adGir.value = ''; sahneCiz();
      bildir(`"${ad}" kaydedildi.`, 'ok');
    };
    adGir.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') sahneKaydet(); });

    const canli = canliBlok({ studyo: true });
    govde.append(el('div', { class: 'iki-sutun' },
      el('section', { class: 'panel' },
        el('div', { class: 'panel-bas' }, el('h2', {}, 'Katmanlar'), ekle),
        el('p', { class: 'aciklama' }, 'Üstteki katman alttakinin üzerine çizilir. Kütüphanedeki her efekt bir katman olabilir; "Nerede" ile yalnız bir tuş grubuna sınırlayabilirsin.'),
        notlar, liste),
      el('div', {},
        canli.kok, canli.acilis,
        el('section', { class: 'panel yigin' }, el('h2', {}, 'Hazır sahneler'), hazir),
        el('section', { class: 'panel yigin' }, el('h2', {}, 'Kaydettiğin sahneler'), kayitli,
          el('div', { class: 'satir' }, adGir, el('button', { class: 'dugme', onclick: sahneKaydet }, 'Bu sahneyi kaydet'))))));
    alt.append(el('span', { class: 'ipucu' }, 'Önizlemedeki tuşlara tıklayarak ya da klavyende yazarak tepkili katmanları dene.'));
    katmanCiz(); sahneCiz(); notlarCiz();
    const birakMotor = motor.dinle(notlarCiz);
    return () => { onizleme(); canli.birak(); birakMotor(); };
  }

  // ------------------------------------------------------------ klavyenin kendi efektleri
  function donanimSekmesi() {
    const v = durum.veri;
    const s = v ? { efekt: v.isik.efekt, hiz: v.isik.hiz || 128, renk: rgbHex(isikRengi(v.isik)), parlaklik: v.isik.parlaklik }
      : { efekt: 2, hiz: 128, renk: '#3d4bff', parlaklik: 210 };
    if (s.renk === '#000000') s.renk = '#ffffff';
    // Tuşa basınca tepki veren iki efektin önizlemesi
    const tz = new Baglam(); const tepkiOyn = new Oynatici([]);
    const hac = katmanOlustur('arti', { renk: s.renk, sure: 0.5 });
    const parmak = katmanOlustur('gokkusagi-izi', { sure: 0.6 });
    gorunum.on('tik', (i) => { tz.bas(i); setTimeout(() => tz.birak(i), 140); });

    kareFn = (t) => {
      parlaklik = s.parlaklik / 210;
      if (s.efekt === 36 || s.efekt === 39) {
        hac.p.renk = s.renk;
        tepkiOyn.ayarla([s.efekt === 36 ? hac : parmak]);
        tz.ilerle(t);
        return tepkiOyn.kare(tz);
      }
      return donanimKaresi(s.efekt, t, { renk: hexRgb(s.renk), hiz: s.hiz, tuslar: v ? v.renkler : null });
    };

    const izgara = el('div', { class: 'efekt-izgara' });
    const serit = (e) => {
      if (e.no === 0) return '#2d3644';
      if (!e.renk) return 'linear-gradient(90deg,#ff2a55,#ffd400,#3dff7a,#00e5ff,#3d4bff,#ff3dd2)';
      if (e.no === 1) return 'linear-gradient(90deg,#ff2a55 0 25%,#3d4bff 25% 50%,#3dff7a 50% 75%,#ffd400 75%)';
      return e.hareket ? `linear-gradient(90deg,transparent,${s.renk},transparent)` : s.renk;
    };
    const efektCiz = () => {
      izgara.replaceChildren(...EFEKTLER_DONANIM.map((e) => el('button', {
        class: 'efekt' + (e.no === s.efekt ? ' secili' : ''), title: e.tarif,
        onclick: () => { s.efekt = e.no; efektCiz(); kontroller(); },
      }, el('span', { class: 'efekt-serit', style: { background: serit(e) } }), el('span', { class: 'efekt-ad' }, e.ad))));
    };

    const sag = el('div', { class: 'yigin' });
    const kontroller = () => {
      const e = EFEKTLER_DONANIM.find((x) => x.no === s.efekt) || {};
      const renkGir = el('input', { type: 'color', value: s.renk, 'aria-label': 'Renk' });
      const paletCiz = () => el('div', { class: 'renk-paleti' }, ...RENKLER.map((p) => el('button', {
        class: 'renk-ornek' + (p === s.renk ? ' secili' : ''), style: { background: p }, 'aria-label': 'Renk ' + p,
        onclick: () => { s.renk = p; kontroller(); efektCiz(); },
      })));
      renkGir.addEventListener('input', () => { s.renk = renkGir.value; efektCiz(); });
      const uygula = el('button', { class: 'dugme ana', onclick: async (ev) => {
        const [r, g, b] = hexRgb(s.renk);
        const sonuc = await yaz('isikYaz', { efekt: s.efekt, hiz: s.hiz, r, g, b, parlaklik: s.parlaklik }, { dugme: ev.currentTarget, basari: `"${e.ad}" klavyeye uygulandı ve doğrulandı.` });
        if (sonuc.ok) yenidenOku();
      } }, 'Klavyeye uygula');
      const kaydet = el('button', { class: 'dugme', onclick: (ev) => yaz('isikKaydet', null, { dugme: ev.currentTarget, basari: 'Aydınlatma klavyenin belleğine kaydedildi.' }) }, 'Kalıcı kaydet');
      sag.replaceChildren(
        motor.canli ? not('Şu an klavyede canlı efekt çalışıyor. Buradan bir efekt uygularsan canlı efekt durur ve klavyenin kendi efekti geçerli olur.', null, 'uyari') : '',
        el('section', { class: 'panel yigin' },
          el('div', {}, el('h2', {}, e.ad || 'Efekt'), el('p', { class: 'aciklama', style: { margin: 0 } }, e.tarif || '')),
          e.renk ? el('div', { class: 'alan' }, el('span', {}, 'Renk'), el('div', { class: 'satir' }, renkGir, paletCiz()))
            : el('p', { class: 'ipucu' }, s.efekt === 1 ? 'Bu efekt "Tuş tuş boya" sekmesindeki renkleri kullanır.' : 'Bu efekt renklerini kendisi seçer.'),
          e.hareket ? kaydirici({ etiket: 'Hız', min: 1, max: 255, adim: 1, deger: s.hiz, bicim: (x) => '%' + Math.round((x / 255) * 100), girdi: (x) => { s.hiz = x; } })
            : el('p', { class: 'ipucu' }, 'Bu efekt hareketsiz, hız ayarı yok.'),
          kaydirici({ etiket: 'Parlaklık', min: 0, max: 210, adim: 1, deger: s.parlaklik, bicim: (x) => '%' + Math.round((x / 210) * 100), girdi: (x) => { s.parlaklik = x; } }),
          el('div', { class: 'satir' }, uygula, kaydet),
          el('p', { class: 'ipucu', style: { margin: 0 } }, '"Klavyeye uygula" ışığı hemen değiştirir. "Kalıcı kaydet" klavyeyi çıkarıp taktığında da kalmasını sağlar. Bu efektler klavyenin içinde çalışır; uygulama kapalıyken de sürer.')),
        el('section', { class: 'panel' }, el('h3', {}, 'Neden az seçenek var?'),
          el('p', { class: 'ipucu', style: { margin: 0 } }, 'Klavyenin içindeki efektlerin yönü ve deseni sabittir; yönlü olanlar ayrı efekt olarak gelir. Tuşa basınca tepki verenler: "Haç" ve "Parmak ucu gökkuşağı". Önizlemede tuşlara tıklayarak deneyebilirsin. Çok daha fazla efekt, yön ve palet için "Efekt kütüphanesi"ni kullan.')),
      );
    };

    govde.append(el('div', { class: 'iki-sutun' },
      el('section', { class: 'panel' }, el('div', { class: 'panel-bas' }, el('h2', {}, 'Klavyede yerleşik efektler'), el('span', { class: 'ipucu' }, 'Önizleme yaklaşıktır')), izgara),
      sag));
    alt.append(el('span', { class: 'ipucu' }, 'Tuşa basınca tepki veren efektlerde önizlemedeki tuşlara tıkla.'));
    if (EFEKTLER_DONANIM.length) { efektCiz(); kontroller(); } else api.efektler().then((r) => { EFEKTLER_DONANIM = r.efektler; efektCiz(); kontroller(); });
    let sonCanli = motor.canli;
    return motor.dinle(() => { if (motor.canli !== sonCanli && EFEKTLER_DONANIM.length) { sonCanli = motor.canli; kontroller(); } });
  }

  // ------------------------------------------------------------ boyama
  function boyaSekmesi() {
    const v = durum.veri;
    let renkler = v ? v.renkler.map((c) => [...c]) : Array.from({ length: TOPLAM }, () => [0, 0, 0]);
    if (renkler.every((c) => !c[0] && !c[1] && !c[2]) && v) renkler = renkler.map(() => isikRengi(v.isik));
    let firca = '#ff2a55';
    const isikP = v ? v.isik.parlaklik : 210;
    kareFn = () => { parlaklik = isikP / 210; return renkler; };

    let boyuyor = false;
    const boya = (i) => { renkler[i] = hexRgb(firca); };
    gorunum.on('tik', (i) => { boyuyor = true; boya(i); });
    const uzerinde = (e) => { if (!boyuyor) return; const d = e.target.closest('.tus'); if (d) boya(+d.dataset.i); };
    const bitir = () => { boyuyor = false; };
    gorunum.plaka.addEventListener('pointerover', uzerinde);
    window.addEventListener('pointerup', bitir);
    gorunum.kok.classList.add('secilebilir');

    const fircaGir = el('input', { type: 'color', value: firca, 'aria-label': 'Fırça rengi' });
    fircaGir.addEventListener('input', () => { firca = fircaGir.value; paletYenile(); });
    const palet = el('div', { class: 'renk-paleti' });
    const paletYenile = () => palet.replaceChildren(...RENKLER.map((p) => el('button', {
      class: 'renk-ornek' + (p === firca ? ' secili' : ''), style: { background: p }, 'aria-label': 'Fırça ' + p,
      onclick: () => { firca = p; fircaGir.value = p; paletYenile(); },
    })));
    paletYenile();

    const desen = (fn) => () => { renkler = renkler.map((_, i) => { const t = TUSLAR.find((x) => x.i === i); return t ? fn(t).map(Math.round) : [0, 0, 0]; }); };
    const gecis = (a, b) => (t) => { const A = hexRgb(a); const B = hexRgb(b); const f = t.cx / GENISLIK; return A.map((x, j) => x + (B[j] - x) * f); };
    const DESENLER = [
      ['Tümünü boya', () => { renkler = renkler.map(() => hexRgb(firca)); }],
      ['Gün batımı', desen(gecis('#ff2a55', '#ffb000'))],
      ['Okyanus', desen(gecis('#00e5ff', '#3d4bff'))],
      ['Aurora', desen(gecis('#3dff7a', '#9b3dff'))],
      ['Gökkuşağı', desen((t) => hsv(t.cx / GENISLIK).map((x) => x * 255))],
      ['WASD vurgusu', () => { const w = new Set(GRUPLAR.WASD); renkler = renkler.map((_, i) => (w.has(i) ? [255, 42, 85] : [20, 24, 60])); }],
      ['Satır satır', desen((t) => hsv(t.y / 5, 0.85).map((x) => x * 255))],
      ['Hepsini söndür', () => { renkler = renkler.map(() => [0, 0, 0]); }],
    ];

    const uygula = el('button', { class: 'dugme ana', onclick: async (ev) => {
      const r = await yaz('tusRenkleriYaz', { renkler: renkler.map((c) => c.map((x) => Math.round(x))), kaydet: true }, { dugme: ev.currentTarget, basari: 'Tuş renkleri yazıldı, "Özel" efekt seçildi ve kaydedildi.' });
      if (r.ok) yenidenOku();
    } }, 'Klavyeye uygula ve kaydet');

    govde.append(el('div', { class: 'iki-sutun' },
      el('section', { class: 'panel yigin' },
        el('div', {}, el('h2', {}, 'Fırça'), el('p', { class: 'aciklama', style: { margin: 0 } }, 'Rengi seç, sonra yukarıdaki tuşlara tıkla ya da basılı tutup üzerlerinde gezdir.')),
        el('div', { class: 'satir' }, fircaGir, palet),
        el('div', {}, el('h3', {}, 'Hazır desenler'), el('div', { class: 'satir' }, ...DESENLER.map(([ad, fn]) => el('button', { class: 'cip', onclick: fn }, ad))))),
      el('section', { class: 'panel yigin' },
        motor.canli ? not('Şu an klavyede canlı efekt çalışıyor. Boyadığın renkleri uygularsan canlı efekt durur.', null, 'uyari') : null,
        el('div', { class: 'satir' }, uygula),
        el('p', { class: 'ipucu', style: { margin: 0 } }, 'Renkler klavyenin "Özel" efektine yazılır, geri okunarak doğrulanır ve klavyenin içinde saklanır; uygulama kapalıyken de kalır. Parlaklık genel parlaklıktan gelir, "Klavyenin kendi efektleri" sekmesinden değişir.'))));
    alt.append(el('span', { class: 'ipucu' }, `${DOLU.size} tuşun her biri ayrı renk alabilir.`));
    return () => { gorunum.plaka.removeEventListener('pointerover', uzerinde); window.removeEventListener('pointerup', bitir); gorunum.kok.classList.remove('secilebilir'); };
  }

  // ------------------------------------------------------------ renk ayarı
  function renkSekmesi() {
    const RENK = { kirmizi: ['Kırmızı', '#ff0000'], turuncu: ['Turuncu', '#ff6a00'], sari: ['Sarı', '#ffd000'], yesil: ['Yeşil', '#2bff6a'], beyaz: ['Beyaz', '#ffffff'], mavi: ['Mavi', '#2f7bff'], mor: ['Mor', '#7b2ff7'], pembe: ['Pembe', '#ff5fb0'] };
    const SIRA = Object.keys(RENK);
    let desen = 'hepsi'; let ayar = { acik: true, sicaklik: 0, ton: 0 };
    const desenKaresi = () => {
      const k = new Float32Array(TOPLAM * 3);
      for (const t of TUSLAR) k.set(hex(RENK[desen === 'hepsi' ? SIRA[Math.min(SIRA.length - 1, Math.floor((t.cx / GENISLIK) * SIRA.length))] : desen][1]), t.i * 3);
      return k;
    };
    let kare = desenKaresi();
    kareFn = () => { parlaklik = motor.parlaklik; return kare; };

    // Kaydırırken saniyede en çok 25 kez gönderilir; son değer her zaman gider.
    let bekleyen = null;
    const gonder = () => { if (!bekleyen) bekleyen = setTimeout(() => { bekleyen = null; api.renkAyari(ayar); }, 40); };
    const bicim = (sol, sag) => (v) => (v === 0 ? 'Ortada' : v < 0 ? `${sol} ${-v}` : `${sag} ${v}`);
    const sicaklik = kaydirici({ etiket: 'Beyazın tonu', min: -100, max: 100, adim: 5, deger: 0, bicim: bicim('Soğuk', 'Sıcak'), girdi: (v) => { ayar.sicaklik = v / 100; gonder(); },
      aciklama: 'Klavyedeki beyaz mavi duruyorsa sağa, sarı duruyorsa sola çek.' });
    const ton = kaydirici({ etiket: 'Pembe ve yeşil dengesi', min: -100, max: 100, adim: 5, deger: 0, bicim: bicim('Pembe', 'Yeşil'), girdi: (v) => { ayar.ton = v / 100; gonder(); },
      aciklama: 'Turuncu sarıya kaçıyor ya da beyaz yeşilimsi duruyorsa sola, beyaz pembemsi duruyorsa sağa çek.' });
    const acik = anahtar({ etiket: 'Renk düzeltmesi', aciklama: 'Kapatırsan renkler klavyeye çevrilmeden gider; farkı böyle görebilirsin.', acik: true, degisti: (v) => { ayar.acik = v; gonder(); goster(); } });
    const goster = () => {
      sicaklik.ayarla(Math.round(ayar.sicaklik * 100)); ton.ayarla(Math.round(ayar.ton * 100)); acik.querySelector('input').checked = ayar.acik;
      for (const k of [sicaklik, ton]) { k.classList.toggle('etkisiz', !ayar.acik); k.querySelector('input').disabled = !ayar.acik; }
    };
    api.renkAyari().then((a) => { ayar = { ...a }; goster(); });

    const secim = el('div', { class: 'satir' });
    const dugmeleriCiz = () => secim.replaceChildren(...[['hepsi', 'Hepsi yan yana'], ...SIRA.map((id) => [id, RENK[id][0]])].map(([id, ad]) => el('button', {
      class: 'cip' + (desen === id ? ' secili' : ''), 'aria-pressed': String(desen === id),
      onclick: () => { desen = id; kare = desenKaresi(); if (motor.test) motor.testGoster(kare); secimiCiz(); },
    }, ad)));
    const kucuk = (id) => RENK[id][0].toLocaleLowerCase('tr');
    const altYazi = el('span', { class: 'ipucu' });
    const secimiCiz = () => { dugmeleriCiz(); altYazi.textContent = `${desen === 'hepsi' ? `Soldan sağa: ${SIRA.map(kucuk).join(', ')}` : `Bütün tuşlar ${kucuk(desen)}`}. Klavyende de böyle görünmeli.`; };
    secimiCiz();

    const durumSatiri = el('div', { class: 'yigin' });
    const durumCiz = () => {
      const bagli = durum.cihaz && durum.cihaz.bagli;
      durumSatiri.replaceChildren(motor.test
        ? el('div', { class: 'canli-satir' }, el('span', { class: 'canli-isaret' }, 'Test renkleri klavyede'), el('button', { class: 'dugme kucuk', onclick: () => motor.testBitir() }, 'Testi bitir'))
        : el('button', { class: 'dugme ana genis', disabled: !bagli, onclick: () => motor.testGoster(kare) }, 'Test renklerini klavyede göster'),
      el('p', { class: 'ipucu', style: { margin: 0 } }, motor.test ? 'Bitirince ya da bu sekmeden çıkınca klavye önceki ışığına döner.' : bagli ? 'Resimdeki renkler klavyende yanar. Klavyeye ve ekrana bakıp karşılaştır.' : 'Klavye bağlanınca deneyebilirsin.'));
    };
    durumCiz();

    govde.append(
      el('section', { class: 'sahne renk-masasi' },
        el('div', { class: 'renk-klavye' }, gorunum.kok, altYazi, secim,
          el('div', { class: 'renk-bilgi' },
            el('div', {}, el('h3', {}, 'Neden gerekiyor?'), el('p', { class: 'ipucu' }, 'Klavyedeki ışıklar renkleri ekran gibi karıştırmaz. Renk olduğu gibi gönderilirse turuncu sarıya, beyaz maviye kayar; ateş sarı, gece yağmuru mor görünür.')),
            el('div', {}, el('h3', {}, 'Nerede geçerli?'), el('p', { class: 'ipucu' }, 'Canlı efektlerde, klavyenin kendi efektleri için seçtiğin renkte ve tek tek boyadığın tuşlarda. Klavyenin kendi gökkuşağı efektlerinde renkleri klavye seçer, bu ayar onlara uygulanmaz.'),
              el('p', { class: 'ipucu' }, 'Klavyeye kalıcı kaydettiğin bir rengi yeni ayarla saklamak için yeniden kaydet.')))),
        el('div', { class: 'yigin' },
          el('div', {}, el('h2', {}, 'Klavyenin renklerini ekrana eşitle'),
            el('p', { class: 'aciklama', style: { margin: 0 } }, 'Uygulama renkleri klavyenin ışığına göre kendiliğinden çevirir. Hâlâ fark görüyorsan test renklerini aç ve iki kaydırıcıyla eşitle; değişiklik klavyede hemen görünür.')),
          durumSatiri, sicaklik, ton, acik,
          el('div', { class: 'satir' }, el('button', { class: 'dugme kucuk', onclick: () => { ayar = { acik: true, sicaklik: 0, ton: 0 }; goster(); gonder(); } }, 'Varsayılana dön')))));
    const birak1 = motor.dinle(durumCiz); const birak2 = abone(durumCiz);
    return () => { birak1(); birak2(); motor.testBitir(); };
  }

  sekmeCiz();
  const birak = abone(() => { if (sekme === 'donanim' || sekme === 'boya') sekmeCiz(); });
  return () => { clearInterval(zamanlayici); if (temizleSekme) temizleSekme(); birak(); };
}
