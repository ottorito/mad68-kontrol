import { api, el, durum, abone, mm, bildir, yenidenOku, olay, isikRengi, pencere } from './ortak.js';
import { KlavyeGorunum } from './klavye-gorunum.js';
import { donanimKaresi } from './efekt-motoru.js';
import { DOLU } from './yerlesim.js';
import { motor } from './isik-motoru.js';

let EFEKTLER = [];

export function ciz(kok) {
  const gorunum = new KlavyeGorunum({ isik: true });
  const olculer = el('div', { class: 'olculer' });
  const bilgi = el('div');
  const yedekler = el('div', { class: 'yigin' });
  const gunluk = el('div');

  kok.append(
    el('header', { class: 'sayfa-bas' },
      el('div', {}, el('h1', {}, 'MAD68 HE'),
        el('p', {}, 'Klavyendeki ayarlar burada, klavyeden okunduğu haliyle. Değiştirmek için soldaki bölümleri kullan.'))),
    el('div', { class: 'sahne' }, gorunum.kok),
    olculer,
    el('div', { class: 'iki-sutun' },
      el('div', {}, el('section', { class: 'panel' }, el('h2', {}, 'Son işlemler'),
        el('p', { class: 'aciklama' }, 'Her yazma işleminden sonra değer klavyeden geri okunur. Sonuç burada görünür.'), gunluk)),
      el('div', {},
        el('section', { class: 'panel' }, el('h2', {}, 'Cihaz'), bilgi),
        el('section', { class: 'panel' }, el('h2', {}, 'Yedekler'),
          el('p', { class: 'aciklama' }, 'Uygulama klavyeye ilk bağlandığında fabrika durumundaki ayarları "orijinal-ayarlar" olarak kaydeder.'),
          yedekler))),
  );

  api.efektler().then((r) => { EFEKTLER = r.efektler; guncelle(); });

  // Canlı efekt sürüyorsa önizleme motorun karelerini gösterir, yoksa
  // klavyenin kendi efektinin yaklaşık önizlemesini.
  let kare = 0;
  let canliAbone = null;
  const dongu = (zaman) => {
    const v = durum.veri;
    if (v && !canliAbone && pencere.gorunur) gorunum.renkler(donanimKaresi(v.isik.efekt, zaman / 1000, { renk: isikRengi(v.isik), hiz: v.isik.hiz, tuslar: v.renkler }), v.isik.parlaklik / 210);
    kare = requestAnimationFrame(dongu);
  };
  kare = requestAnimationFrame(dongu);
  const canliIzle = () => {
    if (motor.canli && !canliAbone) canliAbone = motor.izle((k, z) => { if (k) gorunum.renkler(k, motor.parlaklik, z.basili); });
    if (!motor.canli && canliAbone) { canliAbone(); canliAbone = null; }
    guncelle();
  };
  const birak3 = motor.dinle(canliIzle);

  function guncelle() {
    const v = durum.veri; const c = durum.cihaz;
    olculer.replaceChildren();
    bilgi.replaceChildren();
    if (!v || !c) {
      olculer.append(el('div', { class: 'olcu' }, el('span', { class: 'olcu-deger' }, '—'), el('span', { class: 'olcu-ad' }, 'Klavye bağlanınca ayarlar burada görünür')));
      return;
    }
    const dolu = [...DOLU];
    const tet = dolu.map((i) => v.tetikleme[i]);
    const sayim = {}; tet.forEach((x) => { sayim[x] = (sayim[x] || 0) + 1; });
    const enCok = +Object.entries(sayim).sort((a, b) => b[1] - a[1])[0][0];
    const farkli = dolu.filter((i) => v.tetikleme[i] !== enCok).length;
    const rtAcik = dolu.filter((i) => v.rt[i].acik).length;
    const efekt = EFEKTLER.find((e) => e.no === v.isik.efekt);
    const makroDolu = v.makrolar.filter((m) => m.bayt).length;
    const olcu = (d, a) => el('div', { class: 'olcu' }, el('span', { class: 'olcu-deger' }, d), el('span', { class: 'olcu-ad' }, a));
    olculer.append(
      olcu(mm(enCok), farkli ? `Tetikleme noktası, ${farkli} tuş farklı` : 'Tüm tuşlarda tetikleme noktası'),
      olcu(rtAcik ? `${rtAcik}/68` : 'Kapalı', 'Rapid Trigger açık tuş'),
      motor.canli
        ? olcu(motor.sahneAdi, `Canlı efekt, parlaklık %${Math.round(motor.parlaklik * 100)}`)
        : olcu(efekt ? efekt.ad : 'Efekt ' + v.isik.efekt, `Işık, parlaklık %${Math.round((v.isik.parlaklik / 210) * 100)}`),
      olcu(`${makroDolu}/${v.makroSayisi}`, 'Dolu makro yuvası'),
    );
    const satir = (a, b) => el('tr', {}, el('td', { style: { color: 'var(--ikincil)', width: '42%' } }, a), el('td', {}, b));
    bilgi.append(el('table', { class: 'tablo' },
      satir('Model', 'MADLIONS MAD68 HE RGB'),
      satir('Üretici', c.uretici || '—'),
      satir('USB kimliği', `${c.vid.toString(16).toUpperCase().padStart(4, '0')}:${c.pid.toString(16).toUpperCase().padStart(4, '0')}`),
      satir('Ayar protokolü', `Sürüm ${c.protokol} (doğrulanmış sürüm 9)`),
      satir('Ayar yazma', c.yazilabilir ? 'Açık' : 'Kapalı: ' + c.neden),
      satir('Katman sayısı', '4 (Win temel, Win Fn, Mac temel, Mac Fn)'),
      satir('Makro alanı', `${v.makroSayisi} yuva, ${v.makroBoyutu} bayt`)));
  }

  async function yedekListesi() {
    const liste = await api.yedekler();
    yedekler.replaceChildren(
      el('div', { class: 'satir' },
        el('button', { class: 'dugme ana', onclick: async (e) => {
          const b = e.currentTarget; b.classList.add('mesgul');
          const r = await api.yedekAl(); b.classList.remove('mesgul');
          r.ok ? bildir('Yedek kaydedildi.', 'ok') : bildir(r.hata, 'hata'); yedekListesi();
        } }, 'Şimdi yedek al'),
        el('button', { class: 'dugme', onclick: () => api.klasorAc() }, 'Klasörü aç')),
      ...liste.slice(0, 6).map((y) => el('div', { class: 'satir', style: { justifyContent: 'space-between' } },
        el('div', {}, el('div', { style: { fontWeight: 600 } }, y.ad.replace('.json', '')),
          el('div', { class: 'ipucu' }, new Date(y.zaman).toLocaleString('tr-TR'))),
        el('button', { class: 'dugme kucuk', onclick: async (e) => {
          if (!confirm(`"${y.ad}" yedeği klavyeye geri yüklensin mi? Şu anki tetikleme, ışık, makro ve tuş atamaları bu yedektekilerle değiştirilir.`)) return;
          const b = e.currentTarget; b.classList.add('mesgul');
          const r = await api.yaz('yedektenYukle', { dosya: y.dosya }); b.classList.remove('mesgul');
          if (r.ok) { bildir('Yedek geri yüklendi: ' + r.sonuc.join(', ') + '.', 'ok', 7000); yenidenOku(); } else bildir(r.hata, 'hata', 8000);
        } }, 'Geri yükle'))));
  }

  function gunlukCiz(liste) {
    gunluk.replaceChildren(liste.length
      ? el('table', { class: 'tablo' }, ...liste.slice(0, 12).map((g) => el('tr', {},
        el('td', { style: { width: '74px', color: 'var(--ikincil)' } }, new Date(g.zaman).toLocaleTimeString('tr-TR')),
        el('td', {}, el('div', { style: { fontWeight: 600 } }, g.ad), el('div', { class: 'ipucu' }, g.mesaj)),
        el('td', { style: { textAlign: 'right' } }, el('span', { class: 'rozet ' + (g.ok ? 'calisiyor' : 'yok') }, g.ok ? 'Doğrulandı' : 'Başarısız')))))
      : el('p', { class: 'ipucu' }, 'Bu oturumda henüz klavyeye bir şey yazılmadı.'));
  }

  api.gunluk().then(gunlukCiz);
  const birak2 = olay('gunluk', gunlukCiz);
  yedekListesi();
  const birak = abone(guncelle);
  canliIzle();
  return () => { cancelAnimationFrame(kare); birak(); birak2(); birak3(); if (canliAbone) canliAbone(); };
}
