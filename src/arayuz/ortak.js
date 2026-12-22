// Ortak yardımcılar: DOM kurucu, bildirimler, klavye verisinin durumu.

export const api = window.klavye;

export function el(etiket, ozellik = {}, ...cocuk) {
  const e = document.createElement(etiket);
  for (const [a, v] of Object.entries(ozellik || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (a === 'class') e.className = v;
    else if (a === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (a.startsWith('on') && typeof v === 'function') e.addEventListener(a.slice(2), v);
    else if (a === 'html') e.innerHTML = v;
    else e.setAttribute(a, v === true ? '' : v);
  }
  for (const c of cocuk.flat()) {
    if (c === null || c === undefined || c === false) continue;
    e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return e;
}

export const $ = (s, kok = document) => kok.querySelector(s);
// Tema rengi (stil.css değişkenleri); tuval çizimleri için.
export const temaRengi = (ad) => getComputedStyle(document.documentElement).getPropertyValue(ad).trim();
export const mm = (v) => v.toFixed(2).replace('.', ',') + ' mm';

// Bildirim (sağ altta)
export function bildir(metin, tur = 'bilgi', sure = 4200) {
  const kutu = $('#bildirimler');
  const b = el('div', { class: 'bildirim ' + tur, role: 'status' },
    el('span', { class: 'bildirim-isaret', 'aria-hidden': 'true' }, tur === 'hata' ? '!' : tur === 'ok' ? '✓' : 'i'),
    el('span', {}, metin));
  kutu.append(b);
  requestAnimationFrame(() => b.classList.add('gorunur'));
  setTimeout(() => { b.classList.remove('gorunur'); setTimeout(() => b.remove(), 400); }, sure);
}

// Yazma işlemi: düğmeyi meşgul göster, sonucu bildir.
export async function yaz(islem, arg, { dugme, basari } = {}) {
  if (dugme) { dugme.disabled = true; dugme.classList.add('mesgul'); }
  try {
    const r = await api.yaz(islem, arg);
    if (r.ok) bildir(basari || 'Klavyeye yazıldı ve geri okunarak doğrulandı.', 'ok');
    else bildir(r.hata, 'hata', 7000);
    return r;
  } finally {
    if (dugme) { dugme.disabled = false; dugme.classList.remove('mesgul'); }
  }
}

// Tek veri kaynağı: klavyeden okunan her şey.
export const durum = { cihaz: null, veri: null, dinleyiciler: new Set() };
export function abone(fn) { durum.dinleyiciler.add(fn); return () => durum.dinleyiciler.delete(fn); }
export function yayinla() { for (const fn of durum.dinleyiciler) fn(durum); }

export async function yenidenOku() {
  const r = await api.oku();
  if (r.ok) { durum.veri = r.sonuc; yayinla(); }
  else bildir('Klavye okunamadı: ' + r.hata, 'hata', 7000);
  return r.ok;
}

// Kaydırıcı satırı
export function kaydirici({ etiket, min, max, adim, deger, bicim = (v) => v, girdi, aciklama }) {
  const cikti = el('output', { class: 'kaydirici-deger' }, bicim(deger));
  const giris = el('input', { type: 'range', min, max, step: adim, value: deger, 'aria-label': etiket });
  const dolgu = () => giris.style.setProperty('--dolu', ((giris.value - min) / (max - min)) * 100 + '%');
  giris.addEventListener('input', () => { cikti.textContent = bicim(+giris.value); dolgu(); girdi && girdi(+giris.value); });
  dolgu();
  const sar = el('label', { class: 'kaydirici' },
    el('span', { class: 'kaydirici-ust' }, el('span', { class: 'kaydirici-etiket' }, etiket), cikti),
    giris, aciklama ? el('span', { class: 'ipucu' }, aciklama) : null);
  sar.ayarla = (v) => { giris.value = v; cikti.textContent = bicim(+v); dolgu(); };
  sar.deger = () => +giris.value;
  return sar;
}

export function anahtar({ etiket, aciklama, acik, degisti }) {
  const g = el('input', { type: 'checkbox', role: 'switch' });
  g.checked = !!acik;
  g.addEventListener('change', () => degisti && degisti(g.checked, g));
  return el('label', { class: 'anahtar-satir' },
    el('span', { class: 'anahtar-metin' }, el('span', { class: 'anahtar-ad' }, etiket), aciklama ? el('span', { class: 'ipucu' }, aciklama) : null),
    el('span', { class: 'anahtar' }, g, el('span', { class: 'anahtar-iz', 'aria-hidden': 'true' })));
}

export function sekmeler(liste, secili, degisti) {
  const kap = el('div', { class: 'sekmeler', role: 'tablist' });
  liste.forEach(([id, ad]) => {
    const b = el('button', { class: 'sekme' + (id === secili ? ' secili' : ''), role: 'tab', 'aria-selected': String(id === secili) }, ad);
    b.addEventListener('click', () => {
      kap.querySelectorAll('.sekme').forEach((x) => { x.classList.remove('secili'); x.setAttribute('aria-selected', 'false'); });
      b.classList.add('secili'); b.setAttribute('aria-selected', 'true');
      degisti(id);
    });
    kap.append(b);
  });
  return kap;
}

// Durum rozeti: calisiyor | deneysel | yok
export function rozet(tur, metin) {
  const ad = { calisiyor: 'Çalışıyor', deneysel: 'Kısmen', yok: 'Desteklenmiyor', okuma: 'Yalnız okuma' }[tur];
  return el('span', { class: 'rozet ' + tur }, metin || ad);
}

// Ana süreçten gelen olaylar (her kanal için tek kayıt; sayfalar abone olur).
const kanallar = {};
export function olay(kanal, fn) {
  if (!kanallar[kanal]) {
    kanallar[kanal] = new Set();
    api.dinle(kanal, (v) => kanallar[kanal].forEach((f) => f(v)));
  }
  kanallar[kanal].add(fn);
  return () => kanallar[kanal].delete(fn);
}

// Pencere görünür mü? Tepsiye inince ya da simge durumuna gelince önizlemeler durur.
export const pencere = { gorunur: true };
olay('pencere', (v) => { pencere.gorunur = v.gorunur; });

// Genel ışık rengi. Klavye rengin yalnız tonunu ve doygunluğunu kullanır,
// parlaklığı ayrı ayardan alır; geri okunan renk de bu yüzden koyudur. Uygulamanın
// yazdığı asıl renk biliniyorsa (asil) o, yoksa en parlak hali gösterilir.
export function isikRengi(isik) {
  if (isik.asil) return isik.asil;
  const top = Math.max(isik.r, isik.g, isik.b);
  return top ? [isik.r, isik.g, isik.b].map((v) => Math.round((v * 255) / top)) : [0, 0, 0];
}
