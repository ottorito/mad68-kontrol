import { el } from './ortak.js';

const kullanim = (satirlar) => el('dl', { class: 'kullanim' }, ...satirlar.flatMap(([a, b]) => [el('dt', {}, a), el('dd', {}, b)]));
const p = (...m) => el('p', {}, ...m);

const BOLUMLER = [
  ['nasil', 'Manyetik tuş nasıl çalışır', () => [
    p('Klasik mekanik klavyede tuş, içindeki iki metal parça değdiğinde basılmış sayılır. Bu nokta sabittir ve değiştirilemez.'),
    p('MAD68 HE\'de her tuşun içinde bir mıknatıs, altında da bir Hall Effect sensörü var. Sensör, mıknatısın ne kadar yaklaştığını sürekli ölçer. Böylece klavye her tuşun 0 ile 3,40 mm arasında tam olarak ne kadar basılı olduğunu bilir. Aşağıdaki bütün özellikler bu ölçümden doğar.'),
    p('Bunu kendin görmek için Manyetik ayarlar içindeki "Canlı tuş testi"ni aç ve bir tuşa yavaşça bas.'),
  ]],
  ['tetikleme', 'Tetikleme noktası', () => [
    p('Tuşun kaç milimetre basılınca bilgisayara "basıldı" bilgisini göndereceğidir. Bu klavyede tuş başına 0,10 ile 3,40 mm arasında ayarlanabilir.'),
    p('Düşük değer tuşu çok hızlı yapar ama parmağını tuşa koymak bile basma sayılabilir. Yüksek değer daha bilinçli basmayı gerektirir ve yazarken hataları azaltır.'),
    kullanim([
      ['FPS oyunları', 'Hareket tuşları (WASD) 0,20–0,50 mm. Hareket anında başlar.'],
      ['Ritim oyunları', 'Notaya basılan tuşlar 0,60–1,00 mm. Hızlı ama dinlenen parmak yanlışlıkla basmaz.'],
      ['MOBA / MMO', 'Yetenek tuşları 1,00–1,50 mm. Yanlışlıkla yetenek harcamayı önler.'],
      ['Yazı yazma', '1,80–2,50 mm. Komşu tuşa sürtünmek harf yazmaz.'],
    ]),
  ]],
  ['rapid', 'Rapid Trigger', () => [
    p('Normal tuş, tetikleme noktasının altına inince basılır, üstüne çıkınca bırakılır. Yani bırakmak için tuşu o sabit noktanın yukarısına kadar kaldırman gerekir.'),
    p('Rapid Trigger açıkken sabit nokta yoktur; klavye yöne bakar. Tuş ne kadar derinde olursa olsun, biraz yukarı kalktığı an bırakılmış, biraz aşağı indiği an yeniden basılmış sayılır. "Biraz" kadarı hassasiyet ayarıdır.'),
    p('Aşağıdaki çubuğu yukarı aşağı sürükleyerek farkı gör:'),
    simulator(),
    kullanim([
      ['FPS oyunları', 'En büyük kazanç burada. Karşı yöne basmadan durma (counter-strafe) çok daha hızlı olur. Hassasiyet 0,10–0,20 mm.'],
      ['Ritim oyunları', 'Aynı notaya art arda hızla basmayı (tril, jack) kolaylaştırır. Hassasiyet 0,15–0,30 mm.'],
      ['Yarış oyunları', 'Gaz ve fren klavyedeyse aç/kapa tepkisi hızlanır.'],
      ['Yazı yazma', 'Gerekmez. Çok düşük hassasiyette elin titremesi tekrar harf yazdırabilir; ya kapat ya da 0,50 mm üzerinde tut.'],
    ]),
  ]],
  ['hassasiyet', 'Basma ve bırakma hassasiyeti', () => [
    p('Rapid Trigger\'ın iki ayarı var. Bırakma hassasiyeti: basılı tuş kaç milimetre yukarı çıkınca bırakılmış sayılır. Basma hassasiyeti: yükselen tuş kaç milimetre inince yeniden basılmış sayılır.'),
    p('Çoğu kişi ikisini aynı tutar. Ayrı ayarlamak, örneğin hızlı bırakıp daha temkinli yeniden basmak istersen işe yarar (bırakma 0,10 mm, basma 0,30 mm gibi).'),
  ]],
  ['olu', 'Ölü bölge', () => [
    p('Tuşun en üstündeki ve en altındaki küçük bir aralık yok sayılır. Üst ölü bölge, tuşa sadece parmağını dayadığında basılmasını engeller. Alt ölü bölge, dipte tuşu bastırırken oluşan küçük titreşimlerin Rapid Trigger ile "bırak-bas" diye algılanmasını engeller.'),
    p('Klavyende şu an ikisi de yaklaşık 0,16 mm. Hayalet basmalar ya da dipte titreme görmüyorsan değiştirmen gerekmez.'),
  ]],
  ['socd', 'SOCD (Snap Tap)', () => [
    p('SOCD, birbirine zıt iki tuşun (örneğin A sola, D sağa) aynı anda basılı olduğu durumdur. Normalde oyun iki tuşu birden görünce karakteri durdurur ya da hangisinin geçerli olacağını kendisi seçer.'),
    p('Bu özellik bu kararı klavyeye verir. "Son basılan kazanır" modunda A basılıyken D\'ye basarsan karakter anında sağa döner; D\'yi bırakınca A hâlâ basılı olduğu için sola devam eder. Parmakları kaldırmaya gerek kalmaz.'),
    kullanim([
      ['FPS oyunları', 'A + D için "Son basılan kazanır". En hızlı yön değişimi.'],
      ['Dövüş oyunları', 'Sol + sağ için "Nötr" ya da "Son basılan kazanır"; turnuva kuralına bak.'],
      ['Platform oyunları', 'Sol + sağ için "Son basılan kazanır".'],
    ]),
    el('p', { class: 'simulator' }, el('b', {}, 'Dikkat: '), 'Counter-Strike 2\'de Valve, resmi sunucularda bu tür otomatik yön değiştirmeyi 2024\'ten beri yasaklıyor; açıkken maçtan atılabilirsin. Rekabetçi bir oyunda kullanmadan önce oyunun kurallarına bak. Rapid Trigger bu yasağın dışında.'),
  ]],
  ['rs', 'Derin basan kazanır (RS)', () => [
    p('SOCD\'nin analog türü. İki zıt tuş birden basılıysa daha derine basılan geçerli olur. Bir tuşu tamamen bırakmadan, diğerine biraz daha bastırarak yön değiştirebilirsin.'),
    p('"Geçiş mesafesi", iki tuş arasındaki derinlik farkının kaç milimetre olunca yön değişeceğini belirler.'),
  ]],
  ['dks', 'DKS (dinamik tuş vuruşu)', () => [
    p('Tek bir tuşa, basma derinliğine göre dört ayrı görev verir. Örneğin hafif basınca yürü, sonuna kadar basınca koş; ya da tuşu bırakırken ayrı bir komut gönder.'),
    kullanim([
      ['FPS oyunları', 'Yarım bas: eğil. Tam bas: yat.'],
      ['MMO', 'Hafif bas: yetenek. Derin bas: yetenek + iksir.'],
      ['Yayın / video', 'Bas: mikrofonu aç. Bırak: kapat.'],
    ]),
    p('Bu uygulamada DKS şimdilik yalnız okunuyor. Kayıtlı DKS ayarlarının hangi fiziksel tuşa bağlı olduğu protokolde çözülemedi. Yanlış yazma tuşu kullanılmaz hale getirebileceği için düzenleme kapalı.'),
  ]],
  ['modtap', 'Mod Tap (dokun / basılı tut)', () => [
    p('Bir tuşa dokununca bir şey, basılı tutunca başka bir şey yapar. Örneğin Caps Lock\'a dokununca Esc, basılı tutunca Ctrl. Ayrı bir süre ayarı, basışın ne zaman "basılı tutma" sayılacağını belirler.'),
    p('Yazı ve programlamada çok kullanışlıdır. Oyunlarda dikkat: tuş, dokunuş mu basılı tutma mı olduğunu anlamak için kısa bir süre bekler, bu da gecikme demektir.'),
    p('Bu uygulamada Mod Tap şimdilik yalnız okunuyor; nedeni DKS ile aynı.'),
  ]],
  ['toggle', 'Toggle (aç/kapa)', () => [
    p('Bir kez basınca basılı kalır, tekrar basınca bırakılır. Örneğin otomatik koşma ya da sürekli eğilme için.'),
    p('MAD68 HE\'nin denetleyicisinde bu özellik yok. Üreticinin aracında da bu kart için kapalı.'),
  ]],
  ['diger', 'Diğer anahtarlar', () => [
    kullanim([
      ['NKRO', 'Aynı anda kaç tuşa basarsan bas hepsi ayrı ayrı gönderilir. Açık kalması önerilir; çok eski bir BIOS ekranında tuşlar çalışmazsa kapat.'],
      ['Win kilidi', 'Windows tuşunu devre dışı bırakır; oyunda yanlışlıkla masaüstüne düşmezsin.'],
      ['WASD ↔ oklar', 'WASD ile ok tuşlarının görevini değiştirir. Yalnız okları kabul eden eski oyunlar için.'],
      ['Oyun modu', 'Firmware\'in yarışma ayarı; bazı kısayolları kapatır.'],
      ['Dip optimizasyonu', 'Dibe kadar basılan tuşu her zaman basılı sayar. Ağır basanlarda Rapid Trigger\'ın dipte yanlışlıkla bırakmasını önler.'],
    ]),
  ]],
  ['isik', 'Işık efektleri', () => [
    p('Klavyende iki tür ışık var. Klavyenin kendi efektleri klavyenin içinde çalışır; uygulama kapalıyken de sürer ama sayısı ve ayarları sınırlıdır.'),
    p('Canlı efektler bilgisayarda hesaplanır ve klavyeye saniyede 40 kez gönderilir. Bu yüzden çok daha çeşitlidir; sese, ekrana ve tuşa ne kadar derin bastığına tepki verebilir. Karşılığında uygulamanın açık kalması gerekir. Canlı efekt sürerken pencereyi kapatırsan uygulama saatin yanındaki simgede çalışmaya devam eder. Durdurursan klavye önceki ışığına döner.'),
    kullanim([
      ['Sakin çalışma', 'Nefes, Kutup ışıkları, Suluboya ya da Mum ışığı. Hızı ve parlaklığı düşük tut; göz ucunda hareket eden ışık dikkat dağıtır.'],
      ['Yazı yazma', 'Dalgacık, Su damlası ya da Gökkuşağı izi: her basış ışık bırakır. Isı haritası en çok hangi tuşları kullandığını gösterir.'],
      ['FPS oyunları', 'Katman stüdyosundaki "Oyun odağı" sahnesi. WASD parlak, gerisi koyu kalır; karanlıkta elin doğru tuşları bulur.'],
      ['Manyetik ayar denemek', 'Tetiklenme göstergesi. Tuş yoldayken sarı, ayarladığın tetikleme noktasını geçince yeşil yanar.'],
      ['Müzik dinlemek', 'Sese tepki grubu. Bilgisayarda çalan sesi dinler; mikrofonu kullanmaz, ses kaydedilmez.'],
      ['Film ve oyun atmosferi', 'Ekran yansıması ya da Ekran rengi. Klavye ekrandaki renklere bürünür; görüntü kaydedilmez.'],
      ['Bilgisayarı izlemek', 'Sistem göstergesi. Üst sıra işlemci, ikinci sıra bellek kullanımını gösterir.'],
    ]),
    p('Klavyedeki ışıklar renkleri ekran gibi karıştırmaz; uygulama her rengi klavyeye göndermeden önce çevirir. Klavyendeki renkler yine de farklı görünüyorsa Aydınlatma sayfasındaki "Renk ayarı" sekmesinde test renklerini aç ve iki kaydırıcıyla ekrana eşitle.'),
    p('Flaş, Çakar ve Disko hızlı yanıp söner. Işığa duyarlıysan ya da epilepsi öykün varsa bunları kullanma.'),
  ]],
  ['ozet', 'Hangi kullanım için hangi ayar', () => [
    kullanim([
      ['Rekabetçi FPS', 'WASD 0,30 mm, Rapid Trigger 0,10 mm, A + D SOCD (oyun izin veriyorsa), Win kilidi açık.'],
      ['Ritim oyunları', 'Oyun tuşları 0,80 mm, Rapid Trigger 0,15 mm, dip optimizasyonu açık.'],
      ['MOBA / MMO', 'Tüm tuşlar 1,20–1,50 mm, Rapid Trigger 0,50 mm ya da kapalı, makrolar Fn katmanında.'],
      ['Yazı ve ofis', 'Tüm tuşlar 2,00 mm, Rapid Trigger kapalı, ölü bölgeler varsayılan.'],
    ]),
    p('Manyetik ayarlar sayfasındaki "Hazır profiller" bu değerleri tek tıkla tabloya yükler.'),
  ]],
];

function simulator() {
  const tetik = 1.2; const has = 0.3;
  let rtBasili = false; let enDerin = 0; let enSig = 0;
  const kutu = el('div', { class: 'simulator' });
  const giris = el('input', { type: 'range', min: 0, max: 3.4, step: 0.01, value: 0, 'aria-label': 'Tuş derinliği' });
  const durumlar = el('div', { class: 'satir', style: { justifyContent: 'space-between', marginTop: '10px' } });
  const guncelle = () => {
    const d = +giris.value;
    giris.style.setProperty('--dolu', (d / 3.4) * 100 + '%');
    const normal = d >= tetik;
    if (!rtBasili) { if (d >= Math.max(0.1, enSig + has) && d > 0.1) { rtBasili = true; enDerin = d; } enSig = Math.min(enSig, d); }
    else { if (d <= enDerin - has) { rtBasili = false; enSig = d; } enDerin = Math.max(enDerin, d); }
    if (d <= 0.02) { rtBasili = false; enSig = 0; enDerin = 0; }
    const kutucuk = (ad, b) => el('span', { class: 'rozet ' + (b ? 'calisiyor' : 'yok') }, `${ad}: ${b ? 'basılı' : 'bırakıldı'}`);
    durumlar.replaceChildren(el('b', {}, 'Derinlik ' + d.toFixed(2).replace('.', ',') + ' mm'),
      kutucuk('Normal (1,20 mm)', normal), kutucuk('Rapid Trigger (0,30 mm)', rtBasili));
  };
  giris.addEventListener('input', guncelle);
  guncelle();
  kutu.append(el('div', { class: 'ipucu' }, 'Çubuğu sağa çekmek tuşa basmak, sola çekmek tuşu kaldırmak demek. 2 mm\'ye bas, sonra çok az geri çek: Rapid Trigger hemen bırakır, normal tuş hâlâ basılı.'), giris, durumlar);
  return kutu;
}

export function ciz(kok) {
  const makale = el('article');
  for (const [id, baslik, icerik] of BOLUMLER) makale.append(el('section', { id: 'r-' + id }, el('h2', {}, baslik), ...icerik()));
  const nav = el('nav', { 'aria-label': 'Rehber başlıkları' }, ...BOLUMLER.map(([id, baslik]) => el('a', { href: '#rehber', onclick: (e) => { e.preventDefault(); kok.querySelector('#r-' + id).scrollIntoView({ behavior: 'smooth' }); } }, baslik)));
  kok.append(el('header', { class: 'sayfa-bas' }, el('div', {}, el('h1', {}, 'Rehber'),
    el('p', {}, 'Manyetik tuşların ve ışık efektlerinin her biri ne yapar, ne zaman işe yarar. Ayarlarını değiştirmeden önce bir göz at.'))),
  el('div', { class: 'rehber' }, nav, makale));
}
