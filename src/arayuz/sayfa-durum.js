import { el, rozet, api, olay } from './ortak.js';

// Her özelliğin bu klavyedeki gerçek durumu. "calisiyor": yazıldı ve geri
// okunarak doğrulandı. "okuma": klavyeden okunuyor ama yazılmıyor.
export const OZELLIKLER = [
  ['Manyetik', 'Tuş başına tetikleme noktası (0,10–3,40 mm)', 'calisiyor', 'Klavyeye yazılır, 75 tuşluk tablo geri okunup karşılaştırılır. Anında etkilidir; "Kalıcı kaydet" ile belleğe yazılır.'],
  ['Manyetik', 'Rapid Trigger (aç/kapa, basma ve bırakma hassasiyeti)', 'calisiyor', 'Tetikleme ile aynı şekilde yazılır ve doğrulanır.'],
  ['Manyetik', 'Ölü bölge (üst/alt)', 'calisiyor', 'Yazılır ve geri okunur.'],
  ['Manyetik', 'SOCD / Snap Tap (4 mod) ve derin basan kazanır (RS)', 'calisiyor', '20 yuva. Yazılan yuva geri okunur.'],
  ['Manyetik', 'NKRO, Win kilidi, WASD ↔ oklar, Mac düzeni', 'calisiyor', 'Yazılır ve geri okunur.'],
  ['Manyetik', 'Oyun modu, dip optimizasyonu', 'calisiyor', 'Yazılır ve geri okunur.'],
  ['Manyetik', 'Canlı tuş testi (sensör derinliği)', 'calisiyor', 'Klavyenin ölçtüğü derinlik saniyede yaklaşık 30 kez okunur.'],
  ['Manyetik', 'DKS (dinamik tuş vuruşu)', 'okuma', 'Yuvalar okunuyor. Yuvanın hangi tuşa bağlandığı protokolde çözülmediği için yazma kapalı.'],
  ['Manyetik', 'Mod Tap (dokun / basılı tut)', 'okuma', 'Aynı neden: okunuyor, yazma kapalı.'],
  ['Manyetik', 'Toggle (aç/kapa tuş)', 'yok', 'Bu denetleyicide böyle bir komut yok.'],
  ['Manyetik', 'Bırakınca tetikle (OKS)', 'yok', 'Firmware tanıyor ama alan düzeni doğrulanmadı.'],
  ['Manyetik', 'Sensör kalibrasyonu, fabrika sıfırlama, firmware güncelleme', 'yok', 'Bilerek eklenmedi: yarıda kalırsa klavyeye zarar verebilir. Bunlar için üreticinin web sürücüsünü (hub.fgg.com.cn) kullan.'],
  ['Aydınlatma', 'Canlı efektler (97 efekt) ve katman stüdyosu', 'calisiyor', 'Uygulama açıkken klavyeye saniyede 40 kare gönderilir, pencere kapalıyken de sürer. Klavyenin belleğine kaydedilemez; durdurunca klavye önceki ışığına döner ve bu geri okunarak doğrulanır.'],
  ['Aydınlatma', 'Tuşa basınca tepki veren efektler', 'calisiyor', 'Bastığın tuşun yalnız klavyedeki yeri kullanılır; ne yazdığın kaydedilmez. Yönetici olarak açılmış bir oyun ya da program öndeyken Windows tuşları uygulamaya iletmez.'],
  ['Aydınlatma', 'Basış derinliğine tepki veren efektler', 'calisiyor', 'Tuş sensörleri ışık gönderilirken aynı anda okunur.'],
  ['Aydınlatma', 'Sese tepki veren efektler', 'calisiyor', 'Bilgisayarda çalan sesi dinler, mikrofonu kullanmaz. Ses kaydedilmez, bir yere gönderilmez.'],
  ['Aydınlatma', 'Ekran rengi ve ekran yansıması', 'calisiyor', 'Ana ekranın renkleri bilgisayarda hesaplanır. Görüntü kaydedilmez, bir yere gönderilmez.'],
  ['Aydınlatma', 'Bilgisayar açılınca efekti başlatma', 'deneysel', 'Uygulama Windows\'un başlangıç listesine eklenir ve gizli başlar. Gerçek bir yeniden başlatmayla henüz denenmedi.'],
  ['Aydınlatma', 'Klavyenin 21 yerleşik efekti, renk, hız, parlaklık', 'calisiyor', 'Efekt, renk ve parlaklık geri okunarak doğrulanır. Parlaklık sınırı firmware gereği 210/255.'],
  ['Aydınlatma', 'Tuş başına renk (68 tuş)', 'calisiyor', 'Yazılır, geri okunur ve beklenen değerle karşılaştırılır. Klavye parlaklığı kendi eğrisinden geçirir; uygulama bu eğriyi bilir, kanal başına 12/255\'ten büyük sapmayı hata sayar.'],
  ['Aydınlatma', 'Renk ayarı (klavyenin renklerini ekrana eşitleme)', 'calisiyor', 'Her renk gönderilmeden önce klavyenin LED ışığına göre çevrilir. Bu klavyede 837 renk yazılıp geri okundu, hepsi beklenen değerde çıktı. LED\'in türü bilinmediği için son ince ayar iki kaydırıcıyla, gözle yapılır. Klavyenin kendi gökkuşağı efektlerine uygulanmaz.'],
  ['Aydınlatma', 'Aydınlatmayı kalıcı kaydetme', 'calisiyor', 'Klavyenin ışık kaydetme komutu gönderilir.'],
  ['Aydınlatma', 'Yerleşik efektlerde yön seçimi', 'yok', 'Firmware yön parametresi almıyor; yönlü efektler ayrı efekt olarak var. Canlı efektlerde yön seçilebilir.'],
  ['Makro', 'Makro kaydı, düzenleme, beklemeler (16 yuva, 7148 bayt)', 'calisiyor', 'Makro belleği yazılır ve bayt bayt geri okunur. Diğer yuvalar korunur.'],
  ['Makro', 'Makroyu tuşa atama (4 katman)', 'calisiyor', 'Tuş kodu yazılır ve geri okunur. Orijinal göreve tek tıkla dönülebilir.'],
  ['Makro', 'Belirli sayıda tekrar', 'calisiyor', 'Adımlar art arda yazılarak yapılır.'],
  ['Makro', 'Basılı tuttukça tekrar, aç/kapa döngü', 'yok', 'Klavyenin makro sistemi desteklemiyor.'],
  ['Makro', 'Makro metninde Türkçe karakter', 'yok', 'Makro sistemi yalnız İngilizce karakterleri tanır.'],
  ['Genel', 'Yedek alma ve geri yükleme', 'calisiyor', 'Belgeler\\MAD68 Kontrol\\yedekler klasörüne JSON olarak kaydedilir.'],
];

export function ciz(kok) {
  const gunluk = el('div');
  const gruplar = [...new Set(OZELLIKLER.map((o) => o[0]))];
  kok.append(
    el('header', { class: 'sayfa-bas' }, el('div', {}, el('h1', {}, 'Ne çalışıyor?'),
      el('p', {}, 'Bu uygulamanın bu klavyede neyi gerçekten değiştirebildiği. "Çalışıyor" yazanlar klavyeye yazılıp klavyeden geri okunarak denetlenir.'))),
    ...gruplar.map((g) => el('section', { class: 'panel' }, el('h2', {}, g),
      el('table', { class: 'tablo' }, ...OZELLIKLER.filter((o) => o[0] === g).map(([, ad, tur, not]) => el('tr', {},
        el('td', { style: { width: '38%', fontWeight: 600 } }, ad), el('td', { style: { width: '150px' } }, rozet(tur)), el('td', { class: 'ipucu' }, not)))))),
    el('section', { class: 'panel' }, el('h2', {}, 'Bu oturumdaki doğrulamalar'), gunluk),
    el('section', { class: 'panel' }, el('h2', {}, 'Nasıl bağlanıyor?'),
      el('p', { class: 'aciklama' }, 'Klavye USB üzerinden üreticiye özel bir ayar kanalı açıyor (VIA uyumlu, 32 baytlık paketler). Uygulama yalnızca açık kaynak topluluk projelerinin bu modelde (373B:1058, protokol 9) donanım üzerinde doğruladığı komutları gönderir; listede olmayan her komut daha göndermeden engellenir. Firmware farklı bir protokol bildirirse yazma otomatik kapanır.')),
  );
  const ciz2 = (liste) => gunluk.replaceChildren(liste.length ? el('table', { class: 'tablo' }, ...liste.map((g) => el('tr', {},
    el('td', { style: { width: '90px' } }, new Date(g.zaman).toLocaleTimeString('tr-TR')), el('td', { style: { fontWeight: 600 } }, g.ad),
    el('td', {}, el('span', { class: 'rozet ' + (g.ok ? 'calisiyor' : 'yok') }, g.ok ? 'Doğrulandı' : 'Başarısız')), el('td', { class: 'ipucu' }, g.mesaj))))
    : el('p', { class: 'ipucu' }, 'Bu oturumda henüz klavyeye bir şey yazılmadı.'));
  api.gunluk().then(ciz2);
  return olay('gunluk', ciz2);
}
