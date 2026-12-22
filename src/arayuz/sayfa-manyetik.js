import { api, el, durum, abone, bildir, yaz, kaydirici, sekmeler, yenidenOku, anahtar, rozet, mm, temaRengi } from './ortak.js';
import { KlavyeGorunum } from './klavye-gorunum.js';
import { GRUPLAR, DOLU, tusAdi, indeks, TUSLAR } from './yerlesim.js';

let sekme = 'tetik';
let kaydedilmemis = false; // RAM'e yazıldı ama flash'a kaydedilmedi

const HAZIR = {
  'Rekabetçi FPS': { aciklama: 'WASD 0,30 mm, Rapid Trigger 0,10 mm; diğer tuşlar 1,20 mm.', fn: (i) => (GRUPLAR.WASD.includes(i) ? [0.3, true, 0.1, 0.1] : [1.2, true, 0.5, 0.5]) },
  'Ritim oyunu': { aciklama: 'Tüm tuşlar 0,80 mm, Rapid Trigger 0,15 mm.', fn: () => [0.8, true, 0.15, 0.15] },
  'Yazı yazma': { aciklama: 'Tüm tuşlar 2,00 mm, Rapid Trigger kapalı; kazara basmalar azalır.', fn: () => [2.0, false, 0.5, 0.5] },
  'Dengeli': { aciklama: 'Tüm tuşlar 1,20 mm, Rapid Trigger 0,50 mm (klavyenin geldiği ayara yakın).', fn: () => [1.2, true, 0.5, 0.5] },
};

export function ciz(kok) {
  const gorunum = new KlavyeGorunum({ secim: 'coklu' });
  const alt = el('div', { class: 'sahne-alt' });
  const govde = el('div');
  const uyari = el('div', { class: 'uyari-serit', hidden: true });
  let temizleSekme = null;

  kok.append(
    el('header', { class: 'sayfa-bas' }, el('div', {}, el('h1', {}, 'Manyetik ayarlar'),
      el('p', {}, 'Her tuşun ne kadar derinde tetikleneceğini, Rapid Trigger hassasiyetini ve oyun özelliklerini ayarla. Her özelliğin ne işe yaradığı Rehber bölümünde.'))),
    sekmeler([['tetik', 'Tetikleme ve Rapid Trigger'], ['gelismis', 'SOCD ve gelişmiş tuşlar'], ['test', 'Canlı tuş testi'], ['genel', 'Genel anahtarlar']], sekme, (s) => { sekme = s; sekmeCiz(); }),
    uyari,
    el('div', { class: 'sahne' }, gorunum.kok, alt),
    govde,
  );

  function uyariGoster() {
    uyari.hidden = !kaydedilmemis;
    uyari.replaceChildren(el('span', {}, 'Tetikleme ve Rapid Trigger ayarları klavyede çalışıyor ama henüz kalıcı değil. Klavyeyi çıkarırsan eski haline döner.'),
      el('button', { class: 'dugme kucuk ana', onclick: (e) => kaliciKaydet(e.currentTarget) }, 'Kalıcı kaydet'));
  }

  async function kaliciKaydet(dugme) {
    const v = durum.veri; if (!v) return;
    const r1 = await yaz('tetiklemeYaz', { liste: v.tetikleme, kalici: true }, { dugme, basari: 'Tetikleme noktaları kalıcı kaydedildi.' });
    if (!r1.ok) return;
    const r2 = await yaz('rtYaz', { liste: v.rt, kalici: true }, { dugme, basari: 'Tetikleme ve Rapid Trigger klavyenin belleğine kalıcı kaydedildi ve doğrulandı.' });
    if (r2.ok) { kaydedilmemis = false; uyariGoster(); }
  }

  function sekmeCiz() {
    if (temizleSekme) temizleSekme();
    govde.replaceChildren(); alt.replaceChildren();
    gorunum.on('secim', null); gorunum.etiketler(null); gorunum.isaretler(null);
    for (const t of TUSLAR) gorunum.derinlik(t.i, 0);
    gorunum.secimTuru = { tetik: 'coklu', gelismis: 'tek', test: 'tek', genel: 'yok' }[sekme];
    gorunum.secimAyarla([]);
    temizleSekme = ({ tetik: tetikSekmesi, gelismis: gelismisSekmesi, test: testSekmesi, genel: genelSekmesi }[sekme])() || null;
  }

  // ------------------------------------------------------------------ tetikleme
  function tetikSekmesi() {
    const v = durum.veri;
    if (!v) { govde.append(el('p', { class: 'aciklama' }, 'Klavye bağlanınca ayarlar burada görünür.')); return null; }
    const tet = [...v.tetikleme];
    const rt = v.rt.map((r) => ({ ...r }));
    let secili = new Set();

    const etiketle = () => {
      gorunum.etiketler((i) => (DOLU.has(i) ? tet[i].toFixed(2).replace('.', ',') : ''));
      gorunum.isaretler((i) => (rt[i] && rt[i].acik ? 'isaret-a' : null));
    };
    etiketle();

    const sag = el('div', { class: 'yigin' });
    const kesit = el('div');
    const ilk = () => [...secili][0];

    const panelCiz = () => {
      sag.replaceChildren();
      if (!secili.size) {
        sag.append(el('section', { class: 'panel' }, el('h2', {}, 'Tuş seç'),
          el('p', { class: 'aciklama' }, 'Yukarıdaki klavyede ayarlamak istediğin tuşlara tıkla ya da basılı tutup üzerlerinde gezdir. Hazır grupları da kullanabilirsin.'),
          el('p', { class: 'ipucu', style: { margin: 0 } }, 'Tuşların üstündeki sayı tetikleme noktasıdır (mm). Alttaki nokta, o tuşta Rapid Trigger açık demek.')));
        kesitCiz(1.2, { acik: true, basma: 0.5, birakma: 0.5 });
        return;
      }
      const i0 = ilk(); const r0 = rt[i0];
      const herBiri = (fn) => { for (const i of secili) fn(i); etiketle(); kesitCiz(tet[i0], rt[i0]); };
      let ayri = Math.abs(r0.basma - r0.birakma) > 0.001;
      const rtGovde = el('div', { class: 'yigin' });
      const rtCiz = () => {
        rtGovde.replaceChildren();
        if (!rt[i0].acik) return;
        if (!ayri) {
          rtGovde.append(kaydirici({ etiket: 'Hassasiyet', min: 0.1, max: 2, adim: 0.01, deger: rt[i0].basma, bicim: mm, aciklama: 'Tuş bu kadar yükselince bırakılmış, bu kadar inince yeniden basılmış sayılır.', girdi: (x) => herBiri((i) => { rt[i].basma = x; rt[i].birakma = x; }) }));
        } else {
          rtGovde.append(
            kaydirici({ etiket: 'Basma hassasiyeti', min: 0.1, max: 2, adim: 0.01, deger: rt[i0].basma, bicim: mm, aciklama: 'Yükselen tuş bu kadar aşağı inince yeniden basılmış sayılır.', girdi: (x) => herBiri((i) => { rt[i].basma = x; }) }),
            kaydirici({ etiket: 'Bırakma hassasiyeti', min: 0.1, max: 2, adim: 0.01, deger: rt[i0].birakma, bicim: mm, aciklama: 'Basılı tuş bu kadar yukarı çıkınca bırakılmış sayılır.', girdi: (x) => herBiri((i) => { rt[i].birakma = x; }) }));
        }
        rtGovde.append(el('button', { class: 'dugme hayalet kucuk', style: { justifySelf: 'start' }, onclick: () => { ayri = !ayri; if (!ayri) herBiri((i) => { rt[i].birakma = rt[i].basma; }); rtCiz(); } },
          ayri ? 'Basma ve bırakmayı birlikte ayarla' : 'Basma ve bırakmayı ayrı ayarla'));
      };
      rtCiz();
      const uygula = el('button', { class: 'dugme ana', onclick: async (e) => {
        const r1 = await yaz('tetiklemeYaz', { liste: tet, kalici: false }, { dugme: e.currentTarget, basari: 'Tetikleme noktaları yazıldı.' });
        if (!r1.ok) return;
        const r2 = await yaz('rtYaz', { liste: rt, kalici: false }, { dugme: e.currentTarget, basari: 'Klavyede şimdi çalışıyor ve geri okunarak doğrulandı. Kalıcı olması için "Kalıcı kaydet"e bas.' });
        if (r2.ok) { kaydedilmemis = true; uyariGoster(); await yenidenOku(); }
      } }, 'Klavyeye uygula');
      sag.append(el('section', { class: 'panel yigin' },
        el('div', {}, el('h2', {}, secili.size === 1 ? `${tusAdi(i0)} tuşu` : `${secili.size} tuş seçili`),
          secili.size > 1 ? el('p', { class: 'ipucu', style: { margin: 0 } }, 'Değişiklik seçili tüm tuşlara uygulanır.') : null),
        kaydirici({ etiket: 'Tetikleme noktası', min: 0.1, max: 3.4, adim: 0.01, deger: tet[i0], bicim: mm, aciklama: 'Küçük değer: hafif dokunuşta basar. Büyük değer: derine basmak gerekir.', girdi: (x) => herBiri((i) => { tet[i] = x; }) }),
        el('hr', { class: 'ayrac', style: { margin: 0 } }),
        anahtar({ etiket: 'Rapid Trigger', aciklama: 'Tuş, sabit bir noktaya değil hareket yönüne göre basılır/bırakılır.', acik: r0.acik, degisti: (a) => { herBiri((i) => { rt[i].acik = a; }); rtCiz(); } }),
        rtGovde,
        el('div', { class: 'satir' }, uygula, el('button', { class: 'dugme', onclick: (e) => kaliciKaydet(e.currentTarget) }, 'Kalıcı kaydet')),
      ));
      kesitCiz(tet[i0], rt[i0]);
    };

    // Tuş kesiti: tetikleme ve RT bölgelerini gösteren çizim
    function kesitCiz(apc, r) {
      const Y = (d) => 40 + (d / 3.4) * 190;
      const svg = `<svg class="kesit" viewBox="0 0 420 260" role="img" aria-label="Tuş yolu: tetikleme ${apc.toFixed(2)} mm">
        <rect x="40" y="40" width="120" height="190" rx="10" fill="var(--yuzey-2)" stroke="var(--cizgi)"/>
        <rect x="52" y="${Y(0) - 30}" width="96" height="30" rx="7" fill="var(--yuzey-4)" stroke="var(--cizgi-2)"/>
        <rect x="88" y="${Y(0)}" width="24" height="${Y(apc) - Y(0)}" fill="var(--vurgu-yazi)" opacity=".18"/>
        <line x1="30" x2="170" y1="${Y(apc)}" y2="${Y(apc)}" stroke="var(--vurgu-yazi)" stroke-width="2.5"/>
        <text x="182" y="${Y(apc) + 5}" font-size="14" font-weight="650" fill="var(--vurgu-yazi)">Tetikleme ${apc.toFixed(2).replace('.', ',')} mm</text>
        ${r && r.acik ? `<path d="M120 ${Y(apc) + 26} v-14 l-5 6 m5 -6 l5 6" stroke="var(--olumlu)" stroke-width="2" fill="none"/>
        <text x="182" y="${Y(apc) + 30}" font-size="13" fill="var(--olumlu)">Bırakma: ${r.birakma.toFixed(2).replace('.', ',')} mm yukarı çıkınca</text>
        <path d="M80 ${Y(apc) + 44} v14 l-5 -6 m5 6 l5 -6" stroke="var(--olumsuz)" stroke-width="2" fill="none"/>
        <text x="182" y="${Y(apc) + 54}" font-size="13" fill="var(--olumsuz)">Yeniden basma: ${r.basma.toFixed(2).replace('.', ',')} mm inince</text>` : `<text x="182" y="${Y(apc) + 30}" font-size="13" fill="var(--ikincil)">Rapid Trigger kapalı: aynı noktadan bırakılır</text>`}
        <text x="182" y="${Y(0) + 4}" font-size="12" fill="var(--silik)">0 mm (serbest)</text>
        <text x="182" y="${Y(3.4) + 4}" font-size="12" fill="var(--silik)">3,40 mm (dip)</text>
      </svg>`;
      kesit.innerHTML = svg;
    }

    gorunum.on('secim', (s) => { secili = new Set([...s].filter((i) => DOLU.has(i))); panelCiz(); });
    const gruplar = el('div', { class: 'satir' }, ...Object.keys(GRUPLAR).map((g) => el('button', { class: 'cip', onclick: () => gorunum.secimAyarla(GRUPLAR[g]) }, g)),
      el('button', { class: 'cip', onclick: () => gorunum.secimAyarla([]) }, 'Seçimi temizle'));
    alt.append(gruplar);

    const hazir = el('section', { class: 'panel yigin' }, el('h2', {}, 'Hazır profiller'),
      el('p', { class: 'aciklama', style: { margin: 0 } }, 'Profil tabloyu doldurur; klavyeye yazmak için sonra "Klavyeye uygula"ya bas.'),
      ...Object.entries(HAZIR).map(([ad, h]) => el('div', { class: 'satir', style: { justifyContent: 'space-between' } },
        el('div', {}, el('div', { style: { fontWeight: 600 } }, ad), el('div', { class: 'ipucu' }, h.aciklama)),
        el('button', { class: 'dugme kucuk', onclick: () => {
          for (const i of DOLU) { const [a, on, b, c] = h.fn(i); tet[i] = a; rt[i] = { acik: on, basma: b, birakma: c }; }
          etiketle(); gorunum.secimAyarla([...DOLU]); bildir(`"${ad}" profili tabloya yüklendi. Uygulamak için "Klavyeye uygula".`);
        } }, 'Yükle'))));

    govde.append(el('div', { class: 'iki-sutun' }, el('div', {}, el('section', { class: 'panel' }, el('h2', {}, 'Tuş kesiti'), kesit), hazir), sag));
    panelCiz();
    return null;
  }

  // ------------------------------------------------------------------ gelişmiş
  function gelismisSekmesi() {
    const v = durum.veri;
    if (!v) { govde.append(el('p', { class: 'aciklama' }, 'Klavye bağlanınca ayarlar burada görünür.')); return null; }
    let duzenle = null; // { no, mod, tus1, tus2, rsMesafe, rt, secilen: 1|2 }
    const isaretle = () => gorunum.isaretler((i) => {
      if (duzenle) return duzenle.tus1 && indeks(...duzenle.tus1) === i ? 'isaret-a' : duzenle.tus2 && indeks(...duzenle.tus2) === i ? 'isaret-b' : null;
      return v.gelismis.some((g) => g.mod && (indeks(...g.tus1) === i || indeks(...g.tus2) === i)) ? 'isaret-a' : null;
    });
    const sol = el('section', { class: 'panel' });
    const sag = el('div', { class: 'yigin' });
    const MODLAR = [[2, 'Son basılan kazanır', 'Snap Tap / Razer Snap Tap gibi. İki tuş birlikte basılıysa son basılan geçerli olur; onu bırakınca diğeri devam eder.'],
      [3, '1. tuş öncelikli', 'İkisi birden basılıysa her zaman 1. tuş geçerli.'],
      [4, '2. tuş öncelikli', 'İkisi birden basılıysa her zaman 2. tuş geçerli.'],
      [5, 'Nötr', 'İkisi birden basılıysa hiçbiri gönderilmez (karakter durur).'],
      [1, 'Derin basan kazanır (RS)', 'İki tuştan hangisi daha derine basılıysa o geçerli olur. Analog önceliktir.']];
    const modAdi = (m) => (MODLAR.find((x) => x[0] === m) || [0, m === 6 ? 'Bırakınca tetikle (OKS)' : 'Mod ' + m])[1];

    const listeCiz = () => {
      const aktifler = v.gelismis.filter((g) => g.mod);
      sol.replaceChildren(el('div', { class: 'panel-bas' }, el('h2', {}, 'SOCD ve hızlı geçiş'), rozet('calisiyor')),
        el('p', { class: 'aciklama' }, 'Karşıt iki tuş (örneğin A ve D) aynı anda basılı olduğunda hangisinin geçerli olacağını belirler. Klavyede 20 yuva var.'),
        aktifler.length ? el('table', { class: 'tablo' }, el('tr', {}, el('th', {}, 'Yuva'), el('th', {}, 'Tuşlar'), el('th', {}, 'Davranış'), el('th', {})),
          ...aktifler.map((g) => el('tr', {}, el('td', {}, String(g.no + 1)),
            el('td', { style: { fontWeight: 600 } }, `${tusAdi(indeks(...g.tus1))} + ${tusAdi(indeks(...g.tus2))}`),
            el('td', {}, modAdi(g.mod)),
            el('td', { style: { textAlign: 'right', whiteSpace: 'nowrap' } },
              el('button', { class: 'dugme kucuk', onclick: () => { duzenle = { ...g, secilen: 1 }; duzenleCiz(); } }, 'Düzenle'), ' ',
              el('button', { class: 'dugme kucuk tehlike', onclick: async (e) => {
                if (!confirm(`${tusAdi(indeks(...g.tus1))} + ${tusAdi(indeks(...g.tus2))} SOCD ayarı kaldırılsın mı?`)) return;
                const r = await yaz('gelismisYaz', { no: g.no, mod: 0, kimlik: 0, rsMesafe: 0, gapc: 0, rt: 0, tus1: [0, 0], tus2: [0, 0], katman: 0 }, { dugme: e.currentTarget, basari: 'Kaldırıldı ve doğrulandı.' });
                if (r.ok) await yenidenOku();
              } }, 'Kaldır')))))
          : el('p', { class: 'ipucu' }, 'Henüz bir SOCD ayarı yok.'),
        el('div', { class: 'satir', style: { marginTop: '14px' } }, el('button', { class: 'dugme ana', onclick: () => {
          const bos = v.gelismis.find((g) => !g.mod);
          if (!bos) { bildir('20 yuvanın hepsi dolu. Önce birini kaldır.', 'hata'); return; }
          duzenle = { no: bos.no, mod: 2, tus1: null, tus2: null, rsMesafe: 30, rt: 1, gapc: 0, katman: 0, kimlik: 0, secilen: 1 }; duzenleCiz();
        } }, 'Yeni SOCD ekle')));
      isaretle();
    };

    const duzenleCiz = () => {
      sag.replaceChildren();
      isaretle();
      if (!duzenle) { sag.append(ikincilBilgiler()); return; }
      const d = duzenle;
      gorunum.on('secim', (s) => {
        const i = [...s][0]; if (i === undefined || !DOLU.has(i)) return;
        const konum = [Math.floor(i / 15), i % 15];
        if (d.secilen === 1) { d.tus1 = konum; d.secilen = 2; } else { d.tus2 = konum; d.secilen = 1; }
        duzenleCiz();
      });
      const tusKutu = (n) => el('button', { class: 'cip' + (d.secilen === n ? ' secili' : ''), onclick: () => { d.secilen = n; duzenleCiz(); } },
        `${n}. tuş: ${d['tus' + n] ? tusAdi(indeks(...d['tus' + n])) : 'seç'}`);
      const modSec = el('div', { class: 'yigin', style: { gap: '6px' } }, ...MODLAR.map(([m, ad, ac]) => el('label', { class: 'anahtar-satir', style: { padding: '8px 0' } },
        el('span', { class: 'anahtar-metin' }, el('span', { class: 'anahtar-ad' }, ad), el('span', { class: 'ipucu' }, ac)),
        el('input', { type: 'radio', name: 'mod', checked: d.mod === m, onchange: () => { d.mod = m; duzenleCiz(); } }))));
      sag.append(el('section', { class: 'panel yigin' },
        el('h2', {}, `Yuva ${d.no + 1}`),
        el('p', { class: 'aciklama', style: { margin: 0 } }, 'İki tuş seç: önce aşağıdan hangisini seçeceğini işaretle, sonra yukarıdaki klavyede tuşa tıkla.'),
        el('div', { class: 'satir' }, tusKutu(1), tusKutu(2)),
        modSec,
        d.mod === 1 ? kaydirici({ etiket: 'Geçiş mesafesi', min: 0.1, max: 2, adim: 0.01, deger: (d.rsMesafe || 30) / 100, bicim: mm, girdi: (x) => { d.rsMesafe = Math.round(x * 100); } }) : null,
        el('div', { class: 'satir' },
          el('button', { class: 'dugme ana', onclick: async (e) => {
            if (!d.tus1 || !d.tus2) { bildir('Önce iki tuşu da seç.', 'hata'); return; }
            if (indeks(...d.tus1) === indeks(...d.tus2)) { bildir('İki farklı tuş seçmelisin.', 'hata'); return; }
            const r = await yaz('gelismisYaz', { no: d.no, mod: d.mod, kimlik: d.kimlik || 0, rsMesafe: d.rsMesafe || 30, gapc: d.gapc || 0, rt: d.rt ?? 1, tus1: d.tus1, tus2: d.tus2, katman: d.katman || 0 },
              { dugme: e.currentTarget, basari: `${tusAdi(indeks(...d.tus1))} + ${tusAdi(indeks(...d.tus2))} kaydedildi ve doğrulandı.` });
            if (r.ok) { duzenle = null; gorunum.on('secim', null); await yenidenOku(); }
          } }, 'Klavyeye kaydet'),
          el('button', { class: 'dugme', onclick: () => { duzenle = null; gorunum.on('secim', null); gorunum.secimAyarla([]); duzenleCiz(); } }, 'Vazgeç'))));
    };

    const ikincilBilgiler = () => {
      const dksDolu = v.dks.filter((x) => x.eylemler.some((e) => e.durum || e.kod)).length;
      const mtDolu = v.modTap.filter((x) => x.dokun || x.basiliTut).length;
      const satir = (ad, r, metin) => el('div', { style: { padding: '12px 0', borderBottom: '1px solid var(--cizgi)' } },
        el('div', { class: 'satir', style: { justifyContent: 'space-between' } }, el('span', { style: { fontWeight: 600 } }, ad), r), el('p', { class: 'ipucu', style: { margin: '4px 0 0' } }, metin));
      return el('section', { class: 'panel' }, el('h2', {}, 'Diğer gelişmiş tuşlar'),
        satir('DKS (dinamik tuş vuruşu)', rozet('okuma'), `Klavyedeki 16 DKS yuvası okunuyor (${dksDolu} dolu). Bir yuvanın hangi fiziksel tuşa bağlandığı protokolde henüz çözülmediği için düzenleme kapalı; yanlış yazma tuşu kullanılamaz hale getirebilir.`),
        satir('Mod Tap (dokun / basılı tut)', rozet('okuma'), `Klavyedeki 8 Mod Tap yuvası okunuyor (${mtDolu} dolu). DKS ile aynı nedenle düzenleme kapalı.`),
        satir('Toggle (aç/kapa tuş)', rozet('yok'), 'Bu klavyenin denetleyicisinde toggle komutu yok; üreticinin aracında da bu kartta kapalı.'),
        satir('Bırakınca tetikle (OKS)', rozet('yok'), 'Firmware bu modu tanıyor ama alan düzeni doğrulanmadığı için uygulama yazmıyor.'));
    };

    govde.append(el('div', { class: 'iki-sutun' }, sol, sag));
    alt.append(el('span', { class: 'ipucu' }, 'Noktalı tuşlar SOCD ayarına dahil.'));
    listeCiz(); duzenleCiz();
    return () => { gorunum.on('secim', null); };
  }

  // ------------------------------------------------------------------ canlı test
  function testSekmesi() {
    const v = durum.veri;
    let calisiyor = false; let zaman = null; let secili = indeks(2, 3);
    const gecmis = [];
    const tuval = el('canvas', { class: 'yol-grafik', width: 1200, height: 320 });
    const bilgi = el('div', { class: 'olculer', style: { marginBottom: 0 } });
    const hiz = el('span', { class: 'ipucu' });
    const dugme = el('button', { class: 'dugme ana' }, 'Testi başlat');
    gorunum.secimAyarla([secili]);
    gorunum.on('secim', (s) => { const i = [...s][0]; if (i !== undefined && DOLU.has(i)) { secili = i; gecmis.length = 0; } });

    let son = performance.now(); let kareSay = 0;
    async function tur() {
      if (!calisiyor) return;
      const r = await api.yolOku();
      if (!r.ok) { bildir(r.hata, 'hata'); durdur(); return; }
      const yol = r.sonuc; const apc = durum.veri ? durum.veri.tetikleme : v.tetikleme;
      for (const i of DOLU) {
        gorunum.derinlik(i, yol[i] / 3.4);
      }
      gorunum.etiketler((i) => (DOLU.has(i) && yol[i] > 0.04 ? yol[i].toFixed(2).replace('.', ',') : ''));
      gorunum.isaretler((i) => (DOLU.has(i) && yol[i] >= apc[i] ? 'isaret-b' : null));
      gecmis.push(yol[secili]); if (gecmis.length > 240) gecmis.shift();
      grafik(apc[secili]);
      bilgi.replaceChildren(
        el('div', { class: 'olcu' }, el('span', { class: 'olcu-deger' }, mm(yol[secili])), el('span', { class: 'olcu-ad' }, `${tusAdi(secili)} şu anki derinlik`)),
        el('div', { class: 'olcu' }, el('span', { class: 'olcu-deger' }, mm(apc[secili])), el('span', { class: 'olcu-ad' }, 'Tetikleme noktası')),
        el('div', { class: 'olcu' }, el('span', { class: 'olcu-deger' }, yol[secili] >= apc[secili] ? 'Basılı' : 'Serbest'), el('span', { class: 'olcu-ad' }, 'Tetikleme durumu (yalnız noktaya göre)')),
        el('div', { class: 'olcu' }, el('span', { class: 'olcu-deger' }, String(Math.max(...gecmis).toFixed(2)).replace('.', ',')), el('span', { class: 'olcu-ad' }, 'Son 8 sn en derin (mm)')));
      kareSay++;
      if (performance.now() - son > 1000) { hiz.textContent = `Saniyede ${kareSay} ölçüm`; kareSay = 0; son = performance.now(); }
      zaman = setTimeout(tur, 30);
    }
    function grafik(apc) {
      const c = tuval.getContext('2d'); const W = tuval.width; const H = tuval.height;
      c.clearRect(0, 0, W, H);
      const y = (d) => 16 + (d / 3.4) * (H - 32);
      c.strokeStyle = temaRengi('--cizgi'); c.lineWidth = 1;
      for (let d = 0; d <= 3.4; d += 0.5) { c.beginPath(); c.moveTo(0, y(d)); c.lineTo(W, y(d)); c.stroke(); }
      c.strokeStyle = temaRengi('--vurgu-yazi'); c.setLineDash([8, 6]); c.lineWidth = 2; c.beginPath(); c.moveTo(0, y(apc)); c.lineTo(W, y(apc)); c.stroke(); c.setLineDash([]);
      c.fillStyle = temaRengi('--vurgu-yazi'); c.font = '600 22px Onest'; c.fillText('Tetikleme ' + apc.toFixed(2).replace('.', ',') + ' mm', 12, y(apc) - 8);
      c.strokeStyle = temaRengi('--murekkep'); c.lineWidth = 3; c.beginPath();
      gecmis.forEach((d, n) => { const x = (n / 239) * W; n ? c.lineTo(x, y(d)) : c.moveTo(x, y(d)); }); c.stroke();
    }
    function durdur() {
      calisiyor = false; clearTimeout(zaman);
      dugme.textContent = 'Testi başlat'; dugme.classList.add('ana');
      for (const t of TUSLAR) gorunum.derinlik(t.i, 0);
      gorunum.isaretler(null); gorunum.etiketler(null);
    }
    dugme.addEventListener('click', () => {
      if (calisiyor) { durdur(); return; }
      calisiyor = true; dugme.textContent = 'Testi durdur'; dugme.classList.remove('ana'); tur();
    });
    alt.append(el('div', { class: 'satir' }, dugme, hiz));
    govde.append(el('section', { class: 'panel yigin' },
      el('div', {}, el('h2', {}, 'Tuşların gerçek derinliği'), el('p', { class: 'aciklama', style: { margin: 0 } },
        'Test açıkken klavye, her tuşun manyetik sensöründen ölçtüğü derinliği gönderir. Bir tuşa yavaşça bas: kırmızı nokta, tuşun tetikleme noktasını geçtiği an yanar. Grafiği görmek istediğin tuşa yukarıda tıkla.')),
      bilgi, tuval));
    return () => durdur();
  }

  // ------------------------------------------------------------------ genel
  function genelSekmesi() {
    const v = durum.veri;
    if (!v) { govde.append(el('p', { class: 'aciklama' }, 'Klavye bağlanınca ayarlar burada görünür.')); return null; }
    const oz = { ...v.ozellik };
    const ozAnahtar = (ad, alan, aciklama, ters = false) => anahtar({ etiket: ad, aciklama, acik: ters ? !oz[alan] : !!oz[alan], degisti: async (a, g) => {
      const eski = oz[alan]; oz[alan] = (ters ? !a : a) ? 1 : 0;
      const r = await yaz('ozellikYaz', oz, { basari: `${ad}: ${a ? 'açık' : 'kapalı'} (doğrulandı).` });
      if (!r.ok) { oz[alan] = eski; g.checked = !a; }
    } });
    const tekAnahtar = (ad, islem, deger, aciklama) => anahtar({ etiket: ad, aciklama, acik: !!deger, degisti: async (a, g) => {
      const r = await yaz(islem, { deger: a ? 1 : 0 }, { basari: `${ad}: ${a ? 'açık' : 'kapalı'} (doğrulandı).` });
      if (!r.ok) g.checked = !a;
    } });
    const ob = { ...v.oluBolge };
    govde.append(el('div', { class: 'iki-sutun' },
      el('section', { class: 'panel' }, el('h2', {}, 'Anahtarlar'), el('p', { class: 'aciklama' }, 'Değişiklik hemen klavyeye yazılır ve geri okunur.'),
        ozAnahtar('N tuş basımı (NKRO)', 'nkro', 'Aynı anda basılan tüm tuşları ayrı ayrı gönderir. Kapalıyken en fazla 6 tuş.'),
        ozAnahtar('Windows tuşunu kilitle', 'winKilit', 'Oyun sırasında yanlışlıkla masaüstüne düşmeyi önler.'),
        ozAnahtar('WASD ile okları değiştir', 'wasd', 'WASD tuşları ok gibi, oklar WASD gibi çalışır.'),
        ozAnahtar('Mac düzeni', 'mac', 'Tuş düzenini macOS için değiştirir. Windows kullanıyorsan kapalı kalsın.'),
        tekAnahtar('Oyun modu', 'oyunModuYaz', v.oyunModu, 'Firmware\'in yarışma ayarı. Bazı kısayolları devre dışı bırakabilir.'),
        tekAnahtar('Dip optimizasyonu', 'dipYaz', v.dip, 'Dibe kadar basılan tuşu her zaman basılı sayar; ağır basışta takılmaları önler.')),
      el('section', { class: 'panel yigin' }, el('h2', {}, 'Ölü bölge'),
        el('p', { class: 'aciklama', style: { margin: 0 } }, 'Tuş yolunun en üstündeki ve en altındaki küçük hareketler yok sayılır. Titreme ya da istemsiz basma varsa biraz artır.'),
        kaydirici({ etiket: 'Üst ölü bölge', min: 0, max: 0.5, adim: 0.01, deger: ob.ust, bicim: mm, girdi: (x) => { ob.ust = x; } }),
        kaydirici({ etiket: 'Alt ölü bölge', min: 0, max: 0.5, adim: 0.01, deger: ob.alt, bicim: mm, girdi: (x) => { ob.alt = x; } }),
        el('div', { class: 'satir' }, el('button', { class: 'dugme ana', onclick: async (e) => { const r = await yaz('oluBolgeYaz', ob, { dugme: e.currentTarget, basari: 'Ölü bölge yazıldı ve doğrulandı.' }); if (r.ok) yenidenOku(); } }, 'Klavyeye uygula')))));
    return null;
  }

  sekmeCiz();
  uyariGoster();
  const birak = abone(() => { if (sekme === 'gelismis' || sekme === 'genel') sekmeCiz(); });
  return () => { if (temizleSekme) temizleSekme(); birak(); };
}
