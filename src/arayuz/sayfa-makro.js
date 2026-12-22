import { el, durum, abone, bildir, yaz, yenidenOku, rozet } from './ortak.js';
import { KlavyeGorunum } from './klavye-gorunum.js';
import { KODLAR, kodAdi, OLAY_HID, DOLU, tusAdi } from './yerlesim.js';

const MAKRO_KODU = 0x7700;
const KATMANLAR = ['Katman 1 (Windows temel)', 'Katman 2 (Windows Fn)', 'Katman 3 (Mac temel)', 'Katman 4 (Mac Fn)'];
const TURLER = { dokun: 'Tuşa bas-bırak', bas: 'Tuşu basılı tut', birak: 'Tuşu bırak', bekle: 'Bekle', metin: 'Metin yaz' };
let seciliYuva = 0;

const metaOku = () => JSON.parse(localStorage.getItem('makro-meta') || '{}');
const metaYaz = (m) => localStorage.setItem('makro-meta', JSON.stringify(m));

// Ardışık metin adımlarını birleştir (klavyeden okunan biçimle karşılaştırmak için)
function normal(adimlar) {
  const out = [];
  for (const a of adimlar) {
    if (a.tur === 'metin' && out.length && out[out.length - 1].tur === 'metin') out[out.length - 1] = { tur: 'metin', metin: out[out.length - 1].metin + a.metin };
    else if (a.tur === 'metin' && !a.metin) continue;
    else out.push({ ...a });
  }
  return JSON.stringify(out);
}

function genislet(adimlar, tekrar) {
  if (tekrar.mod !== 'n' || tekrar.n <= 1) return adimlar;
  const out = [];
  for (let n = 0; n < tekrar.n; n++) {
    out.push(...adimlar);
    if (n < tekrar.n - 1 && tekrar.ara > 0) out.push({ tur: 'bekle', ms: tekrar.ara });
  }
  return out;
}

function baytBoyu(adimlar) {
  let n = 0;
  for (const a of adimlar) {
    if (a.tur === 'metin') n += a.metin.length;
    else if (a.tur === 'bekle') n += 4;
    else if (a.tur === 'ham') n += a.baytlar.length;
    else n += a.kod > 0xff ? 4 : 3;
  }
  return n;
}

export function ciz(kok) {
  const liste = el('div', { class: 'yuva-listesi' });
  const editor = el('div');
  kok.append(
    el('header', { class: 'sayfa-bas' }, el('div', {}, el('h1', {}, 'Makrolar'),
      el('p', {}, 'Bir tuşa basınca sırayla çalışacak tuş vuruşları ve beklemeler kaydet. Makrolar klavyenin kendi belleğinde saklanır; uygulama kapalıyken de çalışır.'))),
    el('div', { class: 'makro-duzen' }, el('div', {}, liste), editor),
  );

  let taslak = null; // düzenlenen makro

  function yuklenmis(yuva) {
    const v = durum.veri; const meta = metaOku()[yuva];
    const cihaz = v ? v.makrolar[yuva].adimlar : [];
    if (meta && normal(genislet(meta.adimlar, meta.tekrar)) === normal(cihaz)) return { ...meta, ad: meta.ad || '' };
    return { ad: meta ? meta.ad : '', adimlar: JSON.parse(JSON.stringify(cihaz)), tekrar: { mod: 'bir', n: 2, ara: 50 } };
  }

  function listeCiz() {
    const v = durum.veri; const meta = metaOku();
    const adet = v ? v.makroSayisi : 16;
    liste.replaceChildren(...Array.from({ length: adet }, (_, y) => {
      const dolu = v && v.makrolar[y].bayt > 0;
      const atanmis = v ? v.keymap.filter((k) => k === MAKRO_KODU + y).length : 0;
      return el('button', { class: 'yuva' + (y === seciliYuva ? ' secili' : '') + (dolu ? ' dolu' : ''), onclick: () => { seciliYuva = y; taslak = null; listeCiz(); editorCiz(); } },
        el('span', { class: 'yuva-no' }, 'M' + (y + 1)),
        el('span', { style: { minWidth: 0 } }, el('div', { class: 'yuva-ad' }, (meta[y] && meta[y].ad) || (dolu ? 'Adsız makro' : 'Boş')),
          el('div', { class: 'yuva-alt' }, dolu ? `${v.makrolar[y].adimlar.length} adım${atanmis ? `, ${atanmis} tuşta` : ''}` : 'Kullanılmıyor')));
    }));
  }

  function editorCiz() {
    const v = durum.veri;
    editor.replaceChildren();
    if (!v) { editor.append(el('p', { class: 'aciklama' }, 'Klavye bağlanınca makrolar burada görünür.')); return; }
    if (!taslak) taslak = yuklenmis(seciliYuva);
    const t = taslak;
    const adGir = el('input', { type: 'text', value: t.ad, placeholder: 'Makro adı (yalnız bu bilgisayarda saklanır)', style: { width: '100%' } });
    adGir.addEventListener('input', () => { t.ad = adGir.value; });

    // zaman çizgisi
    const toplamMs = t.adimlar.reduce((s, a) => s + (a.tur === 'bekle' ? a.ms : 12), 0) || 1;
    const renk = { dokun: '#6d79ff', bas: '#c4cad3', birak: '#5f6875', bekle: '#22262c', metin: '#3ecf8e', ham: '#ff7096' };
    const cizgi = el('div', { class: 'zaman-cizgisi', 'aria-hidden': 'true' }, ...t.adimlar.map((a) => el('span', { title: TURLER[a.tur] || a.tur, style: { flex: `${a.tur === 'bekle' ? a.ms : 12} 0 0`, background: renk[a.tur] } })));

    const adimlar = el('div', { class: 'adimlar' });
    t.adimlar.forEach((a, n) => adimlar.append(adimSatiri(a, n)));
    if (!t.adimlar.length) adimlar.append(el('p', { class: 'ipucu' }, 'Henüz adım yok. Aşağıdan ekle ya da "Tuşları kaydet" ile klavyende bas.'));

    const ekleDugme = (ad, adim) => el('button', { class: 'dugme kucuk', onclick: () => { t.adimlar.push(adim()); editorCiz(); } }, ad);

    // kayıt
    const kayitDugme = el('button', { class: 'dugme kucuk' }, '● Tuşları kaydet');
    const gecikmeSec = el('select', {}, el('option', { value: 'gercek' }, 'Gerçek gecikmeleri kaydet'), el('option', { value: 'sabit' }, 'Sabit 30 ms gecikme'), el('option', { value: 'yok' }, 'Gecikmesiz'));
    kayitDugme.addEventListener('click', () => kayit(kayitDugme, gecikmeSec.value));

    // tekrar
    const tekrarSecenek = (mod, ad, aciklama, durumRozet, etkin = true) => el('label', { class: 'anahtar-satir', style: { padding: '9px 0', opacity: etkin ? 1 : 0.6, cursor: etkin ? 'pointer' : 'not-allowed' } },
      el('span', { class: 'anahtar-metin' }, el('span', { class: 'satir' }, el('span', { class: 'anahtar-ad' }, ad), durumRozet), el('span', { class: 'ipucu' }, aciklama)),
      el('input', { type: 'radio', name: 'tekrar', disabled: !etkin, checked: t.tekrar.mod === mod, onchange: () => { t.tekrar.mod = mod; editorCiz(); } }));
    const nGir = el('input', { type: 'number', min: 2, max: 50, value: t.tekrar.n, style: { width: '80px' } });
    nGir.addEventListener('change', () => { t.tekrar.n = Math.max(2, Math.min(50, +nGir.value || 2)); editorCiz(); });
    const araGir = el('input', { type: 'number', min: 0, max: 5000, value: t.tekrar.ara, style: { width: '90px' } });
    araGir.addEventListener('change', () => { t.tekrar.ara = Math.max(0, Math.min(5000, +araGir.value || 0)); editorCiz(); });

    const yazilacak = genislet(t.adimlar, t.tekrar);
    const buBoyut = baytBoyu(yazilacak) + 1;
    const digerleri = v.makrolar.reduce((s, m, y) => (y === seciliYuva ? s : s + m.bayt + 1), 0);
    const kullanim = Math.min(1, (buBoyut + digerleri) / v.makroBoyutu);

    const kaydet = el('button', { class: 'dugme ana', onclick: async (e) => {
      if (buBoyut + digerleri > v.makroBoyutu) { bildir('Makrolar klavyenin belleğine sığmıyor. Adım ya da tekrar sayısını azalt.', 'hata'); return; }
      const r = await yaz('makroYaz', { yuva: seciliYuva, adimlar: yazilacak }, { dugme: e.currentTarget, basari: `M${seciliYuva + 1} klavyeye yazıldı ve geri okunarak doğrulandı.` });
      if (r.ok) {
        const m = metaOku(); m[seciliYuva] = { ad: t.ad, adimlar: t.adimlar, tekrar: t.tekrar }; metaYaz(m);
        taslak = null; await yenidenOku();
      }
    } }, 'Klavyeye kaydet');
    const temizle = el('button', { class: 'dugme tehlike', onclick: async (e) => {
      if (!confirm(`M${seciliYuva + 1} makrosu silinsin mi? Bu makroya atanmış tuşlar basınca hiçbir şey yapmaz.`)) return;
      const r = await yaz('makroYaz', { yuva: seciliYuva, adimlar: [] }, { dugme: e.currentTarget, basari: 'Makro silindi.' });
      if (r.ok) { const m = metaOku(); delete m[seciliYuva]; metaYaz(m); taslak = null; await yenidenOku(); }
    } }, 'Makroyu sil');

    editor.append(
      el('section', { class: 'panel yigin' },
        el('div', { class: 'panel-bas', style: { marginBottom: 0 } }, el('h2', {}, `M${seciliYuva + 1}`), el('span', { class: 'ipucu' }, `${yazilacak.length} adım, ${buBoyut} bayt`)),
        adGir, cizgi, adimlar,
        el('div', { class: 'satir' },
          ekleDugme('+ Tuş', () => ({ tur: 'dokun', kod: 0x04 })),
          ekleDugme('+ Bekleme', () => ({ tur: 'bekle', ms: 50 })),
          ekleDugme('+ Metin', () => ({ tur: 'metin', metin: '' })),
          el('span', { style: { flex: 1 } }), gecikmeSec, kayitDugme),
        el('p', { class: 'ipucu', style: { margin: 0 } }, '"Metin yaz" yalnız İngilizce harf ve sembolleri destekler. Windows Türkçe Q düzenindeyse metindeki i harfi ı olarak, bazı semboller de farklı yazılır; böyle durumlarda tuş adımlarını kullan.')),
      el('section', { class: 'panel' }, el('h2', {}, 'Tekrar'),
        tekrarSecenek('bir', 'Bir kez çal', 'Tuşa her basışta makro bir kez çalışır.', rozet('calisiyor')),
        tekrarSecenek('n', 'Belirli sayıda çal', 'Adımlar klavyeye art arda yazılır; tek basışta hepsi çalışır.', rozet('calisiyor')),
        t.tekrar.mod === 'n' ? el('div', { class: 'satir', style: { padding: '4px 0 10px' } }, el('span', {}, 'Kaç kez'), nGir, el('span', {}, 'aralarında'), araGir, el('span', {}, 'ms')) : null,
        tekrarSecenek('tut', 'Basılı tuttukça tekrarla', 'Klavyenin makro sistemi bunu desteklemiyor.', rozet('yok'), false),
        tekrarSecenek('dongu', 'Aç/kapa döngü', 'Klavyenin makro sistemi bunu desteklemiyor.', rozet('yok'), false)),
      el('section', { class: 'panel yigin' },
        el('div', { class: 'satir', style: { justifyContent: 'space-between' } }, el('span', { class: 'ipucu' }, `Makro belleği: ${buBoyut + digerleri} / ${v.makroBoyutu} bayt`)),
        el('div', { class: 'bayt-cubugu' }, el('span', { style: { width: kullanim * 100 + '%' } })),
        el('div', { class: 'satir' }, kaydet, temizle)),
      atamaPaneli(),
    );
  }

  function adimSatiri(a, n) {
    const t = taslak;
    const tur = el('select', {}, ...Object.entries(TURLER).map(([k, ad]) => el('option', { value: k, selected: a.tur === k }, ad)), a.tur === 'ham' ? el('option', { value: 'ham', selected: true }, 'Tanınmayan') : null);
    tur.addEventListener('change', () => {
      const yeni = tur.value;
      t.adimlar[n] = yeni === 'bekle' ? { tur: 'bekle', ms: 50 } : yeni === 'metin' ? { tur: 'metin', metin: '' } : { tur: yeni, kod: a.kod || 0x04 };
      editorCiz();
    });
    let deger;
    if (a.tur === 'bekle') {
      deger = el('span', { class: 'satir' }, el('input', { type: 'number', min: 0, max: 65000, value: a.ms, style: { width: '110px' }, onchange: (e) => { a.ms = Math.max(0, Math.min(65000, +e.target.value || 0)); editorCiz(); } }), 'ms');
    } else if (a.tur === 'metin') {
      deger = el('input', { type: 'text', value: a.metin, placeholder: 'Yazılacak metin', onchange: (e) => {
        const temiz = e.target.value.replace(/[^\x20-\x7e]/g, '');
        if (temiz !== e.target.value) bildir('Türkçe karakterler (ç, ğ, ı, ö, ş, ü) makro metninde kullanılamaz; çıkarıldı.', 'hata');
        a.metin = temiz; editorCiz();
      } });
    } else if (a.tur === 'ham') {
      deger = el('span', { class: 'ipucu' }, 'Bu adım başka bir araçla yazılmış; olduğu gibi korunur.');
    } else {
      const gruplar = {};
      for (const k of KODLAR) (gruplar[k.grup] ||= []).push(k);
      deger = el('select', { onchange: (e) => { a.kod = +e.target.value; editorCiz(); } },
        ...Object.entries(gruplar).map(([g, l]) => el('optgroup', { label: g }, ...l.map((k) => el('option', { value: k.kod, selected: k.kod === a.kod }, k.ad)))),
        KODLAR.some((k) => k.kod === a.kod) ? null : el('option', { value: a.kod, selected: true }, kodAdi(a.kod)));
    }
    const tasi = (d) => () => { const m = n + d; if (m < 0 || m >= t.adimlar.length) return; [t.adimlar[n], t.adimlar[m]] = [t.adimlar[m], t.adimlar[n]]; editorCiz(); };
    return el('div', { class: 'adim' }, el('span', { class: 'adim-no' }, String(n + 1)), tur, deger,
      el('span', { class: 'satir', style: { gap: '2px' } },
        el('button', { class: 'simge-dugme', 'aria-label': 'Yukarı', onclick: tasi(-1) }, '↑'),
        el('button', { class: 'simge-dugme', 'aria-label': 'Aşağı', onclick: tasi(1) }, '↓'),
        el('button', { class: 'simge-dugme', 'aria-label': 'Sil', onclick: () => { t.adimlar.splice(n, 1); editorCiz(); } }, '×')));
  }

  function kayit(dugme, gecikme) {
    const t = taslak;
    const kayitlar = []; let son = null; const basili = new Set();
    const tus = (e, tur) => {
      e.preventDefault(); e.stopPropagation();
      if (e.repeat) return;
      const kod = OLAY_HID[e.code]; if (!kod) return;
      if (tur === 'bas') basili.add(kod); else if (!basili.has(kod)) return; else basili.delete(kod);
      const simdi = performance.now();
      if (son !== null && gecikme !== 'yok') kayitlar.push({ tur: 'bekle', ms: gecikme === 'sabit' ? 30 : Math.round(simdi - son) });
      kayitlar.push({ tur, kod: kod }); son = simdi;
    };
    const asagi = (e) => tus(e, 'bas'); const yukari = (e) => tus(e, 'birak');
    window.addEventListener('keydown', asagi, true); window.addEventListener('keyup', yukari, true);
    dugme.textContent = '■ Kaydı bitir'; dugme.classList.add('kayit-yapiliyor');
    bildir('Kayıt başladı. Tuşlarına bas, bitince "Kaydı bitir"e tıkla.');
    dugme.onclick = () => {
      window.removeEventListener('keydown', asagi, true); window.removeEventListener('keyup', yukari, true);
      // Basma + hemen bırakma çiftlerini "dokun" adımına indir
      const sade = [];
      for (let i = 0; i < kayitlar.length; i++) {
        const a = kayitlar[i]; const b = kayitlar[i + 1]; const c = kayitlar[i + 2];
        if (a.tur === 'bas' && b && b.tur === 'birak' && b.kod === a.kod) { sade.push({ tur: 'dokun', kod: a.kod }); i += 1; continue; }
        if (a.tur === 'bas' && b && b.tur === 'bekle' && b.ms < 60 && c && c.tur === 'birak' && c.kod === a.kod) { sade.push({ tur: 'dokun', kod: a.kod }); i += 2; continue; }
        sade.push(a);
      }
      t.adimlar.push(...sade);
      bildir(`${sade.length} adım kaydedildi. Klavyeye yazmak için "Klavyeye kaydet".`, 'ok');
      editorCiz();
    };
  }

  function atamaPaneli() {
    const v = durum.veri;
    let katman = 1; let secili = null;
    const mini = new KlavyeGorunum({ secim: 'tek', kucuk: true });
    const bilgi = el('div', { class: 'satir' });
    const orijinal = v.orijinalKeymap;
    const ciz2 = () => {
      const taban = katman * 75;
      mini.etiketler((i) => (DOLU.has(i) && v.keymap[taban + i] >= MAKRO_KODU && v.keymap[taban + i] <= MAKRO_KODU + 15 ? 'M' + (v.keymap[taban + i] - MAKRO_KODU + 1) : ''));
      mini.isaretler((i) => (v.keymap[taban + i] === MAKRO_KODU + seciliYuva ? 'isaret-a' : null));
      bilgi.replaceChildren();
      if (secili === null) { bilgi.append(el('span', { class: 'ipucu' }, 'Makroyu atamak istediğin tuşa tıkla.')); return; }
      const simdiki = v.keymap[taban + secili];
      const eski = orijinal ? orijinal[taban + secili] : null;
      bilgi.append(
        el('span', {}, el('b', {}, tusAdi(secili)), ` tuşu bu katmanda şu an: ${kodAdi(simdiki)}`),
        el('button', { class: 'dugme ana kucuk', onclick: async (e) => {
          if (simdiki > 0x01 && simdiki !== MAKRO_KODU + seciliYuva && !confirm(`${tusAdi(secili)} tuşunun bu katmandaki görevi (${kodAdi(simdiki)}) M${seciliYuva + 1} ile değiştirilsin mi?`)) return;
          const r = await yaz('tusKoduYaz', { katman, satir: Math.floor(secili / 15), sutun: secili % 15, kod: MAKRO_KODU + seciliYuva }, { dugme: e.currentTarget, basari: `M${seciliYuva + 1}, ${tusAdi(secili)} tuşuna atandı ve doğrulandı.` });
          if (r.ok) { await yenidenOku(); }
        } }, `M${seciliYuva + 1} ata`),
        eski !== null && eski !== simdiki ? el('button', { class: 'dugme kucuk', onclick: async (e) => {
          const r = await yaz('tusKoduYaz', { katman, satir: Math.floor(secili / 15), sutun: secili % 15, kod: eski }, { dugme: e.currentTarget, basari: `${tusAdi(secili)} eski görevine (${kodAdi(eski)}) döndü.` });
          if (r.ok) await yenidenOku();
        } }, `Eski haline döndür (${kodAdi(eski)})`) : null);
    };
    mini.on('secim', (s) => { const i = [...s][0]; secili = i !== undefined && DOLU.has(i) ? i : null; ciz2(); });
    const katmanSec = el('select', {}, ...KATMANLAR.map((k, n) => el('option', { value: n, selected: n === katman }, k)));
    katmanSec.addEventListener('change', () => { katman = +katmanSec.value; ciz2(); });
    ciz2();
    return el('section', { class: 'panel yigin' },
      el('div', { class: 'panel-bas', style: { marginBottom: 0 } }, el('h2', {}, 'Tuşa ata'), katmanSec),
      el('p', { class: 'aciklama', style: { margin: 0 } }, 'Katman 2, Fn tuşunu basılı tutunca çalışan katmandır. Makroyu orada bir tuşa atarsan tuşun normal görevi bozulmaz (örneğin Fn + J).'),
      mini.kok, bilgi);
  }

  listeCiz(); editorCiz();
  return abone(() => { listeCiz(); editorCiz(); });
}
