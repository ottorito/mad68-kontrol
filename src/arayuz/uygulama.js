import { api, el, $, durum, yayinla, yenidenOku, bildir } from './ortak.js';
import * as genel from './sayfa-genel.js';
import * as isik from './sayfa-isik.js';
import * as manyetik from './sayfa-manyetik.js';
import * as makro from './sayfa-makro.js';
import * as rehber from './sayfa-rehber.js';
import * as ne from './sayfa-durum.js';
import { motor } from './isik-motoru.js';

const SAYFALAR = { genel, isik, manyetik, makro, rehber, durum: ne };
let temizle = null;
let aktif = null;

function git(ad) {
  if (!SAYFALAR[ad]) ad = 'genel';
  if (temizle) { try { temizle(); } catch { /* sayfa zaten kapandı */ } temizle = null; }
  aktif = ad;
  document.querySelectorAll('.menu a').forEach((a) => a.classList.toggle('aktif', a.dataset.sayfa === ad));
  const kok = $('#icerik');
  kok.replaceChildren();
  const sayfa = el('div', { class: 'sayfa sayfa-giris' });
  kok.append(sayfa);
  kok.scrollTop = 0;
  temizle = SAYFALAR[ad].ciz(sayfa) || null;
}

function baglantiGoster(c) {
  durum.cihaz = c;
  const b = $('#baglanti');
  b.classList.toggle('bagli', c.bagli);
  b.classList.toggle('hata', !c.bagli);
  b.querySelector('.baglanti-ad').textContent = c.bagli ? 'MAD68 HE bağlı' : 'Klavye bağlı değil';
  b.querySelector('.baglanti-alt').textContent = c.bagli
    ? (c.yazilabilir ? `Protokol ${c.protokol}, ayar yazılabilir` : 'Salt okunur: ' + c.neden)
    : (c.hata || 'USB kablosunu kontrol edin');
}

// Sol rayda canlı efekt göstergesi (hangi sayfada olursan ol görünür)
function canliRayCiz() {
  const k = $('#canliRay');
  const goster = motor.canli || motor.canliIstek;
  k.hidden = !goster;
  if (!goster) { k.replaceChildren(); return; }
  k.replaceChildren(
    el('div', { class: 'canli-ust' }, el('span', { class: motor.canli ? 'canli-nokta' : 'canli-nokta bekliyor', 'aria-hidden': 'true' }), motor.canli ? 'Canlı efekt' : 'Canlı efekt bekliyor'),
    el('a', { class: 'canli-ad', href: '#isik' }, motor.sahneAdi),
    el('button', { class: 'canli-durdur', onclick: () => motor.canliKapat() }, 'Durdur'));
}

let oncekiBagli = null;
async function baslat() {
  const c = await api.durum();
  baglantiGoster(c);
  oncekiBagli = c.bagli;
  if (c.bagli) await yenidenOku();
  api.dinle('durum', async (c2) => {
    baglantiGoster(c2);
    if (c2.bagli && !oncekiBagli) { bildir('Klavye bağlandı.', 'ok'); await yenidenOku(); }
    if (!c2.bagli && oncekiBagli) { bildir('Klavye bağlantısı koptu.', 'hata'); durum.veri = null; yayinla(); }
    oncekiBagli = c2.bagli;
  });
  motor.dinle(canliRayCiz); canliRayCiz();
  window.addEventListener('hashchange', () => git(location.hash.slice(1)));
  git(location.hash.slice(1) || 'genel');
}

baslat();
