# MAD68 Kontrol: durum raporu

Tarih: 19 Aralık 2026

## Son güncelleme: tuşa tepki efektleri

- **Tuşa tepki veren efektler artık çalışıyor.** Tuş basışlarını okuyan parça, paketleme hatası yüzünden masaüstündeki sürüme hiç girmemişti. Önceki raporda "çalışıyor" yazıyordu, çünkü deneme geliştirme sürümünde yapılmıştı. Bu kez masaüstündeki sürüm gerçek klavyede denendi.
- **Paketleme kendini denetliyor.** Bir parça eksik kalırsa paketleme hata verip duruyor.
- **Hata artık görünür.** Tuşlar okunamazsa uygulama bunu bildirimde, efekt sayfasında ve Genel bakış sayfasındaki doğrulama listesinde söylüyor.
- **Türkçe klavye düzeni:** `-`, `=`, `\`, `,`, `.` ve `/` tuşları Türkçe düzende yanlış yerde yanacaktı. Uygulama artık hangi tuşa basıldığını klavyenin derinlik ölçümünden anlıyor. Bu kısım sahte klavyede denendi, gerçek basışla denenmedi.

## Önceki güncelleme: renkler

- **Ateş artık kırmızı.** Eski ateşin kendi renkleri turuncu ve sarıydı, kırmızısı neredeyse yoktu. Yeni ateş klavyende çalıştırıldı ve ışık değerleri klavyeden geri okundu. Bu değerlere göre yanan tuşların %82'si kırmızı, %17'si turuncu, %1'i sarı görünür. Mavi ışık hiç yanmadı.
- **Renkler klavyenin ışığına göre çevriliyor.** Klavyedeki ışıklar renkleri ekran gibi karıştırmıyor. Renk olduğu gibi gönderilince turuncu sarıya, beyaz maviye kayıyordu. Uygulama artık her rengi göndermeden önce çeviriyor. Bu, canlı efektler, seçtiğin renkler ve tek tek boyadığın tuşlar için geçerli. Klavyenin kendi gökkuşağı efektlerinde renkleri klavye seçtiği için onlar değişmedi.
- **Yeni "Renk ayarı" sekmesi** Aydınlatma sayfasında. Test renklerini klavyede yakar. Fark görürsen iki kaydırıcıyla ekrana eşitlersin.
- **Renkleri elden geçen öbür efektler:** Kor, Lav lambası, Mum ışığı, Ses ateşi, Patlama, Kutup ışıkları, Okyanus, Duman, Bulutlu gök ve Fırtına. Bunları daha önce kullandıysan eski varsayılan renk kendiliğinden yenisine geçer. Kendi seçtiğin renklere dokunulmaz.
- **Düzeltilen hata:** başka programla verilmiş renkler, canlı efekti her açıp kapatışta biraz kayıyordu. Artık birebir geri geliyor.

## Daha önce

- **Arayüz siyah.** Bütün sayfalar koyu. Ekrandaki tek parlak şey klavyenin ışığı.
- **97 canlı ışık efekti ve 27 renk paleti.** Yaygın oyuncu klavyelerindeki klasiklerin hepsi var: dalga, renk döngüsü, nefes, tepki, dalgacık, yıldız ışığı, ateş, çark, ses çubukları, ekran yansıması, flaş, yağmur, kuyruklu yıldız, lazer, tarayıcı, spiral. "Klasikler" süzgeci bunları tek yerde toplar.
- **Yeni efekt türleri:** bilgisayarda çalan sese tepki (7 efekt), ekranın rengine bürünme (2), basış derinliğine tepki (6), işlemci ve bellek göstergesi, saat, kendi kendine oynayan küçük oyunlar (7).
- **Her efektin ayarları:** renk paleti, hız, yön, boyut gibi. Her efektin hareketli küçük önizlemesi var. Beğendiklerini yıldızla favorilere ekleyebilirsin.
- **Katman stüdyosu:** 16 hazır sahne. Her efekt bir katman olabilir, yalnız seçtiğin tuş grubuna uygulanabilir.
- **Arka planda çalışma:** canlı efekt sürerken pencereyi kapatırsan uygulama saatin yanındaki simgede sürer.
- **Renk doğrulaması artık gerçek.** Klavyenin renkleri nasıl sakladığı ölçüldü. Yazılan her renk artık beklenen değerle karşılaştırılıyor.

## Uygulamayı açmak

Masaüstündeki **MAD68 Kontrol** kısayoluna çift tıkla. Uygulama klavyeyi kendisi bulur. Sol alttaki kutu "MAD68 HE bağlı" diyorsa ayar yazmaya hazırdır.

- Program: `dist\MAD68 Kontrol-win32-x64\MAD68 Kontrol.exe`
- Yedekler: `Belgeler\MAD68 Kontrol\yedekler`
- İlk açılışta klavyenin bütün ayarları `orijinal-ayarlar.json` olarak yedeklendi. Genel bakış sayfasındaki "Geri yükle" ile her an bu hale dönebilirsin.

Üreticinin web sürücüsüyle aynı anda açık tutma. İkisi aynı anda yazarsa ayarlar birbirini ezer.

## Klavye

| | |
|---|---|
| Model | MADLIONS MAD68 HE RGB |
| USB kimliği | VID 0x373B, PID 0x1058 |
| Üretici | Shenzhen Yizhita Technology Co., Ltd |
| Ayar kanalı | Arayüz 1, kullanım sayfası 0xFF60 (VIA uyumlu ham HID, 32 baytlık paketler) |
| Protokol sürümü | 9 |

Protokol, açık kaynak projelerden (madlions-control, OpenMAD, mad68-linux, SignalRGB eklentisi) alındı. Bu projeler aynı modelde ve aynı protokol sürümünde donanım üzerinde doğrulanmıştı. Uygulama yalnızca bu komutları gönderiyor. Listede olmayan her komut gönderilmeden önce engelleniyor. Firmware güncelleme, bootloader, kalibrasyon ve fabrika sıfırlama komutları kodda bilerek yasaklı.

## Klavyede yapılan testler

Her ayar klavyeye yazıldı, klavyeden geri okundu, sonra eski değerine döndürüldü. 25 testin hepsi başarılı oldu. Sonunda bütün ayarlar orijinal yedekle karşılaştırıldı ve hepsi aynı çıktı.

| Test | Sonuç |
|---|---|
| Tetikleme noktası (T tuşu 1,20 → 1,35 mm), geçici bellek | Okunan 1,35. Geri alındı. |
| Tetikleme tablosunu kalıcı belleğe yazma | Doğrulandı (143 ms) |
| Rapid Trigger (basma 0,45 / bırakma 0,25 mm) | Okunan değer aynı. Kalıcı olarak geri alındı. |
| Işık efekti (nefes, mavi, hız 150, parlaklık 180) | Efekt ve parlaklık doğrulandı |
| Işığı kapatma | Doğrulandı |
| Tuş başına renk (816 ölçüm, farklı tonlar) | Hepsi beklenen değerle birebir aynı |
| Genel ışık rengi (21 ölçüm: 7 renk, 3 parlaklık) | Hepsi beklenen değerle birebir aynı |
| Win kilidi aç/kapa | Doğrulandı |
| Ölü bölge 0,20 / 0,25 mm | Doğrulandı |
| Oyun modu, dip optimizasyonu | Doğrulandı |
| SOCD yuva 2: A + D, son basılan kazanır | Doğrulandı. Yuva 1'deki senin Q + E ayarına dokunulmadı. |
| Makro M16 ("ok", 100 ms bekle, Enter) | Bayt bayt doğrulandı |
| M16'yı Fn katmanında J tuşuna atama | Doğrulandı. Sonra geri alındı. |
| Canlı tuş derinliği okuma | 3,2 ms'de bir ölçüm |

### Canlı ışık testleri

Bu testler gerçek klavyede, uygulamanın kendisiyle yapıldı.

| Test | Sonuç |
|---|---|
| 6 efekt art arda (dalga, ateş, dalgacık, lazer, derinlik ışığı, ekran yansıması) | Saniyede 39-40 kare, kareler arası en uzun süre 46 ms |
| Işık sürerken basış derinliği okuma | 60 okumanın 60'ı başarılı, en yavaşı 8 ms |
| Tuşa basınca tepki (masaüstündeki sürüm, Windows'tan gönderilen Shift basışı) | Klavyenin ışık değerleri okundu: yalnız sol Shift yandı |
| Tuşa basınca tepki, pencere gizliyken | Sağ Ctrl basışı doğru yerde görüldü |
| 17 tepki efektinin her biri (sahte klavyede) | Hepsi basışa tepki verdi |
| Bilgisayar sesi (110 Hz deneme tonu) | Ton, doğru bas bandında göründü |
| Ekran renkleri | Okundu |
| Pencere simge durumunda | 41 kare/sn, yavaşlamadı |
| Pencere kapalı, uygulama tepside | 40 kare/sn, yavaşlamadı |
| Durdurunca eski haline dönme | Işık, tuş renkleri ve diğer bütün ayarlar birebir aynı |
| Efekt sürerken uygulamayı zorla kapatma, yeniden açma | Önceki ışık kendiliğinden geri geldi, bütün ayarlar aynı |
| Yeni ateş: klavyeden geri okunan renkler | %82 kırmızı, %17 turuncu, %1 sarı, mavi yok |
| Yeni ateş: akış | Saniyede 40 kare, kareler arası en uzun süre 26 ms. Aynı anda 20 derinlik okumasının 20'si başarılı. |
| Renk ayarı sekmesinde testi açma, kaydırma, bitirme | Klavye önceki ışığına birebir döndü |
| Yeni sürümü ateş sürerken zorla kapatma, yeniden açma | Ateş kendiliğinden sürdü, durdurunca bütün ayarlar aynı |
| İşlemci yükü (efekt kütüphanesi ekranda) | Bir çekirdeğin yaklaşık %35'i. Pencere kapalıyken önizlemeler durur. |

Son denemelerden sonra klavyenin bütün ayarları, uygulamayı kapattığın andaki haliyle karşılaştırıldı: hepsi birebir aynı.

Orijinal yedekten iki farkı var. İkisi de son denemelerden önce de vardı:

- **Işık:** tuşlar tek tek kırmızıya boyalı.
- **Q ve E'nin tetikleme noktası:** yedekte 0,50 mm, şimdi 1,20 mm. Bunu sen değiştirmediysen Manyetik ayarlar sayfasında Q ve E'yi seç, 0,50 mm yap, "Klavyeye uygula" ve "Kalıcı kaydet"e bas.

## Hangi özellik çalışıyor

### Çalışıyor (klavyeye yazılıyor ve geri okunarak doğrulanıyor)

- Tuş başına tetikleme noktası, 0,10 ile 3,40 mm arasında
- Rapid Trigger: tuş başına aç/kapa, basma ve bırakma hassasiyeti ayrı ayrı
- Kalıcı kaydetme: ayarlar önce geçici belleğe yazılıyor, "Kalıcı kaydet" deyince klavyenin belleğine
- Ölü bölge (üst ve alt)
- SOCD / Snap Tap, 4 mod (son basılan kazanır, 1. tuş öncelikli, 2. tuş öncelikli, nötr) ve derin basan kazanır (RS). 20 yuva.
- NKRO, Win kilidi, WASD ↔ oklar, Mac düzeni, oyun modu, dip optimizasyonu
- Canlı tuş testi: her tuşun ne kadar basılı olduğunu ve ne zaman tetiklendiğini gösterir
- 97 canlı ışık efekti ve katman stüdyosu. Klavyenin belleğine kaydedilemez; uygulama açık ya da tepside olmalı. Durdurunca klavye önceki ışığına döner. Yönetici olarak açılmış bir oyun ya da program öndeyken Windows tuş basışlarını uygulamaya iletmez; o sırada tuşa tepki verilmez.
- Klavyenin 21 yerleşik ışık efekti, renk, hız, parlaklık, kalıcı kaydetme
- Tuş başına renk: fırçayla boyama ve hazır desenler
- Renk ayarı: klavyenin renklerini ekrana eşitleme. LED'in türü bilinmediği için çeviri üç yaygın LED türünün ortalamasına göre yapılıyor; kalan farkı kaydırıcılarla sen giderirsin.
- Makrolar: 16 yuva, kaydetme, adım adım düzenleme, beklemeler, belirli sayıda tekrar
- Makroyu herhangi bir katmanda herhangi bir tuşa atama ve tuşu eski görevine döndürme
- Yedek alma ve yedekten geri yükleme

### Kısmen çalışıyor

- **Bilgisayar açılınca efekti başlatma.** Aydınlatma sayfasındaki anahtar uygulamayı Windows'un başlangıç listesine ekler ve uygulama gizli başlar. 19 Aralık'ta Windows oturumu açılınca uygulamanın kendiliğinden, gizli başladığı görüldü. Işığın da o anda başladığı gözle doğrulanmadı.

### Yalnız okunuyor

- **DKS** (bir tuşa dört derinlikte dört görev) ve **Mod Tap** (dokun / basılı tut). Klavyedeki ayarlar okunup gösteriliyor. Ama bir DKS veya Mod Tap yuvasının hangi fiziksel tuşa bağlandığı protokolde çözülemedi. Yanlış yazmak bir tuşu kullanılmaz hale getirebileceği için düzenleme kapalı. Bunlar için şimdilik üreticinin web sürücüsünü kullan.

### Desteklenmiyor

- **Toggle (aç/kapa tuş):** Bu klavyenin denetleyicisinde böyle bir özellik yok.
- **Bırakınca tetikle (OKS):** Firmware tanıyor ama paket düzeni doğrulanmadı. Yazılmıyor.
- **Yerleşik efektlerde yön seçimi:** Firmware yön ayarı almıyor. Yönlü efektler (dikey gökkuşağı, yatay gökkuşağı) ayrı efekt olarak var. Canlı efektlerde yön seçilebiliyor.
- **Makroda "basılı tuttukça tekrarla" ve "aç/kapa döngü":** Klavyenin makro sistemi desteklemiyor.
- **Makro metninde Türkçe karakter:** Makro sistemi yalnız İngilizce karakterleri tanıyor. Windows Türkçe Q düzenindeyken "Metin yaz" adımında i harfi ı olarak çıkar. Bu durumda tuş adımlarını kullan.
- **Kalibrasyon, fabrika sıfırlama, firmware güncelleme:** Yarıda kalırsa klavyeye zarar verebileceği için bilerek eklenmedi.

## Senin denemen gerekenler

Bu adımları ben yapamadım çünkü fiziksel klavyeye bakmayı ya da kabloyu çıkarmayı gerektiriyor:

1. Aydınlatma sayfasında "Renk ayarı" sekmesini aç, "Test renklerini klavyede göster"e bas. Klavyedeki renkler ekrandakine benziyor mu? Fark varsa iki kaydırıcıyla eşitle. Klavyeye giden değerleri ölçtüm ama fiziksel ışığı göremedim.
2. "Kalıcı kaydet" sonrası USB kablosunu çıkarıp taktığında ayarlar duruyor mu? Klavyenin kendi belleğine yazan komut gönderilip doğrulandı ama kablo çıkarma testi yapılmadı.
3. Bir makro kaydedip Fn katmanında bir tuşa ata ve not defterinde dene.
4. Bilgisayarı açtığında efekt kendiliğinden geliyor mu? Uygulamanın başladığı görüldü, klavyedeki ışığı ben göremedim.

## Dikkat

Counter-Strike 2'de Valve, resmi sunucularda SOCD / Snap Tap türü otomatik yön değiştirmeyi yasaklıyor. Açıkken maçtan atılabilirsin. Klavyende Q + E için bir SOCD ayarı zaten vardı; ben ona dokunmadım. Rapid Trigger bu yasağa girmiyor.

## Proje

- Kaynak: https://github.com/ottorito/mad68-kontrol
- Yeniden paketlemek için: `npm run paket` (önce uygulamayı kapat; sonunda paketteki parçalar denetlenir)
- Testler: `npm test` (47/47 geçiyor)
- Electron 45, node-hid 3 (USB), uiohook-napi (tuşa tepki veren efektler için klavye dinleme; yalnız canlı efekt ya da önizleme çalışırken açıktır, yazdıkların kaydedilmez)
